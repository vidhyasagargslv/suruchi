-- Keep legacy bill reporting independently deployable and callable.
grant select on tally_bridge.ledger_balance_current,tally_bridge.ledger_balance_snapshots,
 tally_bridge.ledger_balance_entries,tally_bridge.ledger_invoice_links to suruchi_api_reader;

create function tally_bridge.ledger_report(t uuid,c uuid,side text,f jsonb)
returns jsonb language sql stable security invoker set search_path=pg_catalog as $$
with snap as materialized (
 select a.* from tally_bridge.ledger_balance_current x
 join tally_bridge.ledger_balance_snapshots a on a.id=x.snapshot_id
 where x.tenant_id=t and x.company_id=c
), led as materialized (
 select e.*,s.as_of_date,encode(sha256(convert_to(e.ledger_guid,'UTF8')),'hex') as key,
 case when e.balance_type=case side when 'receivable' then 'Dr' else 'Cr' end then e.closing_balance else 0 end as due
 from snap s join tally_bridge.ledger_balance_entries e on e.snapshot_id=s.id
 where e.root_group=case side when 'receivable' then 'Sundry Debtors' else 'Sundry Creditors' end
), history as materialized (
 select l.key,l.due,l.as_of_date-k.voucher_date age,k.entity,k.voucher_guid,k.voucher_date,i.voucher_number,
 i.gross_amount, i.voucher_guid is null missing,
 k.entity=case side when 'receivable' then 'sales_invoice' else 'purchase_invoice' end eligible
 from led l join tally_bridge.ledger_invoice_links k using(snapshot_id,ledger_guid)
 left join tally_bridge.report_invoices i on i.tenant_id=t and i.company_id=c and i.voucher_guid=k.voucher_guid
 and i.entity=k.entity and i.voucher_date=k.voucher_date and (i.source_party_id is null or i.source_party_id=l.ledger_guid)
), ranked as (
 select *,bool_or(missing and eligible) over(partition by key) incomplete,
 coalesce(sum(gross_amount) filter(where eligible) over(partition by key order by voucher_date desc,voucher_guid desc,entity
 rows between unbounded preceding and 1 preceding),0) newer from history
), allocated as materialized (
 select *,case when eligible and not incomplete then least(gross_amount,greatest(0,due-newer)) else 0 end est
 from ranked where not missing
), agg as (
 select key,count(*) bills,coalesce(sum(est),0) aged,
 coalesce(sum(est) filter(where age<=30),0) recent,coalesce(sum(est) filter(where age between 31 and 60),0) a,
 coalesce(sum(est) filter(where age between 61 and 90),0) b,coalesce(sum(est) filter(where age>90),0) d,
 bool_or(strpos(lower(voucher_number),lower(f->>'search'))>0) found
 from allocated group by key
), balances as (
 select l.*,coalesce(bills,0) bills,coalesce(recent,0) recent,coalesce(a,0) a,coalesce(b,0) b,coalesce(d,0) d,
 coalesce(aged-recent,0) overdue,due-coalesce(aged,0) unknown,found
 from led l left join agg using(key)
), parties as materialized (
 select *,jsonb_build_object('key',key,'name',ledger_name,'pending',due::text,'billCount',bills,'overdue',overdue::text,
 'closing',closing_balance::text,'direction',balance_type,'unclassified',unknown::text) party
 from balances
), matched as materialized (
 select * from parties where (coalesce(f->>'search','')='' or found or strpos(lower(ledger_name),lower(f->>'search'))>0)
 and case f->>'age' when 'current' then recent>0 when '31-60' then a>0 when '61-90' then b>0 when '91+' then d>0
 when 'overdue' then overdue>0 when 'unknown' then unknown>0 when 'opposite' then closing_balance>due
 when 'zero' then closing_balance=0 when 'all-ledgers' then true else due>0 end
), totals as (
 select filtered, jsonb_build_object('amount',coalesce(sum(due),0)::text,'overdue',coalesce(sum(overdue),0)::text,
 'dueSoon',coalesce(sum(recent),0)::text,'dueLater','0','unknownDue',coalesce(sum(unknown),0)::text,
 'opposite',coalesce(sum(closing_balance-due),0)::text,'billCount',coalesce(sum(bills),0),'partyCount',count(*)) data,
 jsonb_build_array(jsonb_build_object('key','current','amount',coalesce(sum(recent),0)::text),
 jsonb_build_object('key','31-60','amount',coalesce(sum(a),0)::text),
 jsonb_build_object('key','61-90','amount',coalesce(sum(b),0)::text),
 jsonb_build_object('key','91+','amount',coalesce(sum(d),0)::text),
 jsonb_build_object('key','unknown','amount',coalesce(sum(unknown),0)::text)) buckets
 from (select false filtered,p.* from parties p where closing_balance>0 union all select true,m.* from matched m) u
 group by filtered
), stats as (
 select x.filtered,coalesce(data,jsonb_build_object('amount','0','overdue','0','dueSoon','0','dueLater','0','unknownDue','0',
 'billCount',0,'partyCount',0,'opposite','0')) data,coalesce(buckets,'[]') buckets
 from (values(true),(false)) x(filtered) left join totals using(filtered)
), page as (
 select party from matched order by
 case when f->>'sort'='party' and f->>'order'='asc' then lower(ledger_name) end,
 case when f->>'sort'='party' and f->>'order'='desc' then lower(ledger_name) end desc,
 case when f->>'order'='asc' then case when f->>'sort'='overdue' then overdue else closing_balance end end,
 case when f->>'sort'='overdue' then overdue else closing_balance end desc,key
 limit 30 offset ((coalesce((f->>'page')::int,1)-1)*30)
), selected as (
 select jsonb_build_object('party',p.party,'totalBills',p.bills,'billPageSize',20,'bills',coalesce((
 select jsonb_agg(row) from (
 select jsonb_build_object('key',entity||':'||voucher_guid,'id',voucher_guid,'entity',entity,
 'reference',coalesce(nullif(voucher_number,''),'Unnumbered invoice'),'date',voucher_date,'age',age,'gross',gross_amount::text,
 'pending',est::text,'dueDate',null,'daysPastDue',greatest(age-30,0)) row
 from allocated where key=p.key order by voucher_date desc,voucher_guid desc,entity
 limit 20 offset ((coalesce((f->>'billPage')::int,1)-1)*20)) detail),'[]')) item
 from matched p where p.key=f->>'party'
)
select jsonb_build_object('side',side,'ledger',true,'status',jsonb_build_object('hasSnapshot',s.id is not null,
 'asOfDate',s.as_of_date,'capturedAt',greatest(s.captured_at,s.confirmed_at),'activatedAt',s.activated_at,
 'invoiceVersion',(select max(received_at) from tally_bridge.invoice where tenant_id=t and company_id=c)),
 'totals',a.data||jsonb_build_object('partyCount',(select count(*) from parties where due>0)),
 'buckets',a.buckets,'parties',coalesce((select jsonb_agg(party) from page),'[]'),
 'largest',coalesce((select jsonb_agg(party) from (select party from parties where due>0 order by due desc,key limit 5) top5),'[]'),
 'filtered',b.data,'totalParties',(select count(*) from matched),'pageSize',30,'selected',(select item from selected))
 from stats a cross join stats b left join snap s on true where not a.filtered and b.filtered
