import { isCarryForwardAccount } from "./carryForward";

export type RecordedAccount = {
  id: string;
  name: string;
  type: string;
  balance: number;
  trackBalance: boolean;
  loanTracked?: boolean;
  isPrimary?: boolean;
};

export const formatAccountMoney = (n: number) =>
  (n < 0 ? "−" : "") + "₹" + Math.abs(n).toLocaleString("en-IN", {maximumFractionDigits: 2});

// Preserve the previously displayed signed total, rather than guessing the
// sign of legacy debts or treating investments as spendable bank money.
export function accountBalanceBreakdown(accounts: RecordedAccount[]) {
  let bank = 0, investment = 0, other = 0, debt = 0;
  for (const a of accounts) {
    if (!a.trackBalance) continue;
    const amount = Math.round(a.balance * 100);
    const type = a.type.toLowerCase();
    if (a.loanTracked || ["loan", "liability", "credit", "credit_card", "credit card"].includes(type)) debt += amount;
    else if (isCarryForwardAccount(type)) bank += amount;
    else if (type === "investment") investment += amount;
    else other += amount;
  }
  return { bank: bank/100, investment: investment/100, other: other/100, debt: debt/100, total: (bank+investment+other+debt)/100 };
}
