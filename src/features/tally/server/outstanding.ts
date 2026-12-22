import type postgres from "postgres";
import type {
  BalanceParty, BalanceTotals, BillRow, OutstandingFilter, OutstandingReport, Scope, Side, SnapshotStatus,
} from "../contracts";

type Tx = postgres.TransactionSql;
type SnapshotRow = SnapshotStatus & { currency: string };
type Bucket = OutstandingReport["buckets"][number];

const partyPageSize = 20;
const billPageSize = 20;
const blankStatus: SnapshotStatus = { hasSnapshot: false, asOfDate: null, capturedAt: null, activatedAt: null };
const zero: BalanceTotals = {
  amount: "0", overdue: "0", dueSoon: "0", dueLater: "0", unknownDue: "0", billCount: 0, partyCount: 0,
};
const bucketKeys: Bucket["key"][] = ["current", "1-30", "31-60", "61-90", "91+", "unknown"];

function activeBills(tx: Tx, scope: Scope, side: Side) {
  return tx`
    select b.party_name, b.bill_reference, b.bill_date, b.due_date, b.pending_amount, b.days_past_due,
           b.due_date - b.as_on_date as until_due,
           encode(sha256(convert_to(jsonb_build_array(
             b.tenant_id, b.company_id,
             coalesce('id:' || nullif(b.source_party_id, ''), 'name:' || b.party_name)
           )::text, 'UTF8')), 'hex') as party_key,
           case
             when b.days_past_due is null then 'unknown'
             when b.days_past_due = 0 then 'current'
             when b.days_past_due <= 30 then '1-30'
             when b.days_past_due <= 60 then '31-60'
             when b.days_past_due <= 90 then '61-90'
             else '91+'
           end as bucket
    from tally_bridge.report_current_outstanding_bills b
    where b.tenant_id = ${scope.tenantId}::uuid
      and b.company_id = ${scope.companyId}::uuid
      and b.side = ${side}
  `;
}

function filterBills(tx: Tx, filter: OutstandingFilter) {
  const condition = (() => {
    switch (filter.age) {
      case "all": return tx`true`;
      case "overdue": return tx`days_past_due > 0`;
      case "week": return tx`until_due between 0 and 7`;
      case "later": return tx`until_due > 7`;
      default: return tx`bucket = ${filter.age}`;
    }
  })();

  // Search uses literal characters, not caller-supplied LIKE wildcards.
  return tx`
    where ${condition}
      and (${filter.search} = ''
           or strpos(lower(party_name), lower(${filter.search})) > 0
           or strpos(lower(bill_reference), lower(${filter.search})) > 0)
  `;
}

function balanceAmounts(tx: Tx) {
  return tx`
    coalesce(sum(pending_amount), 0)::text as amount,
    coalesce(sum(pending_amount) filter (where days_past_due > 0), 0)::text as overdue,
    coalesce(sum(pending_amount) filter (where until_due between 0 and 7), 0)::text as "dueSoon",
    coalesce(sum(pending_amount) filter (where until_due > 7), 0)::text as "dueLater",
    coalesce(sum(pending_amount) filter (where days_past_due is null), 0)::text as "unknownDue",
    count(*)::int as "billCount",
    count(distinct party_key)::int as "partyCount"
  `;
}

function groupedParties(tx: Tx) {
  return tx`
    select party_key as key, min(party_name) as name, sum(pending_amount)::numeric as pending,
           coalesce(sum(pending_amount) filter (where days_past_due > 0), 0)::numeric as overdue,
           count(*)::int as "billCount"
    from matching
    group by party_key
  `;
}

function partyColumns(tx: Tx) {
  return tx`key, name, pending::text as pending, overdue::text as overdue, "billCount"`;
}

export async function readCompanyCurrency(tx: Tx, scope: Scope) {
  const [row] = await tx<{ currency: string }[]>`
    select currency_code as currency
    from tally_bridge.report_outstanding_status
    where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
      and side = 'receivable'
  `;
  if (!row) throw new Error("The configured reporting company is not available.");
  return row.currency;
}

async function readStatus(tx: Tx, scope: Scope, side: Side): Promise<SnapshotRow> {
  const [row] = await tx<SnapshotRow[]>`
    select currency_code as currency, has_snapshot as "hasSnapshot",
           to_char(as_on_date, 'YYYY-MM-DD') as "asOfDate",
           to_char(captured_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as "capturedAt",
           to_char(activated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as "activatedAt"
    from tally_bridge.report_outstanding_status
    where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
      and side = ${side}
  `;
  if (!row) throw new Error("The configured reporting company is not available.");
  return row;
}

