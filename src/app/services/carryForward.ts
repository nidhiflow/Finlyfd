import type { MonthlyBalance } from "./api";

// Match backend liquid account classification; investments and liabilities carry in
// the account ledger, but are not spendable cash added to the monthly dashboard.
export const isCarryForwardAccount = (type: string) =>
  ["savings", "salary", "current", "cash", "bank", "digital", "wallet", "upi"].includes(type.toLowerCase());

export const carryForwardAccounts = (data: MonthlyBalance) =>
  data.accounts.filter(a => isCarryForwardAccount(a.type));

export function carryForwardAmount(data: MonthlyBalance | null | undefined) {
  if (!data) return 0;
  return data.liquidOpening ?? carryForwardAccounts(data).reduce((sum, a) => sum + Math.round(a.opening * 100), 0) / 100;
}

export const carryMonthName = (month: string, offset = 0) => {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return new Intl.DateTimeFormat("en-IN", {month: "short", year: "numeric", timeZone: "UTC"}).format(date);
};
