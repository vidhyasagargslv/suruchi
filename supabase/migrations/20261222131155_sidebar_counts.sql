-- Exposed only through the same authenticated, single-workspace report RPC.
CREATE FUNCTION tally_bridge.suruchi_sidebar_counts(p_tenant uuid, p_company uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $$
  WITH parties AS (
    SELECT DISTINCT b.side,
      coalesce('id:' || nullif(b.source_party_id, ''), 'name:' || b.party_name) AS party
    FROM tally_bridge.report_current_outstanding_bills AS b
    WHERE b.tenant_id = p_tenant AND b.company_id = p_company
  )
  SELECT jsonb_build_object(
    'receivables', count(*) FILTER (WHERE side = 'receivable'),
    'payables', count(*) FILTER (WHERE side = 'payable')
  )
  FROM parties;
$$;

REVOKE ALL ON FUNCTION tally_bridge.suruchi_sidebar_counts(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION tally_bridge.suruchi_sidebar_counts(uuid, uuid) TO suruchi_api_reader;
