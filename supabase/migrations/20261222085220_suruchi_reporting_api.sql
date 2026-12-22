-- Only one RPC is exposed. Ingestion, tables, individual reporting helpers and
-- membership stay private. This migration does not add or authorize any users.
CREATE ROLE suruchi_api_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT suruchi_api_reader TO CURRENT_USER WITH SET TRUE, INHERIT FALSE;

CREATE TABLE tally_bridge.suruchi_reporting_member (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE
);
ALTER TABLE tally_bridge.suruchi_reporting_member ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON tally_bridge.suruchi_reporting_member FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA tally_bridge, auth TO suruchi_api_reader;
GRANT EXECUTE ON FUNCTION auth.uid() TO suruchi_api_reader;
GRANT SELECT (user_id) ON tally_bridge.suruchi_reporting_member TO suruchi_api_reader;
CREATE POLICY suruchi_reporter_own_membership ON tally_bridge.suruchi_reporting_member
  FOR SELECT TO suruchi_api_reader USING (user_id = (SELECT auth.uid()));

GRANT SELECT (tenant_id, company_id, currency_code) ON tally_bridge.source_company TO suruchi_api_reader;
GRANT SELECT (tenant_id, company_id, entity, received_at) ON tally_bridge.invoice TO suruchi_api_reader;
GRANT SELECT ON tally_bridge.report_invoices, tally_bridge.report_invoice_items,
  tally_bridge.report_outstanding_status, tally_bridge.report_current_outstanding_bills TO suruchi_api_reader;

-- Invoice reporting implementation. Only the authenticated RPC definer may call
-- these private helpers. Never grant access to the original Tally objects.
create function tally_bridge.suruchi_invoice_window(p_filters jsonb, p_overview boolean)
returns table (begins date, through_day date, prior_begins date, days int, step_days int)
language sql stable security invoker set search_path = pg_catalog
as $$
  with limits as (
    select (transaction_timestamp() at time zone 'Asia/Kolkata')::date as today,
           case p_filters->>'period' when '7' then 7 when '90' then 90 else 30 end as span
  )
  select today - (span - 1), today, today - (2 * span - 1), span,
         case when p_overview and span <> 7 then span / 6 when span = 90 then 5 else 1 end
  from limits;
$$;

create function tally_bridge.suruchi_invoice_summary(
  p_tenant uuid, p_company uuid, p_entity text, p_from date, p_through date, p_prior_from date
)
returns jsonb language sql stable security invoker set search_path = pg_catalog
as $$
  with invoices as (
    select h.gross_amount, h.voucher_date,
           coalesce('id:' || nullif(h.source_party_id, ''), 'name:' || nullif(h.party_name, '')) as party_key
    from tally_bridge.report_invoices h
    where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
      and h.voucher_date between p_prior_from and p_through
  )
  select jsonb_build_object(
    'gross', coalesce(sum(gross_amount) filter (where voucher_date >= p_from), 0)::text,
    'priorGross', coalesce(sum(gross_amount) filter (where voucher_date < p_from), 0)::text,
    'invoices', count(*) filter (where voucher_date >= p_from),
    'priorInvoices', count(*) filter (where voucher_date < p_from),
    'parties', count(distinct party_key) filter (where voucher_date >= p_from),
    'latestVoucherDate', (
      select to_char(max(h.voucher_date), 'YYYY-MM-DD') from tally_bridge.report_invoices h
      where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
    ),
    -- Latest observed receipt is not proof that a voucher period was fully imported.
    'latestReceivedAt', (
      select to_char(max(h.received_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      from tally_bridge.invoice h
      where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
    )
  ) from invoices;
$$;

create function tally_bridge.suruchi_invoice_trends(
  p_tenant uuid, p_company uuid, p_entity text, p_from date, p_through date, p_days int, p_step int
)
returns table (begins date, ends date, label text, sales text, purchases text)
language sql stable security invoker set search_path = pg_catalog
as $$
  with by_bucket as (
    select ((h.voucher_date - p_from) / p_step) * p_step as day_index,
           sum(h.gross_amount) filter (where h.entity = 'sales_invoice') as sales,
           sum(h.gross_amount) filter (where h.entity = 'purchase_invoice') as purchases
    from tally_bridge.report_invoices h
    where h.tenant_id = p_tenant and h.company_id = p_company
      and case when p_entity is null then h.entity in ('sales_invoice','purchase_invoice')
               else h.entity = p_entity end
      and h.voucher_date between p_from and p_through
    group by day_index
  ), spans as (
    select n as day_index, p_from + n as begins, least(p_from + n + p_step - 1, p_through) as ends
    from generate_series(0, p_days - 1, p_step) as series(n)
  )
  select s.begins, s.ends,
         to_char(s.begins, 'FMDD Mon') ||
           case when s.begins = s.ends then '' else ' – ' || to_char(s.ends, 'FMDD Mon') end,
         coalesce(b.sales, 0)::text, coalesce(b.purchases, 0)::text
  from spans s left join by_bucket b using (day_index);
$$;

create function tally_bridge.suruchi_invoice_overview(p_tenant uuid, p_company uuid, p_filters jsonb)
returns jsonb language sql stable security invoker set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'from', to_char(w.begins, 'YYYY-MM-DD'),
    'through', to_char(w.through_day, 'YYYY-MM-DD'),
    'sales', tally_bridge.suruchi_invoice_summary(
      p_tenant, p_company, 'sales_invoice', w.begins, w.through_day, w.prior_begins),
    'purchases', tally_bridge.suruchi_invoice_summary(
      p_tenant, p_company, 'purchase_invoice', w.begins, w.through_day, w.prior_begins),
    'trends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'start', to_char(r.begins, 'YYYY-MM-DD'), 'end', to_char(r.ends, 'YYYY-MM-DD'),
        'label', r.label, 'sales', r.sales, 'purchases', r.purchases
      ) order by r.begins)
      from tally_bridge.suruchi_invoice_trends(
        p_tenant, p_company, null, w.begins, w.through_day, w.days, w.step_days) r
    ), '[]'::jsonb)
  )
  from tally_bridge.suruchi_invoice_window(p_filters, true) w;
