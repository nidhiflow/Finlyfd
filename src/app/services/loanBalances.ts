import type { TrackedLoan } from "./api";
import { loanCashFlowFromEntries } from "./cashFlow.ts";

export type LoanPeriodEntry = { loan_account_id?: string | null; loan_event?: string | null; amount: number | string; type: string };

// Reuse the same event semantics as the dashboard. Only transactions explicitly
// linked to this loan are eligible; ordinary expenses are not inferred as payments.
export function dashboardLoanRows(loans: TrackedLoan[], entries: LoanPeriodEntry[]) {
  const byLoan = new Map<string, LoanPeriodEntry[]>();
  for (const entry of entries) {
    if (!entry.loan_account_id || !Number.isFinite(Number(entry.amount))) continue;
    const group = byLoan.get(entry.loan_account_id) ?? [];
    group.push(entry);
    byLoan.set(entry.loan_account_id, group);
  }
  return loans.map(loan => {
    const flow = loanCashFlowFromEntries((byLoan.get(loan.id) ?? []).map(t => ({
      type: t.type, amount: Number(t.amount), original: t,
    })));
    const activity = { proceeds: flow.proceeds, repaid: Math.round((flow.principal + flow.interest + (flow.fees??0)) * 100) / 100 };
    return { loan, activity };
  }).filter(({loan,activity}) => loan.status !== "closed" || activity.proceeds > 0 || activity.repaid > 0);
}

export function outstandingLoans(loans: Pick<TrackedLoan,"status"|"outstanding"|"estimatedInterest">[]) {
  const open = loans.filter(loan => loan.status !== "closed");
  const principal = open.reduce((sum,loan) => sum + Math.round(loan.outstanding*100),0);
  const known = open.filter(loan => loan.estimatedInterest != null);
  const interest=known.reduce((sum,loan)=>sum+Math.round(loan.estimatedInterest!*100),0);
  return {
    count:open.length,
    principal:principal/100,
    knownInterest:interest/100,
    unknownInterestCount:open.length-known.length,
    estimatedTotal:known.length===open.length?(principal+interest)/100:null,
  };
}

const amountPattern = /^\d+(?:\.\d{1,2})?$/;
export function repaymentAmount(value:string) {
  if (value === "") return 0;
  if (!amountPattern.test(value)) return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0&&n<=1e10?n:null;
}
export function validateLoanRepayment(principalValue:string,interestValue:string,outstanding:number,settled:boolean) {
  const principal=repaymentAmount(principalValue),interest=repaymentAmount(interestValue);
  if (principal===null||interest===null) return "Enter a valid amount with up to two decimal places.";
  if (Math.round(principal*100)>Math.round(outstanding*100)) return "Principal payment cannot exceed the outstanding principal.";
  if (settled&&Math.round(principal*100)!==Math.round(outstanding*100)) return "Clear all outstanding principal before closing the loan.";
  if (principal===0&&interest===0&&!settled) return "Enter a principal or interest payment.";
  return null;
}