export async function readBalanceOverview(tx: Tx, scope: Scope, side: Side) {
  const { currency, ...status } = await readStatus(tx, scope, side);
  if (!status.hasSnapshot) return { currency, status, totals: zero, largest: [] };
  const [totals = zero] = await tx<BalanceTotals[]>`
    with matching as (${activeBills(tx, scope, side)})
    select ${balanceAmounts(tx)} from matching
  `;
  const largest = await tx<BalanceParty[]>`
    with matching as (${activeBills(tx, scope, side)}), parties as (${groupedParties(tx)})
    select ${partyColumns(tx)}
    from parties order by parties.pending desc, parties.name, parties.key
    limit 4
  `;
  return { currency, status, totals, largest: Array.from(largest) };
}

export async function queryOutstanding(
  tx: Tx, scope: Scope, side: Side, filter: OutstandingFilter,
): Promise<OutstandingReport> {
  const { currency, ...status } = await readStatus(tx, scope, side);
  const empty = {
    side, currency, status: status.hasSnapshot ? status : blankStatus,
    totals: zero, buckets: bucketKeys.map((key) => ({ key, amount: "0" })),
    parties: [], totalParties: 0, pageSize: partyPageSize, filtered: zero, selected: null,
  };
  if (!status.hasSnapshot) return empty;

  const scopeSql = activeBills(tx, scope, side);
  const predicate = filterBills(tx, filter);
  const [totals = zero] = await tx<BalanceTotals[]>`
    with matching as (${scopeSql})
    select ${balanceAmounts(tx)} from matching
  `;
  const groupedBuckets = await tx<Bucket[]>`
    with matching as (${scopeSql})
    select bucket as key, sum(pending_amount)::text as amount
    from matching group by bucket
  `;
  const buckets = bucketKeys.map((key) => ({
    key, amount: groupedBuckets.find((entry) => entry.key === key)?.amount ?? "0",
  }));
  const [filtered = zero] = filter.search || filter.age !== "all"
    ? await tx<BalanceTotals[]>`
      with active as (${scopeSql}), matching as (select * from active ${predicate})
      select ${balanceAmounts(tx)} from matching
    `
    : [totals];

  const sort = filter.sort === "party" ? tx`parties.name` : filter.sort === "overdue" ? tx`parties.overdue` : tx`parties.pending`;
  const direction = filter.order === "asc" ? tx`asc` : tx`desc`;
  const parties = await tx<BalanceParty[]>`
    with active as (${scopeSql}), matching as (select * from active ${predicate}),
      parties as (${groupedParties(tx)})
    select ${partyColumns(tx)}
    from parties
    order by ${sort} ${direction}, parties.name asc, parties.key asc
    limit ${partyPageSize} offset ${(filter.page - 1) * partyPageSize}
  `;

  let selected: OutstandingReport["selected"] = null;
  if (filter.party) {
    const [party] = await tx<BalanceParty[]>`
      with active as (${scopeSql}), matching as (select * from active ${predicate}),
        parties as (${groupedParties(tx)})
      select ${partyColumns(tx)} from parties where key = ${filter.party}
    `;
    if (party) {
      const bills = await tx<BillRow[]>`
        with active as (${scopeSql}), matching as (select * from active ${predicate})
        select encode(sha256(convert_to(jsonb_build_array(
                 party_key, party_name, bill_reference, to_char(bill_date, 'YYYY-MM-DD')
               )::text, 'UTF8')), 'hex') as key,
               bill_reference as reference, to_char(bill_date,'YYYY-MM-DD') as date,
               to_char(due_date,'YYYY-MM-DD') as "dueDate",
               pending_amount::text as pending, days_past_due as "daysPastDue"
        from matching where party_key = ${filter.party}
        order by due_date nulls last, bill_date, bill_reference, party_name
        limit ${billPageSize} offset ${(filter.billPage - 1) * billPageSize}
      `;
      selected = { party, bills: Array.from(bills), totalBills: party.billCount, billPageSize };
    }
  }
  return {
    side, currency, status, totals, buckets, parties: Array.from(parties),
    totalParties: filtered.partyCount, pageSize: partyPageSize, filtered, selected,
  };
}
