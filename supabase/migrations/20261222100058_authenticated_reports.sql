-- Apply in one transaction after disabling public sign-up in Supabase Auth.
-- Temporarily inherit the function owner's privileges for CREATE OR REPLACE.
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

REVOKE INHERIT OPTION FOR suruchi_api_reader FROM CURRENT_USER;

-- Preserve historical rows for rollback but retire all reporting access to them.
REVOKE SELECT (user_id) ON tally_bridge.suruchi_reporting_member FROM suruchi_api_reader;
DROP POLICY suruchi_reporter_own_membership ON tally_bridge.suruchi_reporting_member;
NOTIFY pgrst, 'reload schema';
