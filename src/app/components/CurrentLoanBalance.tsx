import type { TrackedLoan } from "../services/api";
import { outstandingLoans } from "../services/loanBalances";
import { formatAccountMoney } from "../services/accountBalances";

// Snapshot of the actual open debts today, intentionally independent of the
// user's selected cash-flow period and carry-forward setting.
export function CurrentLoanBalance({loans,fallbackPrincipal}: {
  loans: TrackedLoan[] | null; fallbackPrincipal?:number;
}) {
  const summary=loans===null?null:outstandingLoans(loans);
  if(summary?.count===0)return null;
  const principal=summary?.principal??fallbackPrincipal;
  return <div aria-label="Current outstanding loans" className="mt-3 pt-3 border-t border-[var(--divider)] space-y-1.5 text-sm">
    <div className="flex items-baseline justify-between gap-2"><span className="text-xs text-[var(--ink-muted)]">Outstanding principal today</span><strong className="text-[var(--ink)] text-right tabular-nums [overflow-wrap:anywhere]">{principal===undefined?"—":formatAccountMoney(principal)}</strong></div>
    <div className="flex items-baseline justify-between gap-2"><span className="text-xs text-[var(--ink-muted)]">Estimated unpaid interest</span><strong className="text-[var(--ink)] text-right text-xs tabular-nums [overflow-wrap:anywhere]">{summary===null?"Unavailable":summary.unknownInterestCount===summary.count?"Rate not set":formatAccountMoney(summary.knownInterest)+(summary.unknownInterestCount?" + unknown":"")}</strong></div>
    {summary?.estimatedTotal!=null&&<div className="flex items-baseline justify-between gap-2"><span className="text-xs font-medium text-[var(--ink)]">Estimated total due today</span><strong className="text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{formatAccountMoney(summary.estimatedTotal)}</strong></div>}
    <p className="text-[11px] text-[var(--ink-muted)]">Open loans continue across months and years until settled.</p>
  </div>;
}
