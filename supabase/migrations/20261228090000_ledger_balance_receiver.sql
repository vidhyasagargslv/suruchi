-- One company per project. Stage idempotent parts and publish atomically.
create table tally_bridge.ledger_balance_snapshots (
 id text primary key check(id ~ '^[0-9a-f]{32}$'),
 tenant_id uuid not null, company_id uuid not null,
 company_guid text not null, as_of_date date not null, captured_at timestamptz not null,
 part_count integer not null check(part_count between 1 and 400),
 confirmed_at timestamptz, activated_at timestamptz, created_at timestamptz not null default clock_timestamp(),
 foreign key(tenant_id,company_id,company_guid) references tally_bridge.source_company(tenant_id,company_id,tally_company_guid),
 unique(tenant_id,company_id,id)
);
create table tally_bridge.ledger_balance_current (
 tenant_id uuid,company_id uuid,snapshot_id text not null,
 primary key(tenant_id,company_id),
 foreign key(tenant_id,company_id,snapshot_id) references tally_bridge.ledger_balance_snapshots(tenant_id,company_id,id)
);
create table tally_bridge.ledger_balance_parts (
 snapshot_id text references tally_bridge.ledger_balance_snapshots on delete cascade,
 part_number int, digest text not null, records jsonb, primary key(snapshot_id,part_number)
);
create table tally_bridge.ledger_balance_entries (
 snapshot_id text references tally_bridge.ledger_balance_snapshots on delete cascade,
 ledger_guid text, ledger_name text not null,parent_group text not null,
 root_group text not null check(root_group in ('Sundry Debtors','Sundry Creditors')),
 closing_balance tally_bridge.exact_decimal not null check(closing_balance>=0),
 balance_type text not null check(balance_type in ('Dr','Cr','Zero')),
 check((closing_balance=0)=(balance_type='Zero')),
 primary key(snapshot_id,ledger_guid)
);
create table tally_bridge.ledger_invoice_links (
 snapshot_id text, ledger_guid text not null, entity text check(entity in ('sales_invoice','purchase_invoice')),
 voucher_guid text, voucher_date date not null,
 primary key(snapshot_id,entity,voucher_guid),
 foreign key(snapshot_id,ledger_guid) references tally_bridge.ledger_balance_entries on delete cascade
);
create index ledger_link_party on tally_bridge.ledger_invoice_links(snapshot_id,ledger_guid);
revoke all on tally_bridge.ledger_balance_snapshots,tally_bridge.ledger_balance_current,tally_bridge.ledger_balance_parts,
 tally_bridge.ledger_balance_entries,tally_bridge.ledger_invoice_links from public,anon,authenticated;

create function public.tally_receive_ledger_part(p_payload jsonb) returns void
language plpgsql security definer set search_path=pg_catalog,tally_bridge as $$
declare
 c source_company%rowtype;
 s ledger_balance_snapshots%rowtype;
 sid text:=p_payload->>'snapshot_id';
 n integer:=(p_payload->>'part_number')::integer;
 parts integer:=(p_payload->>'part_count')::integer;
 day date:=(p_payload->>'as_of_date')::date;
 stamp timestamptz:=(p_payload->>'captured_at')::timestamptz;
 rows_json jsonb:=p_payload->'records';
 fingerprint text:=encode(sha256(convert_to(p_payload::text,'UTF8')),'hex');
begin
 select * into strict c from source_company for update;
 if c.tally_company_name is distinct from p_payload->>'company' or c.tally_company_guid is null
    or c.tally_company_guid is distinct from p_payload->>'company_guid' then
  raise insufficient_privilege;
 end if;
 if p_payload->>'entity' is distinct from 'ledger_balances' or p_payload->'version' is distinct from '1'::jsonb
 or day is null or stamp is null or day > (stamp at time zone 'Asia/Kolkata')::date
 or stamp>clock_timestamp()+interval '10 minutes' then raise invalid_parameter_value;end if;
 if p_payload->'unchanged'='true'::jsonb then
  update ledger_balance_snapshots a set confirmed_at=greatest(a.confirmed_at,stamp)
  from ledger_balance_current x where x.tenant_id=c.tenant_id and x.company_id=c.company_id
    and x.snapshot_id=sid and a.id=sid and a.as_of_date=day and stamp>=a.captured_at;
  if not found then raise unique_violation;end if;
  return;
 end if;
 if n is null or n not between 1 and parts or jsonb_typeof(rows_json) is distinct from 'array'
 or jsonb_array_length(rows_json) not between 1 and 250 then raise invalid_parameter_value; end if;
 insert into ledger_balance_snapshots(id,tenant_id,company_id,company_guid,as_of_date,captured_at,part_count)
 values(sid,c.tenant_id,c.company_id,c.tally_company_guid,day,stamp,parts) on conflict do nothing;
 select * into strict s from ledger_balance_snapshots where id=sid;
 if (s.tenant_id,s.company_id,s.as_of_date,s.captured_at,s.part_count) is distinct from
    (c.tenant_id,c.company_id,day,stamp,parts) then raise unique_violation; end if;
 if exists(select from ledger_balance_parts where snapshot_id=sid and part_number=n) then
   if exists(select from ledger_balance_parts where snapshot_id=sid and part_number=n and digest=fingerprint) then return; end if;
   raise unique_violation;
 end if;
 if exists(select from ledger_balance_current x join ledger_balance_snapshots a on a.id=x.snapshot_id
   where x.company_id=c.company_id and x.tenant_id=c.tenant_id and greatest(a.captured_at,a.confirmed_at)>=stamp) then raise unique_violation; end if;
 insert into ledger_balance_parts values(sid,n,fingerprint,rows_json);
 if (select count(*) from ledger_balance_parts where snapshot_id=sid)<>parts then return; end if;
 insert into ledger_balance_entries
 select sid,r->>'guid',r->>'name',r->>'parent_group',r->>'root_group',(r->>'closing_balance')::numeric,r->>'balance_type'
 from ledger_balance_parts p cross join lateral jsonb_array_elements(p.records) r
 where p.snapshot_id=sid and not (r?'voucher_guid');
 if not found then raise invalid_parameter_value; end if;
 insert into ledger_invoice_links
 select sid,r->>'guid',r->>'entity',r->>'voucher_guid',(r->>'voucher_date')::date
 from ledger_balance_parts p cross join lateral jsonb_array_elements(p.records) r
 where p.snapshot_id=sid and r?'voucher_guid';
 if exists(select from ledger_invoice_links where snapshot_id=sid and voucher_date>day) then raise invalid_parameter_value; end if;
 update ledger_balance_parts set records=null where snapshot_id=sid;
 update ledger_balance_snapshots set activated_at=clock_timestamp() where id=sid;
 insert into ledger_balance_current values(c.tenant_id,c.company_id,sid)
 on conflict(tenant_id,company_id) do update set snapshot_id=excluded.snapshot_id;
 -- Keep latest two complete captures and the final capture of each earlier day.
 delete from ledger_balance_snapshots where id in (
  select id from (
    select id,as_of_date,row_number() over(order by captured_at desc) overall,
      row_number() over(partition by as_of_date order by captured_at desc) daily
    from ledger_balance_snapshots where tenant_id=c.tenant_id and company_id=c.company_id and activated_at is not null
  ) a where overall>2 and daily>1
 );
end $$;
revoke all on function public.tally_receive_ledger_part(jsonb) from public,anon,authenticated;
grant execute on function public.tally_receive_ledger_part(jsonb) to service_role;
notify pgrst,'reload schema';