$$;

create function tally_bridge.suruchi_invoice_row(
  p_id text, p_number text, p_date date, p_reference text, p_party text, p_type text, p_gross numeric
)
returns jsonb language sql stable security invoker set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'id', p_id, 'number', nullif(p_number, ''), 'date', to_char(p_date, 'YYYY-MM-DD'),
    'reference', nullif(p_reference, ''), 'party', nullif(p_party, ''),
    'type', nullif(p_type, ''), 'gross', p_gross::text
  );
$$;

create function tally_bridge.suruchi_invoice_detail(p_tenant uuid, p_company uuid, p_entity text, p_invoice_id text)
returns jsonb language sql stable security invoker set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'invoice', tally_bridge.suruchi_invoice_row(h.voucher_guid, h.voucher_number, h.voucher_date,
       h.voucher_reference, h.party_name, h.voucher_type, h.gross_amount),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
        'number', l.line_no, 'item', nullif(l.item_name, ''), 'quantity', l.qty::text,
        'unit', nullif(l.unit, ''), 'amount', l.signed_amount::text, 'direction', nullif(l.direction, '')
      ) order by l.line_no)
      from tally_bridge.report_invoice_items l
      where l.tenant_id = p_tenant and l.company_id = p_company
        and l.entity = p_entity and l.voucher_guid = p_invoice_id
    ), '[]'::jsonb),
    'currency', (
      select s.currency_code from tally_bridge.report_outstanding_status s
      where s.tenant_id = p_tenant and s.company_id = p_company and s.side = 'receivable'
    )
  )
  from tally_bridge.report_invoices h
  where h.tenant_id = p_tenant and h.company_id = p_company
    and h.entity = p_entity and h.voucher_guid = p_invoice_id;
$$;

