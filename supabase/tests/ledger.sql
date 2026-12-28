-- Disposable, empty database only. Roll back the entire fixture.
begin;
insert into tally_bridge.source_company values ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Demo','company','INR');
insert into tally_bridge.invoice(tenant_id,company_id,entity,voucher_guid,voucher_number,voucher_type,voucher_date,party_name,gross_amount,is_invoice,is_cancelled,is_optional,is_deleted,raw_record)
select tenant_id,company_id,'sales_invoice',v,v,'Sales',date '2026-01-31'-days,'Old name',amount,true,false,false,false,'{}'
from tally_bridge.source_company cross join (values ('new',30,80.25),('old',31,100),('other',60,750)) data(v,days,amount);
do $$
declare
 first_part jsonb:='{"entity":"ledger_balances","version":1,"company":"Demo","company_guid":"company","snapshot_id":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","as_of_date":"2026-01-31","captured_at":"2026-01-31T06:00:00Z","part_number":1,"part_count":2,"records":[
 {"guid":"a","name":"Customer","root_group":"Sundry Debtors","parent_group":"Local","closing_balance":"125.25","balance_type":"Dr"},
 {"guid":"b","name":"Credit","root_group":"Sundry Debtors","parent_group":"Local","closing_balance":"12","balance_type":"Cr"},
 {"guid":"c","name":"Supplier","root_group":"Sundry Creditors","parent_group":"Local","closing_balance":"50","balance_type":"Cr"}]}';
 last_part jsonb:=first_part||'{"part_number":2,"records":[{"guid":"a","voucher_guid":"new","entity":"sales_invoice","voucher_date":"2026-01-01"},{"guid":"a","voucher_guid":"old","entity":"sales_invoice","voucher_date":"2025-12-31"}]}'::jsonb;
begin
 begin
 perform public.tally_receive_ledger_part(first_part||'{"company_guid":"wrong"}'::jsonb);
 raise exception 'wrong company accepted';
 exception when insufficient_privilege then null; end;
 perform public.tally_receive_ledger_part(last_part);
 perform public.tally_receive_ledger_part(last_part);
 if exists(select from tally_bridge.ledger_balance_current) then raise exception 'partial publication'; end if;
 begin
 perform public.tally_receive_ledger_part(last_part||'{"bad":true}'::jsonb);
 raise exception 'conflicting replay';
 exception when unique_violation then null; end;
 perform public.tally_receive_ledger_part(first_part);
 perform public.tally_receive_ledger_part(first_part);
 perform public.tally_receive_ledger_part((first_part-'part_count'-'part_number'-'records')||
   '{"unchanged":true,"captured_at":"2026-02-01T10:00:00Z"}'::jsonb);
 if (select confirmed_at from tally_bridge.ledger_balance_snapshots) is distinct from '2026-02-01T10:00:00Z'::timestamptz then raise exception 'confirmation';end if;
end $$;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000003"}';
do $$
declare
 r jsonb:=public.suruchi_ledger_report('customer-ledger','{}');
 party text:=r#>>'{parties,0,key}';
begin
 if r#>>'{totals,amount}' is distinct from '125.25' or (r#>>'{totals,overdue}')::numeric is distinct from 45
 or (r#>>'{totals,opposite}')::numeric is distinct from 12 then raise exception 'bad totals %',r; end if;
 r:=public.suruchi_ledger_report('customer-ledger',jsonb_build_object('party',party,'age','overdue'));
 if (r#>>'{selected,totalBills}')::integer is distinct from 2 or (r#>>'{selected,bills,1,pending}')::numeric is distinct from 45 then raise exception 'bad history %',r; end if;
 r:=public.suruchi_ledger_report('supplier-ledger','{}');
 if r#>>'{totals,unknownDue}' is distinct from '50' then raise exception 'missing history'; end if;
 r:=public.suruchi_ledger_report('overview','{"sidebarOnly":true}');
 if r <> '{"receivables":1,"payables":1}'::jsonb then raise exception 'bad sidebar';end if;
 r:=public.suruchi_ledger_report('overview','{}');
 if r#>>'{receivables,largest,0,name}' is distinct from 'Customer' then raise exception 'bad overview';end if;
end $$;
rollback;
