import type postgres from "postgres";
import type {
  InvoiceDetail, InvoiceEntity, InvoiceLine, InvoiceReport, InvoiceRequest, InvoiceRow,
  InvoiceSummary, OverviewReport, Period, PeriodFilter, RankingRow, Scope,
} from "../contracts";
import { readCompanyCurrency } from "./outstanding";

type Tx = postgres.TransactionSql;
type Window = { from: string; through: string; priorFrom: string; step: number; period: Period };

const pageSize = 20;
const emptySummary: InvoiceSummary = {
  gross: "0", priorGross: "0", invoices: 0, priorInvoices: 0, parties: 0,
  latestVoucherDate: null, latestReceivedAt: null,
};

export async function readWindow(tx: Tx, period: Period, overview = false): Promise<Window> {
  // Invoice periods use business dates; receipt timestamps are reported separately.
  const [row] = await tx<{ from: string; through: string; priorFrom: string }[]>`
    with clock as (select (transaction_timestamp() at time zone 'Asia/Kolkata')::date as today)
    select to_char(today - (${period}::int - 1), 'YYYY-MM-DD') as "from",
           to_char(today, 'YYYY-MM-DD') as through,
           to_char(today - (2 * ${period}::int - 1), 'YYYY-MM-DD') as "priorFrom"
    from clock
  `;
  return {
    ...row, period,
    // Preserve the paired overview grouping. Individual reports use day / five-day buckets.
    step: overview && period !== 7 ? period / 6 : period === 90 ? 5 : 1,
  };
}

export async function queryInvoiceSummary(
  tx: Tx, scope: Scope, entity: InvoiceEntity, window: Window,
): Promise<InvoiceSummary> {
  const [summary = emptySummary] = await tx<InvoiceSummary[]>`
    with invoices as (
      select gross_amount, voucher_date,
             coalesce('id:' || nullif(source_party_id, ''), 'name:' || nullif(party_name, '')) as party_key
      from tally_bridge.report_invoices
      where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
        and entity = ${entity}
        and voucher_date between ${window.priorFrom}::date and ${window.through}::date
    ), observed as (
      select max(voucher_date) as last_date
      from tally_bridge.report_invoices
      where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
        and entity = ${entity}
    ), received as (
      -- This is the latest observed receipt, never proof that a voucher period was fully imported.
      select max(received_at) as last_received from tally_bridge.invoice
      where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
        and entity = ${entity}
    )
    select coalesce(sum(gross_amount) filter (where voucher_date >= ${window.from}::date), 0)::text as gross,
           coalesce(sum(gross_amount) filter (where voucher_date < ${window.from}::date), 0)::text as "priorGross",
           count(*) filter (where voucher_date >= ${window.from}::date)::int as invoices,
           count(*) filter (where voucher_date < ${window.from}::date)::int as "priorInvoices",
           count(distinct party_key) filter (where voucher_date >= ${window.from}::date)::int as parties,
           (select to_char(last_date, 'YYYY-MM-DD') from observed) as "latestVoucherDate",
           (select to_char(last_received at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') from received)
             as "latestReceivedAt"
    from invoices
  `;
  return summary;
}

export async function queryTrends(
  tx: Tx, scope: Scope, window: Window, entity?: InvoiceEntity,
): Promise<OverviewReport["trends"]> {
  const stream = entity ? tx`entity = ${entity}` : tx`entity in ('sales_invoice', 'purchase_invoice')`;
  const rows = await tx<OverviewReport["trends"]>`
    with available as (
      select entity, voucher_date, gross_amount
      from tally_bridge.report_invoices
      where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
        and ${stream}
        and voucher_date between ${window.from}::date and ${window.through}::date
    ), by_bucket as (
      select ((voucher_date - ${window.from}::date) / ${window.step}::int) * ${window.step}::int as day_index,
             sum(gross_amount) filter (where entity = 'sales_invoice') as sales,
             sum(gross_amount) filter (where entity = 'purchase_invoice') as purchases
      from available group by day_index
    ), spans as (
      select n as day_index, ${window.from}::date + n as begins,
             least(${window.from}::date + n + ${window.step}::int - 1, ${window.through}::date) as ends
      from generate_series(0, ${window.period}::int - 1, ${window.step}::int) as series(n)
    )
    select to_char(begins, 'YYYY-MM-DD') as start, to_char(ends, 'YYYY-MM-DD') as "end",
           to_char(begins, 'FMDD Mon') ||
             case when begins = ends then '' else ' – ' || to_char(ends, 'FMDD Mon') end as label,
           coalesce(sales, 0)::text as sales, coalesce(purchases, 0)::text as purchases
    from spans left join by_bucket using (day_index) order by begins
  `;
  return Array.from(rows);
}

function invoiceColumns(tx: Tx) {
  return tx`h.voucher_guid as id, nullif(h.voucher_number, '') as number,
    to_char(h.voucher_date,'YYYY-MM-DD') as date, nullif(h.voucher_reference, '') as reference,
    nullif(h.party_name, '') as party, nullif(h.voucher_type, '') as type, h.gross_amount::text as gross`;
}

