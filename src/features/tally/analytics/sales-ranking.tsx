import { Dropdown } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { money } from "../format";
import type { InvoiceViewProps } from "./invoice-view-props";
import type { RankingRow } from "../contracts";
import type { useInvoiceRanking } from "./use-invoice-ranking";

type Props = Pick<InvoiceViewProps, "report" | "filters" | "onFiltersChange"> & {
  ranking: ReturnType<typeof useInvoiceRanking>;
  units: boolean;
  setUnits: (units: boolean) => void;
  choose: (row: RankingRow, trigger: HTMLButtonElement) => void;
};

export function SalesRanking({ report, filters, onFiltersChange: change, ranking, units, setUnits, choose }: Props) {
  const items = filters.rankBy === "item";
  const { qty, volume, ranks } = ranking;
  return (
    <div>
      <div className="line">
        <h2>Top {items ? "products" : "customers"}</h2>
        <div className="tools">
          {items && report.ranking.length > 0 && (
            <Dropdown
              label="Rank by"
              options={[
                { value: "value", label: "Value" },
                { value: "units", label: "Units" },
              ]}
              value={units ? "units" : "value"}
              onChange={(value) => setUnits(value === "units")}
            />
          )}
          <Dropdown
            label="Group by"
            options={
              [
                { value: "item", label: "Products" },
                { value: "party", label: "Customers" },
              ] as const
            }
            value={filters.rankBy}
            onChange={(rankBy) => {
              setUnits(false);
              change({ rankBy });
            }}
          />
        </div>
      </div>
      {ranks.map((row) => {
        const value = qty?.get(row.key);
        const fraction = units
          ? volume(row) / (volume(ranks[0]) || 1)
          : Number(row.amount) / (Number(ranks[0].amount) || 1);
        return (
          <button
            className="line wide item plain"
            key={row.key}
            aria-haspopup="dialog"
            onClick={(e) => choose(row, e.currentTarget)}
          >
            <span className="grow">
              <b>{row.name}</b>
              <small>
                {units
                  ? value
                    ? value.quantity.toLocaleString("en-IN") + " " + value.unit
                    : "Mixed or missing units"
                  : row.count + " invoices"}
              </small>
              <span className="bar" style={{ display: "block" }}>
                <i style={{ width: 100 * fraction + "%" }} />
              </span>
            </span>
            <span className="right">
              <b className="money">{money(row.amount, report.currency)}</b>
              <small>
                {((Number(row.amount) * 100) / (Number(report.rankTotal) || 1)).toFixed(1)}% of value
              </small>
            </span>
            <Icon name="next" />
          </button>
        );
      })}
      {!ranks.length && (
        <EmptyState icon="chart" title={items ? "No product breakdown" : "No customer breakdown"}>
          {items ? "These invoices have no product lines to rank." : "These invoices have no customer names to rank."}
        </EmptyState>
      )}
    </div>
  );
}
