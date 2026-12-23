-- Run only on a disposable database after migrations.
begin;
reset role;
do $$
begin
  if exists (select from tally_bridge.source_company) then
    raise exception 'Requires an empty test workspace';
  end if;
end $$;
insert into tally_bridge.source_company(tenant_id,company_id,tally_company_name)
values (gen_random_uuid(),gen_random_uuid(),'Fixture');

insert into tally_bridge.invoice(tenant_id,company_id,entity,voucher_guid,voucher_number,
  voucher_type,voucher_date,party_name,gross_amount,is_invoice,is_cancelled,is_optional,is_deleted,raw_record)
select tenant_id,company_id,'sales_invoice',i::text,i::text,'Sales',
  (transaction_timestamp() at time zone 'Asia/Kolkata')::date,'Buyer',20,true,false,false,false,'{}'
from tally_bridge.source_company cross join generate_series(1,22) i;

insert into tally_bridge.invoice_item_line(tenant_id,company_id,entity,voucher_guid,line_no,
  item_name,qty,unit,rate,discount,signed_amount,direction)
select tenant_id,company_id,entity,voucher_guid,n,
  case when voucher_guid='22' then 'Other' else 'Milk' end,
  2,case when voucher_guid='22' and n=1 then 'kg' else 'L' end,5,0,10,'out'
from tally_bridge.invoice cross join generate_series(1,2) n;

set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',gen_random_uuid())::text,true);
do $$
declare
  filters jsonb := '{"rankBy":"item"}';
  report jsonb := public.suruchi_report('sales',filters);
  first_page jsonb;
  second_page jsonb;
begin
  assert public.suruchi_report('overview','{"sidebarOnly":true}') = '{"receivables":0,"payables":0}'::jsonb;
  assert report->'rankingKey' = 'null'::jsonb;
  assert (report#>>'{ranking,0,quantity}')::numeric = 84;
  assert report#>>'{ranking,0,unit}' = 'L';
  assert report#>'{ranking,1,quantity}' = 'null'::jsonb;
  filters := filters || jsonb_build_object('rankingKey',report#>>'{ranking,0,key}');
  first_page := public.suruchi_report('sales',filters);
  second_page := public.suruchi_report('sales',filters || '{"page":2}'::jsonb);
  assert (first_page->>'totalInvoices')::int = 21;
  assert jsonb_array_length(first_page->'invoices') = 20;
  assert jsonb_array_length(second_page->'invoices') = 1;
  assert not (first_page->'invoices' @> (second_page->'invoices'));
  assert public.suruchi_report('sales',filters || '{"rankBy":"party"}'::jsonb)->>'totalInvoices' = '0';
  begin
    perform public.suruchi_report('sales','{"rankingKey":"invalid"}');
    raise exception 'Invalid key was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;
rollback;
