import type { TrackedLoan } from "./api";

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
