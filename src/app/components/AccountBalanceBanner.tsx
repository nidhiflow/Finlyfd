import { useState } from "react";
import { Eye, EyeOff, ChevronDown, Star } from "lucide-react";
import { accountBalanceBreakdown, formatAccountMoney, type RecordedAccount } from "../services/accountBalances";

export function AccountBalanceBanner({accounts,visible,onToggle,loading,error}: {
  accounts: RecordedAccount[]; visible: boolean; onToggle: () => void; loading: boolean; error: boolean;
}) {
  const [details,setDetails]=useState(false);
  const sums=accountBalanceBreakdown(accounts);
  const money=(n:number)=>loading||error?"—":visible?formatAccountMoney(n):"₹ ••••";
  const primary=accounts.find(a=>a.isPrimary);
  return <section aria-label="Recorded account balances" className="mx-4 mb-4 rounded-[18px] bg-[var(--surface)] border border-[var(--divider)] text-[var(--ink)] p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-xs font-semibold text-[var(--ink-muted)] uppercase tracking-wide">Net recorded balance</h2>
      <button type="button" onClick={onToggle} aria-label={visible?"Hide balances":"Show balances"} className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--surface-raised)] text-[var(--ink-muted)]">
        {visible?<Eye aria-hidden="true" className="w-4 h-4"/>:<EyeOff aria-hidden="true" className="w-4 h-4"/>}
      </button>
    </div>
    <p className="font-fraunces text-[clamp(24px,7vw,34px)] leading-tight tabular-nums text-[var(--ink)] [overflow-wrap:anywhere]">{money(sums.total)}</p>
    <dl className="mt-3 pt-3 border-t border-[var(--divider)] space-y-2 text-sm">
      {([["Bank & cash",sums.bank],["Investments & other accounts",sums.investment+sums.other],["Loan & credit accounts (net)",sums.debt]] as const).map(([label,value])=><div key={label} className="flex flex-wrap justify-between items-baseline gap-x-2 gap-y-1">
        <dt className="min-w-0 flex-1 text-[var(--ink-muted)]">{label}</dt><dd className="font-semibold tabular-nums text-right text-[var(--ink)] [overflow-wrap:anywhere]">{money(value)}</dd>
      </div>)}
    </dl>
    <button type="button" aria-expanded={details} onClick={()=>setDetails(!details)} className="flex w-full items-center justify-between min-h-10 mt-2 pt-1 border-t border-[var(--divider)] text-xs text-[var(--ink-muted)]">
      How is this calculated?<ChevronDown aria-hidden="true" className={"w-4 h-4 "+(details?"rotate-180":"")}/>
    </button>
    {details&&<div className="space-y-2 text-xs leading-relaxed text-[var(--ink-muted)]">
      <p>All recorded opening balances plus transaction movements across all dates. Transfers between your accounts cancel out in the total. This is not monthly income or a live bank balance.</p>
      <p>Tracked loan principal reduces the total; estimated unpaid interest is shown separately in Loan accounts. Manual debt accounts retain their recorded sign.</p>
      <dl className="space-y-1">
        <div className="flex justify-between gap-2"><dt>Investments</dt><dd className="text-[var(--ink)] tabular-nums">{money(sums.investment)}</dd></div>
        <div className="flex justify-between gap-2"><dt>Other accounts</dt><dd className="text-[var(--ink)] tabular-nums">{money(sums.other)}</dd></div>
      </dl>
    </div>}
    {!loading&&error&&<p role="alert" className="text-xs text-[var(--expense)]">Account balances unavailable. Please try again.</p>}
    {primary&&<div className="mt-2 flex items-center gap-2 rounded-xl bg-[var(--surface-raised)] p-2 text-xs text-[var(--ink-muted)]"><Star aria-hidden="true" className="w-3 h-3 text-[var(--gold)]"/> <span>Primary: <strong className="text-[var(--ink)]">{primary.name}</strong>{primary.trackBalance?" · "+money(primary.balance):""}</span></div>}
  </section>;
}
