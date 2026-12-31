import { ChevronDown } from "lucide-react";
import type { TrackedLoan } from "../services/api";
import { dashboardLoanRows, outstandingLoans, type LoanPeriodEntry } from "../services/loanBalances";
import { formatAccountMoney as money } from "../services/accountBalances";
import { loanDate } from "./LoanSummary";

const statusLabels: Record<TrackedLoan["status"], string> = {
  active: "Active", due_soon: "Due soon", overdue: "Overdue",
  settlement_due: "Confirm settlement", closed: "Closed",
};

function Amount({ label, value, color }: { label: string; value: number; color?: string }) {
  return <div className="min-w-0">
    <dt className="text-[11px] leading-snug text-[var(--ink-muted)]">{label}</dt>
    <dd className="mt-1 text-xs sm:text-sm font-semibold tabular-nums [overflow-wrap:anywhere]" style={{color:color??"var(--ink)"}}>{money(value)}</dd>
  </div>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0">
    <dt className="text-[11px] leading-snug text-[var(--ink-muted)]">{label}</dt>
    <dd className="mt-1 text-xs font-medium text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{value}</dd>
  </div>;
}

// Today's principal and lifetime repayments are server projections, not the
// selected month's cash flow. Period activity is shown separately per loan.
export function CurrentLoanBalance({loans,fallbackPrincipal,entries=[]}: {
  loans: TrackedLoan[] | null; fallbackPrincipal?:number; entries?:LoanPeriodEntry[];
}) {
  const totals=loans===null?null:outstandingLoans(loans);
  const rows=loans===null?[]:dashboardLoanRows(loans,entries);
  if(totals?.count===0&&rows.length===0)return null;
  const principal=totals?.principal??fallbackPrincipal;
  return <div aria-label="Current outstanding loans" className="mt-3 space-y-2.5 text-sm">
    <div className="flex items-baseline justify-between gap-2 pb-1">
      <span className="text-xs text-[var(--ink-muted)]">Outstanding principal today</span>
      <strong className="text-[var(--ink)] text-right tabular-nums [overflow-wrap:anywhere]">{principal===undefined?"—":money(principal)}</strong>
    </div>
    {loans===null&&<p className="text-xs text-[var(--ink-muted)]">Individual loan details unavailable. Open View loans to retry.</p>}
    {rows.map(({loan:l,activity})=><details key={l.id} className="finly-loan group rounded-xl border border-[var(--divider)] bg-[var(--surface-raised)] text-[var(--ink)]">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer p-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm leading-snug font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">{l.name}</p>
            <p className="text-[11px] leading-snug text-[var(--ink-muted)] mt-0.5 [overflow-wrap:anywhere]">{[l.bankName||"Bank not set",l.kind,l.reference?"Loan a/c ••••"+l.reference.slice(-4):"Loan a/c not set"].filter(Boolean).join(" · ")}</p>
          </div>
          <ChevronDown className="w-4 h-4 mt-0.5 shrink-0 text-[var(--ink-muted)] transition-transform group-open:rotate-180" aria-hidden="true"/>
        </div>
        <dl className="grid grid-cols-3 gap-2 mt-3">
          <Amount label="Loan amount" value={l.principal}/>
          <Amount label="Principal paid" value={l.principalPaid} color="var(--income)"/>
          <Amount label="Remaining principal" value={l.outstanding}/>
        </dl>
      </summary>
      <div className="finly-loan-details px-3 pb-3 pt-2.5 border-t border-[var(--divider)] space-y-3">
        <p className="text-xs font-medium" style={{color:l.status==="closed"?"var(--income)":l.status==="overdue"?"var(--expense)":"var(--gold)"}}>{statusLabels[l.status]}</p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <Amount label="Received this period" value={activity.proceeds} color="var(--income)"/>
          <Amount label="Repaid this period" value={activity.repaid} color="var(--expense)"/>
          <Detail label="Received date" value={loanDate(l.receivedDate||l.startDate)}/>
          <Detail label={l.status==="closed"?"Closed on":"Maturity date"} value={loanDate(l.status==="closed"?l.closedAt:l.dueDate)}/>
          <Detail label="Interest rate" value={l.annualRate==null?"Not set":l.annualRate+"% p.a."}/>
          <Amount label="Interest paid (all time)" value={l.interestPaid}/>
          {l.status!=="closed"&&<Detail label="Estimated unpaid interest" value={l.estimatedInterest==null?"Unknown (rate not set)":money(l.estimatedInterest)}/>}
          {l.status!=="closed"&&l.estimatedInterest!=null&&<Amount label="Estimated total due" value={Math.round((l.outstanding+l.estimatedInterest)*100)/100}/>}
        </dl>
      </div>
    </details>)}
    <p className="text-[11px] text-[var(--ink-muted)]">Open loans continue across months and years until settled.</p>
  </div>;
}
