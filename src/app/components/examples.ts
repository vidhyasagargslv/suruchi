const money = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
});

export const formatMoney = (amount: number) => money.format(amount);

export const balanceRows = [
  { id: "customer-a", name: "Example Retailer", city: "Hyderabad", bills: 2, outstanding: 36000, overdue: 12000 },
  { id: "customer-b", name: "Sample Foods", city: "Secunderabad", bills: 1, outstanding: 27500, overdue: 0 },
];

export const invoice = {
  id: "DEMO-001",
  issuedOn: "12 Nov",
  dueOn: "30 Nov",
  item: "Example Ghee Pack",
  quantity: 24,
  unit: "packs",
  rate: 1000,
  amount: 24000,
  paid: 12000,
  balance: 12000,
  status: "overdue" as const,
  statusLabel: "Overdue",
  party: "Example Retailer",
};

export const ranking = [
  { id: "ghee", label: "Ghee", value: formatMoney(36000), fraction: 0.6, valueDescription: "60%" },
  { id: "butter", label: "Butter", value: formatMoney(24000), fraction: 0.4, valueDescription: "40%" },
];

export const periods = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export const series = [
  { id: "sales", label: "Sales", tone: "accent" as const },
  { id: "purchases", label: "Purchases", tone: "positive" as const },
];

export const points = [
  { id: "sep", label: "Sep", values: { sales: 36000, purchases: 24000 } },
  { id: "oct", label: "Oct", values: { sales: 48000, purchases: 31000 } },
  { id: "nov", label: "Nov", values: { sales: 39000, purchases: 27000 } },
];

export const materialShares = [
  { id: "ghee", label: "Ghee", value: 36000 },
  { id: "butter", label: "Butter", value: 24000 },
  { id: "milk", label: "Milk", value: 18000 },
];
