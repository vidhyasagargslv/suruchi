-- Apply atomically after the private sidebar counts helper.
-- Keep the existing public RPC, grants, auth and single-workspace scope.
-- An unfiltered report returns rankingKey: null as the paging capability marker.
create or replace function tally_bridge.suruchi_invoice_report(p_tenant uuid, p_company uuid, p_entity text, p_filters jsonb)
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
  ), ranking_input as (
    -- Group by source ID or exact supplied name, never link source objects by name.
    select coalesce('id:' || nullif(h.source_party_id, ''), 'name:' || h.party_name) as identity,
           h.party_name as name, h.gross_amount::numeric as value, h.voucher_guid,
           null::numeric as qty, null::text as unit
    from tally_bridge.report_invoices h cross join window_selection f
    where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
      and h.voucher_date between f.begins and f.ends
      and not f.rank_items and nullif(btrim(h.party_name), '') is not null
    union all
    select coalesce('id:' || nullif(l.source_item_id, ''), 'name:' || l.item_name) as identity,
           l.item_name as name, abs(l.signed_amount)::numeric as value, l.voucher_guid,
           abs(l.qty)::numeric as qty, nullif(btrim(l.unit), '') as unit
    from tally_bridge.report_invoice_items l cross join window_selection f
    where l.tenant_id = p_tenant and l.company_id = p_company and l.entity = p_entity
      and l.voucher_date between f.begins and f.ends
      and f.rank_items and nullif(btrim(l.item_name), '') is not null
      and l.direction = case when p_entity = 'sales_invoice' then 'out' else 'in' end
  ), grouped as (
    select identity, min(name) as name, sum(value) as amount, count(distinct voucher_guid) as count,
           case when count(unit) = count(*) and min(unit) = max(unit) then sum(qty)::text end as quantity,
           case when count(unit) = count(*) and min(unit) = max(unit) then min(unit) end as unit
    from ranking_input group by identity
  ), top_ten as (
    select *, sum(amount) over () as total from grouped
    order by amount desc, name asc, identity asc limit 10
  ), leaders as (
    select l.*, encode(sha256(convert_to(jsonb_build_array(p_tenant::text, p_company::text, l.identity)::text, 'UTF8')), 'hex') as key
    from top_ten l
  ), matched as (
    -- Use the same scoped identity and direction as ranking, including repeated lines.
    select distinct r.voucher_guid
    from ranking_input r join leaders l using (identity)
    where p_filters->>'rankingKey' is not null and l.key = p_filters->>'rankingKey'
  ), invoice_page as (
    select
      tally_bridge.suruchi_invoice_row(h.voucher_guid, h.voucher_number, h.voucher_date,
         h.voucher_reference, h.party_name, h.voucher_type, h.gross_amount) as data,
      h.voucher_date, h.voucher_guid
    from tally_bridge.report_invoices h cross join window_selection f
    where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
      and h.voucher_date between f.begins and f.ends
      and (p_filters->>'rankingKey' is null or h.voucher_guid in (select voucher_guid from matched))
    order by h.voucher_date desc, h.voucher_guid asc
    limit 20 offset (select row_offset from window_selection)
  ), ranking as (
    select jsonb_agg(jsonb_build_object(
      'key', l.key,
      'name', l.name, 'amount', l.amount::text, 'count', l.count,
      'quantity', l.quantity, 'unit', l.unit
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
    'rankingKey', p_filters->>'rankingKey',
    'totalInvoices', case when p_filters->>'rankingKey' is not null then (select count(*) from matched)
      when f.bucket is null then (summary.data->>'invoices')::bigint else (
      select count(*) from tally_bridge.report_invoices h
      where h.tenant_id = p_tenant and h.company_id = p_company and h.entity = p_entity
        and h.voucher_date between f.begins and f.ends
    ) end,
    'pageSize', 20, 'ranking', coalesce(ranking.data, '[]'::jsonb),
    'rankTotal', coalesce(ranking.total, '0'), 'bucket', f.bucket
  )
  from w cross join window_selection f cross join summary cross join ranking;
$$;

GRANT suruchi_api_reader TO CURRENT_USER WITH INHERIT TRUE, SET FALSE;

CREATE OR REPLACE FUNCTION public.suruchi_report(report_name text, input_filters jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog
SET timezone = 'UTC'
AS $rpc$
DECLARE
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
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
  -- Only the Data API's verified account claims determine access.
  IF claims ->> 'role' IS DISTINCT FROM 'authenticated'
     OR nullif(claims ->> 'sub', '') IS NULL
     OR coalesce(claims ->> 'is_anonymous', 'false') <> 'false' THEN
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

  IF input_filters ? 'rankingKey' AND (
    report_name NOT IN ('sales', 'purchases') OR
    jsonb_typeof(input_filters->'rankingKey') <> 'string' OR
    (input_filters->>'rankingKey') !~ '^[0-9a-f]{64}$'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid ranking key.';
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
    'rankingKey', input_filters ->> 'rankingKey',
    'rankBy', CASE WHEN input_filters ->> 'rankBy' = 'item' THEN 'item' ELSE 'party' END,
    'bucket', CASE WHEN bucket_date IS NOT NULL THEN to_char(bucket_date, 'YYYY-MM-DD') END
  );
  CASE report_name
    WHEN 'overview' THEN
      IF input_filters ->> 'sidebarOnly' = 'true' THEN
        RETURN tally_bridge.suruchi_sidebar_counts(tenant, company);
      END IF;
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

REVOKE INHERIT OPTION FOR suruchi_api_reader FROM CURRENT_USER;

NOTIFY pgrst, 'reload schema';