create function tally_bridge.suruchi_invoice_report(p_tenant uuid, p_company uuid, p_entity text, p_filters jsonb)
returns jsonb language sql stable security invoker set search_path = pg_catalog
as $$
  with w as (
    select * from tally_bridge.suruchi_invoice_window(p_filters, false)
  ), trend as materialized (
    select r.*
    from w cross join lateral tally_bridge.suruchi_invoice_trends(
      p_tenant, p_company, p_entity, w.begins, w.through_day, w.days, w.step_days
    ) r
  ), window_selection as (
    select coalesce(trend.begins, w.begins) as begins, coalesce(trend.ends, w.through_day) as ends,
           to_char(trend.begins, 'YYYY-MM-DD') as bucket,
           case when (p_filters->>'page') ~ '^[1-9][0-9]{0,3}$' or p_filters->>'page' = '10000'
                then ((p_filters->>'page')::int - 1) * 20 else 0 end as row_offset,
           coalesce(p_filters->>'rankBy' = 'item', false) as rank_items
    from w left join trend on to_char(trend.begins, 'YYYY-MM-DD') = p_filters->>'bucket'
  ), summary as materialized (
    select tally_bridge.suruchi_invoice_summary(
      p_tenant, p_company, p_entity, w.begins, w.through_day, w.prior_begins
    ) as data from w
  ), invoice_page as (
    select
      tally_bridge.suruchi_invoice_row(h.voucher_guid, h.voucher_number, h.voucher_date,
         h.voucher_reference, h.party_name, h.voucher_type, h.gross_amount) as data,
      h.voucher_date, h.voucher_guid
    from tally_bridge.report_invoices h cross join window_selection f
    where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
      and h.voucher_date between f.begins and f.ends
    order by h.voucher_date desc, h.voucher_guid asc
    limit 20 offset (select row_offset from window_selection)
  ), ranking_input as (
    -- Group by source ID or exact supplied name, never link source objects by name.
    select coalesce('id:' || nullif(h.source_party_id, ''), 'name:' || h.party_name) as identity,
           h.party_name as name, h.gross_amount::numeric as value, h.voucher_guid
    from tally_bridge.report_invoices h cross join window_selection f
    where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
      and h.voucher_date between f.begins and f.ends
      and not f.rank_items and nullif(btrim(h.party_name), '') is not null
    union all
    select coalesce('id:' || nullif(l.source_item_id, ''), 'name:' || l.item_name) as identity,
           l.item_name as name, abs(l.signed_amount)::numeric as value, l.voucher_guid
    from tally_bridge.report_invoice_items l cross join window_selection f
    where l.tenant_id = p_tenant and l.company_id = p_company and l.entity = p_entity
      and l.voucher_date between f.begins and f.ends
      and f.rank_items and nullif(btrim(l.item_name), '') is not null
      and l.direction = case when p_entity = 'sales_invoice' then 'out' else 'in' end
  ), grouped as (
    select identity, min(name) as name, sum(value) as amount, count(distinct voucher_guid) as count
    from ranking_input group by identity
  ), leaders as (
    select *, sum(amount) over () as total from grouped
    order by amount desc, name asc, identity asc limit 10
  ), ranking as (
    select jsonb_agg(jsonb_build_object(
      'key', encode(sha256(convert_to(jsonb_build_array(p_tenant::text, p_company::text, l.identity)::text, 'UTF8')), 'hex'),
      'name', l.name, 'amount', l.amount::text, 'count', l.count
    ) order by l.amount desc, l.name asc, l.identity asc) as data, max(l.total)::text as total
    from leaders l
  )
  select jsonb_build_object(
    'entity', p_entity, 'currency', (
      select s.currency_code from tally_bridge.report_outstanding_status s
      where s.tenant_id = p_tenant and s.company_id = p_company and s.side = 'receivable'
    ),
    'from', to_char(w.begins, 'YYYY-MM-DD'), 'through', to_char(w.through_day, 'YYYY-MM-DD'),
    'summary', summary.data,
    'trend', coalesce((
      select jsonb_agg(jsonb_build_object(
        'start', to_char(r.begins, 'YYYY-MM-DD'), 'end', to_char(r.ends, 'YYYY-MM-DD'), 'label', r.label,
        'amount', case when p_entity = 'sales_invoice' then r.sales else r.purchases end
      ) order by r.begins)
      from trend r
    ), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(i.data order by i.voucher_date desc, i.voucher_guid asc) from invoice_page i
    ), '[]'::jsonb),
    'totalInvoices', case when f.bucket is null then (summary.data->>'invoices')::bigint else (
      select count(*) from tally_bridge.report_invoices h
      where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
        and h.voucher_date between f.begins and f.ends
    ) end,
    'pageSize', 20, 'ranking', coalesce(ranking.data, '[]'::jsonb),
    'rankTotal', coalesce(ranking.total, '0'), 'bucket', f.bucket
  )
  from w cross join window_selection f cross join summary cross join ranking;
