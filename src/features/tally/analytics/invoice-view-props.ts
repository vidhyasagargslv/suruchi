import type { InvoiceReport, PeriodFilter } from "../contracts";

export type InvoiceViewProps = {
  report: InvoiceReport;
  filters: PeriodFilter;
  onFiltersChange: (next: Partial<PeriodFilter>) => void;
  pending: boolean;
};
