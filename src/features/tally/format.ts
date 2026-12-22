import { businessDate, outstandingAmount } from "./outstanding/format.ts";

export const money = (value: string | null, currency: string) =>
  value == null ? "—" : outstandingAmount(value.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1"), currency);
export const shortDate = (value: string) => businessDate(value).replace(/ \d{4}$/, "");