$$;

revoke all on function
  tally_bridge.suruchi_invoice_window(jsonb, boolean),
  tally_bridge.suruchi_invoice_summary(uuid, uuid, text, date, date, date),
  tally_bridge.suruchi_invoice_trends(uuid, uuid, text, date, date, int, int),
  tally_bridge.suruchi_invoice_overview(uuid, uuid, jsonb),
  tally_bridge.suruchi_invoice_row(text, text, date, text, text, text, numeric),
  tally_bridge.suruchi_invoice_detail(uuid, uuid, text, text),
  tally_bridge.suruchi_invoice_report(uuid, uuid, text, jsonb)
from public, anon, authenticated;

grant execute on function
  tally_bridge.suruchi_invoice_window(jsonb, boolean),
  tally_bridge.suruchi_invoice_summary(uuid, uuid, text, date, date, date),
  tally_bridge.suruchi_invoice_trends(uuid, uuid, text, date, date, int, int),
  tally_bridge.suruchi_invoice_overview(uuid, uuid, jsonb),
  tally_bridge.suruchi_invoice_row(text, text, date, text, text, text, numeric),
  tally_bridge.suruchi_invoice_detail(uuid, uuid, text, text),
  tally_bridge.suruchi_invoice_report(uuid, uuid, text, jsonb)
