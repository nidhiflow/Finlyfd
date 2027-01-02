import type { TrackedLoan } from "../services/api";

// Date-only loan terms are calendar dates, not timestamps in the user's timezone.
export const loanDate = (value: string | null | undefined) => {
  if (!value) return "Not set";
  const date = new Date(value.slice(0, 10) + "T00:00:00Z");
  return Number.isNaN(date.getTime()) ? "Not set" : new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(date);
};

const statusLabels: Record<TrackedLoan["status"], string> = {
  active: "Active",
  due_soon: "Due soon",
  overdue: "Overdue",
  settlement_due: "Confirm settlement",
  closed: "Closed",
};

export function LoanSummary({ loan: l, visible, money }: {
  loan: TrackedLoan;
  visible: boolean;
  money: (amount: number) => string;
}) {
  const repaid = l.principal > 0 ? Math.max(0, Math.min(100, Math.round(100 * l.principalPaid / l.principal))) : 0;
  const statusColor = l.status === "closed" ? "var(--income)" : l.status === "overdue" ? "var(--expense)" : "var(--gold)";
  return <div className="space-y-3 text-[var(--ink)]">
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
      <h3 className="flex-1 min-w-0 text-base leading-snug font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">{l.name}</h3>
      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[var(--surface-raised)] text-xs font-medium text-[var(--ink)]">
        <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: statusColor }}/>{statusLabels[l.status]}
      </span>
    </div>
    <p className="text-xs text-[var(--ink-muted)] [overflow-wrap:anywhere]">{[l.bankName, l.kind].filter(Boolean).join(" · ")}</p>
    {l.reference && <dl className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-xs">
      <dt className="text-[var(--ink-muted)]">Loan account</dt>
      <dd className="font-medium text-[var(--ink)] tabular-nums">••••{l.reference.slice(-4)}</dd>
    </dl>}

    <div className="rounded-xl bg-[var(--surface)] p-3">
      <p className="text-xs text-[var(--ink-muted)]">Principal outstanding</p>
      <p className="mt-1 text-xl font-semibold leading-tight text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{money(l.outstanding)}</p>
      {visible && <div className="mt-3">
        <div className="flex items-center justify-between gap-2 mb-1 text-xs text-[var(--ink-muted)]">
          <span>Principal repaid</span><span className="font-medium text-[var(--ink)]">{repaid}%</span>
        </div>
        <div className="h-2 rounded-full bg-[var(--surface-raised)] overflow-hidden" role="progressbar" aria-label="Principal repaid" aria-valuemin={0} aria-valuemax={100} aria-valuenow={repaid}>
          <div className="h-full bg-[var(--mint)]" style={{ width: repaid + "%" }}/>
        </div>
      </div>}
    </div>

    <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
      {([[ "Loan amount", l.principal ], [ "Principal paid", l.principalPaid ], [ "Interest paid", l.interestPaid ],["Fees paid",l.feesPaid??0]] as const).map(([label, amount]) =>
        <div key={label} className="min-w-0">
          <dt className="text-xs leading-snug text-[var(--ink-muted)]">{label}</dt>
          <dd className="mt-1 text-sm font-semibold text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{money(amount)}</dd>
        </div>
      )}
      <div className="min-w-0">
        <dt className="text-xs leading-snug text-[var(--ink-muted)]">Interest rate</dt>
        <dd className="mt-1 text-sm font-medium text-[var(--ink)] [overflow-wrap:anywhere]">{l.annualRate == null ? "Not set" : (l.currentRate??l.annualRate) + "% p.a."}</dd>
      </div>
      <div className="min-w-0">
        <dt className="text-xs leading-snug text-[var(--ink-muted)]">Received</dt>
        <dd className="mt-1 text-sm text-[var(--ink)]">{loanDate(l.receivedDate || l.startDate)}</dd>
      </div>
      <div className="min-w-0">
        <dt className="text-xs leading-snug text-[var(--ink-muted)]">{l.status === "closed" ? "Closed on" : "Maturity"}</dt>
        <dd className="mt-1 text-sm text-[var(--ink)]">{loanDate(l.status === "closed" ? l.closedAt : l.dueDate)}</dd>
      </div>
    </dl>
    {l.status!=="closed"&&l.estimatedInterest==null&&<p className="text-xs text-[var(--ink-muted)]">Unpaid interest unknown — enter the lender rate or statement.</p>}
    {l.status !== "closed" && l.annualRate != null && l.estimatedInterest != null && <dl className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs pt-2 border-t border-[var(--divider)]">
      <dt className="text-[var(--ink-muted)]">Estimated unpaid interest</dt>
      <dd className="font-medium text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{money(l.estimatedInterest)}</dd>
    </dl>}
    {l.status!== "closed"&&l.estimatedInterest!=null&&<div className="flex flex-wrap justify-between gap-2 text-xs">
      <span className="text-[var(--ink-muted)]">Estimated total due today</span><strong className="text-[var(--ink)] tabular-nums">{money(Math.round((l.outstanding+l.estimatedInterest)*100)/100)}</strong>
    </div>}
  </div>;
}