function scopedInvoices(tx: Tx, scope: Scope, entity: InvoiceEntity, from: string, through: string) {
  return tx`where h.tenant_id = ${scope.tenantId}::uuid and h.company_id = ${scope.companyId}::uuid
            and h.entity = ${entity} and h.voucher_date between ${from}::date and ${through}::date`;
}

async function queryRanking(
  tx: Tx, scope: Scope, entity: InvoiceEntity, filter: PeriodFilter, from: string, through: string,
) {
  type Ranked = RankingRow & { total: string };
  const where = scopedInvoices(tx, scope, entity, from, through);
  // Identity prefixed by source ID or exact supplied name. Never reverse-link by name.
  const input = filter.rankBy === "party"
    ? tx`select coalesce('id:' || nullif(h.source_party_id, ''), 'name:' || h.party_name) as identity,
                h.party_name as name, h.gross_amount::numeric as value, h.voucher_guid
          from tally_bridge.report_invoices h ${where}
            and nullif(btrim(h.party_name), '') is not null`
    : tx`select coalesce('id:' || nullif(l.source_item_id, ''), 'name:' || l.item_name) as identity,
                l.item_name as name, abs(l.signed_amount)::numeric as value, l.voucher_guid
          from tally_bridge.report_invoice_items l
          join tally_bridge.report_invoices h
            on (h.tenant_id, h.company_id, h.entity, h.voucher_guid)
             = (l.tenant_id, l.company_id, l.entity, l.voucher_guid)
          ${where}
            and l.direction = ${entity === "sales_invoice" ? "out" : "in"}
            and nullif(btrim(l.item_name), '') is not null`;
  const list = await tx<Ranked[]>`
    with grouped as (
      select identity, min(name) as name, sum(value) as amount, count(distinct voucher_guid)::int as count
      from (${input}) items group by identity
    )
    select encode(sha256(convert_to(jsonb_build_array(
             ${scope.tenantId}::text, ${scope.companyId}::text, grouped.identity
           )::text, 'UTF8')), 'hex') as key,
           name, grouped.amount::text as amount, count, (sum(grouped.amount) over ())::text as total
    from grouped order by grouped.amount desc, grouped.name asc, grouped.identity asc limit 10
  `;
  return {
    ranking: list.map(({ key, name, amount, count }) => ({ key, name, amount, count })),
    rankTotal: list[0]?.total ?? "0",
  };
}

export async function queryInvoiceReport(
  tx: Tx, scope: Scope, entity: InvoiceEntity, filter: PeriodFilter,
): Promise<InvoiceReport> {
  const window = await readWindow(tx, filter.period);
  const currency = await readCompanyCurrency(tx, scope);
  const summary = await queryInvoiceSummary(tx, scope, entity, window);
  const trend = (await queryTrends(tx, scope, window, entity)).map((point) => ({
    start: point.start, end: point.end, label: point.label,
    amount: entity === "sales_invoice" ? point.sales : point.purchases,
  }));
  const bucket = filter.bucket ? trend.find((point) => point.start === filter.bucket) : undefined;
  const filterFrom = bucket?.start ?? window.from;
  const filterThrough = bucket?.end ?? window.through;
  const where = scopedInvoices(tx, scope, entity, filterFrom, filterThrough);
  const totalInvoices = bucket
    ? (await tx<{ count: number }[]>`select count(*)::int as count from tally_bridge.report_invoices h ${where}`)[0].count
    : summary.invoices;
  const invoices = await tx<InvoiceRow[]>`
    select ${invoiceColumns(tx)} from tally_bridge.report_invoices h ${where}
    order by h.voucher_date desc, h.voucher_guid asc
    limit ${pageSize} offset ${(filter.page - 1) * pageSize}
  `;
  const { ranking, rankTotal } = await queryRanking(tx, scope, entity, filter, filterFrom, filterThrough);
  return {
    entity, currency, from: window.from, through: window.through,
    summary, trend, invoices: Array.from(invoices), totalInvoices, pageSize,
    ranking, rankTotal, bucket: bucket?.start ?? null,
  };
}

export async function queryInvoice(
  tx: Tx, scope: Scope, request: InvoiceRequest,
): Promise<InvoiceDetail | null> {
  const [invoice] = await tx<InvoiceRow[]>`
    select ${invoiceColumns(tx)} from tally_bridge.report_invoices h
    where h.tenant_id = ${scope.tenantId}::uuid and h.company_id = ${scope.companyId}::uuid
      and h.entity = ${request.entity} and h.voucher_guid = ${request.id}
  `;
  if (!invoice) return null;
  const lines = await tx<InvoiceLine[]>`
    select line_no as number, nullif(item_name, '') as item, qty::text as quantity,
           nullif(unit, '') as unit, signed_amount::text as amount, nullif(direction, '') as direction
    from tally_bridge.report_invoice_items
    where tenant_id = ${scope.tenantId}::uuid and company_id = ${scope.companyId}::uuid
      and entity = ${request.entity} and voucher_guid = ${request.id}
    order by line_no
  `;
  return { invoice, lines: Array.from(lines), currency: await readCompanyCurrency(tx, scope) };
}
