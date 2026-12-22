const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });
const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });

export function formatMoney(amount: number) {
  return Number.isFinite(amount) ? currency.format(amount) : "—";
}

export function formatQuantity(quantity: number) {
  return Number.isFinite(quantity) ? number.format(quantity) : "—";
}

export function clampFraction(fraction: number) {
  return Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
}

export function formatFraction(fraction: number) {
  return percent.format(clampFraction(fraction));
}

export function internalHref(value?: string) {
  if (!value || Array.from(value).some((character) => character <= " " || character === "\\")) return undefined;
  return (value.startsWith("/") && !value.startsWith("//")) || value.startsWith("#")
    ? value
    : undefined;
}