to suruchi_api_reader;
-- Outstanding detail and overview share one scoped, read-only query.
CREATE FUNCTION tally_bridge.suruchi_balance_payload(
  p_tenant uuid, p_company uuid, p_side text, p_filters jsonb, p_overview boolean
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  WITH settings AS (
    SELECT coalesce(p_filters->>'age', 'all') AS age,
           coalesce(p_filters->>'search', '') AS search,
           coalesce(p_filters->>'sort', 'outstanding') AS sort_by,
           coalesce(p_filters->>'order', 'desc') AS sort_dir,
           coalesce((p_filters->>'page')::int, 1) AS party_page,
           coalesce((p_filters->>'billPage')::int, 1) AS bill_page,
           p_filters->>'party' AS party
  ), snapshot AS (
    SELECT s.currency_code AS currency, s.has_snapshot,
           jsonb_build_object(
             'hasSnapshot', s.has_snapshot,
             'asOfDate', to_char(s.as_on_date, 'YYYY-MM-DD'),
             'capturedAt', to_char(s.captured_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
             'activatedAt', to_char(s.activated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
           ) AS status
    FROM tally_bridge.report_outstanding_status s
    WHERE s.tenant_id = p_tenant AND s.company_id = p_company AND s.side = p_side
  ), active AS MATERIALIZED (
    SELECT b.party_name, b.bill_reference, b.bill_date, b.due_date, b.pending_amount, b.days_past_due,
           b.due_date - b.as_on_date AS until_due,
           encode(sha256(convert_to(jsonb_build_array(
             b.tenant_id, b.company_id,
             coalesce('id:' || nullif(b.source_party_id, ''), 'name:' || b.party_name)
           )::text, 'UTF8')), 'hex') AS party_key,
           CASE
             WHEN b.days_past_due IS NULL THEN 'unknown'
             WHEN b.days_past_due = 0 THEN 'current'
             WHEN b.days_past_due <= 30 THEN '1-30'
             WHEN b.days_past_due <= 60 THEN '31-60'
             WHEN b.days_past_due <= 90 THEN '61-90'
             ELSE '91+'
           END AS bucket
    FROM tally_bridge.report_current_outstanding_bills b
    WHERE b.tenant_id = p_tenant AND b.company_id = p_company AND b.side = p_side
      AND EXISTS (SELECT 1 FROM snapshot WHERE has_snapshot)
  ), matching AS MATERIALIZED (
    SELECT a.* FROM active a CROSS JOIN settings f
    WHERE (p_overview OR CASE f.age
        WHEN 'all' THEN true
        WHEN 'overdue' THEN a.days_past_due > 0
        WHEN 'week' THEN a.until_due BETWEEN 0 AND 7
        WHEN 'later' THEN a.until_due > 7
        ELSE a.bucket = f.age
      END)
      AND (p_overview OR f.search = ''
        OR strpos(lower(a.party_name), lower(f.search)) > 0
        OR strpos(lower(a.bill_reference), lower(f.search)) > 0)
  ), stats_input AS (
    SELECT 'totals' AS name, a.* FROM active a
    UNION ALL
    SELECT 'filtered' AS name, m.* FROM matching m WHERE NOT p_overview
  ), stats AS (
    SELECT g.name, jsonb_build_object(
      'amount', coalesce(sum(i.pending_amount), 0)::text,
      'overdue', coalesce(sum(i.pending_amount) FILTER (WHERE i.days_past_due > 0), 0)::text,
      'dueSoon', coalesce(sum(i.pending_amount) FILTER (WHERE i.until_due BETWEEN 0 AND 7), 0)::text,
      'dueLater', coalesce(sum(i.pending_amount) FILTER (WHERE i.until_due > 7), 0)::text,
      'unknownDue', coalesce(sum(i.pending_amount) FILTER (WHERE i.days_past_due IS NULL), 0)::text,
      'billCount', count(i.party_key)::int,
      'partyCount', count(DISTINCT i.party_key)::int
    ) AS body
    FROM (VALUES ('totals'), ('filtered')) AS g(name)
    LEFT JOIN stats_input i ON i.name = g.name
    GROUP BY g.name
  ), grouped_buckets AS (
    SELECT bucket, sum(pending_amount)::text AS amount FROM active GROUP BY bucket
  ), buckets AS (
    SELECT jsonb_agg(
      jsonb_build_object('key', k.key, 'amount', coalesce(b.amount, '0')) ORDER BY k.position
    ) AS body
    FROM (VALUES ('current',1), ('1-30',2), ('31-60',3), ('61-90',4), ('91+',5), ('unknown',6)) AS k(key,position)
    LEFT JOIN grouped_buckets b ON b.bucket = k.key
  ), party_totals AS (
    SELECT party_key AS key, min(party_name) AS name,
           sum(pending_amount) AS pending,
           coalesce(sum(pending_amount) FILTER (WHERE days_past_due > 0), 0) AS overdue,
           count(*)::int AS bill_count
    FROM matching GROUP BY party_key
  ), parties AS (
    SELECT p.*,
      jsonb_build_object('key', key, 'name', name, 'pending', pending::text,
        'overdue', overdue::text, 'billCount', bill_count) AS body
    FROM party_totals p
  ), party_order AS (
    SELECT p.body, row_number() OVER (ORDER BY
      CASE WHEN p_overview OR (f.sort_by = 'outstanding' AND f.sort_dir = 'desc') THEN p.pending END DESC,
      CASE WHEN f.sort_by = 'outstanding' AND f.sort_dir = 'asc' THEN p.pending END ASC,
      CASE WHEN f.sort_by = 'overdue' AND f.sort_dir = 'desc' THEN p.overdue END DESC,
      CASE WHEN f.sort_by = 'overdue' AND f.sort_dir = 'asc' THEN p.overdue END ASC,
      CASE WHEN f.sort_by = 'party' AND f.sort_dir = 'desc' THEN p.name END DESC,
      p.name ASC, p.key ASC
    ) AS position
    FROM parties p CROSS JOIN settings f
  ), page_parties AS (
    SELECT coalesce(jsonb_agg(p.body ORDER BY p.position), '[]'::jsonb) AS body
    FROM party_order p CROSS JOIN settings f
    WHERE CASE WHEN p_overview THEN p.position <= 4
      ELSE p.position BETWEEN (f.party_page - 1) * 20 + 1 AND f.party_page * 20 END
  ), page_bills AS (
    SELECT coalesce(jsonb_agg(
      jsonb_build_object(
        'key', encode(sha256(convert_to(jsonb_build_array(
          b.party_key, b.party_name, b.bill_reference, to_char(b.bill_date,'YYYY-MM-DD')
        )::text, 'UTF8')), 'hex'),
        'reference', b.bill_reference,
        'date', to_char(b.bill_date,'YYYY-MM-DD'),
        'dueDate', to_char(b.due_date,'YYYY-MM-DD'),
        'pending', b.pending_amount::text,
        'daysPastDue', b.days_past_due
      ) ORDER BY b.due_date NULLS LAST, b.bill_date, b.bill_reference, b.party_name
    ), '[]'::jsonb) AS body
    FROM (
      SELECT m.* FROM matching m
      WHERE m.party_key = (SELECT party FROM settings)
      ORDER BY m.due_date NULLS LAST, m.bill_date, m.bill_reference, m.party_name
      LIMIT 20 OFFSET (SELECT (bill_page - 1) * 20 FROM settings)
    ) b
  )
  SELECT CASE WHEN p_overview THEN jsonb_build_object(
    'status', s.status,
    'totals', (SELECT body FROM stats WHERE name = 'totals'),
    'largest', (SELECT body FROM page_parties)
  ) ELSE jsonb_build_object(
    'side', p_side, 'currency', s.currency, 'status', s.status,
    'totals', (SELECT body FROM stats WHERE name = 'totals'),
    'buckets', (SELECT body FROM buckets),
    'parties', (SELECT body FROM page_parties),
    'totalParties', (SELECT body->'partyCount' FROM stats WHERE name = 'filtered'),
    'pageSize', 20,
    'filtered', (SELECT body FROM stats WHERE name = 'filtered'),
    'selected', (
      SELECT jsonb_build_object('party', p.body,
        'bills', (SELECT body FROM page_bills), 'totalBills', p.bill_count, 'billPageSize', 20)
      FROM parties p WHERE p.key = (SELECT party FROM settings)
    )
  ) END
  FROM snapshot s;
$function$;

CREATE FUNCTION tally_bridge.suruchi_outstanding(
  t uuid, c uuid, side text, filters jsonb
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT tally_bridge.suruchi_balance_payload(t,c,side,filters,false);
$function$;

CREATE FUNCTION tally_bridge.suruchi_balance_overview(
  t uuid, c uuid, side text
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT tally_bridge.suruchi_balance_payload(t,c,side,'{}'::jsonb,true);
$function$;

REVOKE ALL ON FUNCTION
  tally_bridge.suruchi_balance_payload(uuid,uuid,text,jsonb,boolean),
  tally_bridge.suruchi_outstanding(uuid,uuid,text,jsonb),
  tally_bridge.suruchi_balance_overview(uuid,uuid,text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  tally_bridge.suruchi_balance_payload(uuid,uuid,text,jsonb,boolean),
  tally_bridge.suruchi_outstanding(uuid,uuid,text,jsonb),
  tally_bridge.suruchi_balance_overview(uuid,uuid,text)
TO suruchi_api_reader;

-- Authenticated calls can choose a report, not a tenant, company or SQL.
-- STABLE keeps the authorization and all report reads in one snapshot.
CREATE FUNCTION public.suruchi_report(report_name text, input_filters jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog
SET timezone = 'UTC'
AS $rpc$
DECLARE
  caller uuid := auth.uid();
  scope_row record;
  scopes_seen integer := 0;
  tenant uuid;
  company uuid;
  currency text;
  filters jsonb;
  pick_period integer;
  pick_page integer;
  pick_bill_page integer;
  bucket_value text;
  bucket_date date;
  party_key text;
  query_text text;
  invoice_entity text;
  invoice_id text;
  page_literal text;
BEGIN
  IF caller IS NULL OR NOT EXISTS (
    SELECT 1 FROM tally_bridge.suruchi_reporting_member AS member WHERE member.user_id = caller
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Reporting access denied.';
  END IF;
  IF report_name = 'access' THEN
    RETURN 'true'::jsonb;
  END IF;
  IF report_name IS NULL OR report_name NOT IN ('overview', 'sales', 'purchases', 'receivables', 'payables', 'invoice')
      OR jsonb_typeof(input_filters) IS DISTINCT FROM 'object'
      OR octet_length(input_filters::text) > 4096 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid report filters.';
  END IF;

  FOR scope_row IN
    SELECT sc.tenant_id, sc.company_id, sc.currency_code FROM tally_bridge.source_company AS sc LIMIT 2
  LOOP
    scopes_seen := scopes_seen + 1;
    tenant := scope_row.tenant_id;
    company := scope_row.company_id;
    currency := scope_row.currency_code;
  END LOOP;
  IF scopes_seen <> 1 THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Reporting workspace unavailable.';
  END IF;

  IF report_name = 'invoice' THEN
    invoice_entity := input_filters ->> 'entity';
    invoice_id := input_filters ->> 'id';
    IF invoice_entity IS NULL OR invoice_entity NOT IN ('sales_invoice', 'purchase_invoice')
        OR jsonb_typeof(input_filters -> 'id') IS DISTINCT FROM 'string'
        OR length(invoice_id) NOT BETWEEN 1 AND 160 OR invoice_id ~ '[[:cntrl:]]' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid invoice filter.';
    END IF;
    RETURN tally_bridge.suruchi_invoice_detail(tenant, company, invoice_entity, invoice_id);
  END IF;

  page_literal := input_filters ->> 'page';
  pick_page := CASE WHEN page_literal ~ '^(10000|[1-9][0-9]{0,3})$' THEN page_literal::integer ELSE 1 END;
  IF report_name IN ('receivables', 'payables') THEN
    page_literal := input_filters ->> 'billPage';
    pick_bill_page := CASE WHEN page_literal ~ '^(10000|[1-9][0-9]{0,3})$' THEN page_literal::integer ELSE 1 END;
    party_key := input_filters ->> 'party';
    query_text := CASE WHEN jsonb_typeof(input_filters -> 'search') = 'string'
      THEN left(btrim(input_filters ->> 'search'), 120) ELSE '' END;
    filters := jsonb_build_object(
      'search', query_text,
      'age', CASE WHEN input_filters ->> 'age' IN ('all','overdue','week','later','current','1-30','31-60','61-90','91+','unknown')
        THEN input_filters ->> 'age' ELSE 'all' END,
      'sort', CASE WHEN input_filters ->> 'sort' IN ('outstanding','overdue','party')
        THEN input_filters ->> 'sort' ELSE 'outstanding' END,
      'order', CASE WHEN input_filters ->> 'order' = 'asc' THEN 'asc' ELSE 'desc' END,
      'page', pick_page, 'billPage', pick_bill_page,
      'party', CASE WHEN party_key ~ '^[A-Za-z0-9_-]{1,128}$' THEN party_key END
    );
    RETURN tally_bridge.suruchi_outstanding(tenant, company,
      CASE WHEN report_name = 'receivables' THEN 'receivable' ELSE 'payable' END, filters);
  END IF;

  pick_period := CASE input_filters ->> 'period' WHEN '7' THEN 7 WHEN '90' THEN 90 ELSE 30 END;
  bucket_value := input_filters ->> 'bucket';
  IF bucket_value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    BEGIN
      bucket_date := bucket_value::date;
    EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
      bucket_date := NULL;
    END;
  END IF;
  filters := jsonb_build_object(
    'period', pick_period, 'page', pick_page,
    'rankBy', CASE WHEN input_filters ->> 'rankBy' = 'item' THEN 'item' ELSE 'party' END,
    'bucket', CASE WHEN bucket_date IS NOT NULL THEN to_char(bucket_date, 'YYYY-MM-DD') END
  );
  CASE report_name
    WHEN 'overview' THEN
      RETURN tally_bridge.suruchi_invoice_overview(tenant, company, filters) || jsonb_build_object(
        'currency', currency,
        'receivables', tally_bridge.suruchi_balance_overview(tenant, company, 'receivable'),
        'payables', tally_bridge.suruchi_balance_overview(tenant, company, 'payable')
      );
    WHEN 'sales' THEN RETURN tally_bridge.suruchi_invoice_report(tenant, company, 'sales_invoice', filters);
    WHEN 'purchases' THEN RETURN tally_bridge.suruchi_invoice_report(tenant, company, 'purchase_invoice', filters);
  END CASE;
END
$rpc$;

REVOKE ALL ON FUNCTION public.suruchi_report(text, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.suruchi_report(text, jsonb) TO authenticated;
-- Function ownership requires CREATE on its schema at transfer time only.
GRANT CREATE ON SCHEMA public TO suruchi_api_reader;
ALTER FUNCTION public.suruchi_report(text, jsonb) OWNER TO suruchi_api_reader;
REVOKE CREATE ON SCHEMA public FROM suruchi_api_reader;
REVOKE SET OPTION FOR suruchi_api_reader FROM CURRENT_USER;
NOTIFY pgrst, 'reload schema';