$$;
revoke all on function tally_bridge.ledger_report(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function tally_bridge.ledger_report(uuid,uuid,text,jsonb) to suruchi_api_reader;

create function public.suruchi_ledger_report(report_name text,input_filters jsonb default '{}')
returns jsonb language plpgsql stable security definer set search_path=pg_catalog set timezone='UTC' as $$
declare
 claims jsonb:=nullif(current_setting('request.jwt.claims',true),'')::jsonb;
 t uuid; c uuid; currency text; k text; f jsonb:=input_filters;
begin
 if claims->>'role' is distinct from 'authenticated' or nullif(claims->>'sub','') is null
 or coalesce(claims->>'is_anonymous','false')<>'false' then raise insufficient_privilege; end if;
 if jsonb_typeof(f) is distinct from 'object' or octet_length(f::text)>4096 then raise invalid_parameter_value; end if;
 begin
 select sc.tenant_id,sc.company_id,sc.currency_code into strict t,c,currency from tally_bridge.source_company sc;
 exception when no_data_found or too_many_rows then raise exception using errcode='PT403',message='Workspace unavailable'; end;
 foreach k in array array['page','billPage'] loop
 if f?k and coalesce(f->>k,'') !~ '^(10000|[1-9][0-9]{0,3})$' then raise invalid_parameter_value; end if;
 end loop;
 if report_name='overview' then
 if f->>'sidebarOnly'='true' then
 return (select jsonb_build_object('receivables',count(*) filter(where root_group='Sundry Debtors' and balance_type='Dr'),
 'payables',count(*) filter(where root_group='Sundry Creditors' and balance_type='Cr'))
 from tally_bridge.ledger_balance_current x join tally_bridge.ledger_balance_entries e using(snapshot_id)
 where x.tenant_id=t and x.company_id=c);
 end if;
 return tally_bridge.suruchi_invoice_overview(t,c,jsonb_build_object('period',case f->>'period' when '7' then 7 when '90' then 90 else 30 end))
 ||jsonb_build_object('currency',currency,'receivables',tally_bridge.ledger_report(t,c,'receivable','{}')-'parties'-'selected',
 'payables',tally_bridge.ledger_report(t,c,'payable','{}')-'parties'-'selected');
 end if;
 if report_name in ('customer-ledger','supplier-ledger') then
 return tally_bridge.ledger_report(t,c,case report_name when 'customer-ledger' then 'receivable' else 'payable' end,f)
 ||jsonb_build_object('currency',currency);
 end if;
 raise invalid_parameter_value;
end $$;
revoke all on function public.suruchi_ledger_report(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.suruchi_ledger_report(text,jsonb) to authenticated;
grant suruchi_api_reader to current_user with set true, inherit false;
grant create on schema public to suruchi_api_reader;
alter function public.suruchi_ledger_report(text,jsonb) owner to suruchi_api_reader;
revoke create on schema public from suruchi_api_reader;
revoke set option for suruchi_api_reader from current_user;
notify pgrst,'reload schema';
