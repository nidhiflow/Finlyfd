import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { MonthlyBalance } from "../services/api";
import { carryForwardAccounts, carryForwardAmount, carryMonthName } from "../services/carryForward";

const money = (value: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(value);

function Toggle({label,checked,disabled,onChange}:{label:string;checked:boolean;disabled:boolean;onChange:()=>void}){
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={onChange}
    className="flex items-center min-h-11 shrink-0 px-1 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 rounded-full">
    <span aria-hidden="true" className="relative block w-12 h-7 rounded-full transition-colors"
      style={{background:checked?"var(--gold)":"var(--surface-raised)",border:"1px solid var(--divider)"}}>
      <span className="absolute top-[3px] w-5 h-5 rounded-full transition-all" style={{left:checked?23:3,background:checked?"#241B0A":"var(--ink-muted)"}}/>
    </span>
  </button>;
}

export function MonthlyBalancePanel({data,pending,onChange}:{data:MonthlyBalance;pending:boolean;onChange:(enabled:boolean,scope:"month"|"future")=>void}){
  const [expanded,setExpanded]=useState(false);
  const amount=carryForwardAmount(data);
  const previous=carryMonthName(data.month,-1);
  return <section aria-label="Monthly carry-forward" className="rounded-[18px] p-4 bg-[var(--surface)] border border-[var(--divider)] text-[var(--ink)]">
    <div className="flex items-center justify-between gap-3">
      <h3 className="min-w-0 text-sm font-semibold text-[var(--ink)]">Carry forward bank &amp; cash</h3>
      <Toggle label={"Carry forward into "+carryMonthName(data.month)} checked={data.enabled} disabled={pending} onChange={()=>onChange(!data.enabled,"month")}/>
    </div>
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <p className="text-xs text-[var(--ink-muted)]">Bank &amp; cash from {previous}</p>
      <p className="text-base font-semibold text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{money(amount)}</p>
    </div>
    <p role="status" className="text-xs text-[var(--ink-muted)] mt-1">{pending?"Saving…":data.enabled?"Included in this month's balance.":"Not included in this month's balance."}</p>
    <button type="button" className="flex items-center justify-between gap-2 w-full mt-2 min-h-10 pt-2 text-xs text-[var(--ink-muted)] border-t border-[var(--divider)]" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <span>{expanded?"Hide details":data.canSetAutomatic?"Account details & automatic carry forward":"Account details"}</span><ChevronDown className={"w-4 h-4 shrink-0 transition-transform "+(expanded?"rotate-180":"")}/>
    </button>
    {expanded&&<div className="finly-reveal space-y-3 mt-2">
      <p className="text-xs text-[var(--ink-muted)]">Only recorded bank and cash balances at the start of this month are included. No new income or transactions are created; your account balances and history never change when you toggle this. Outstanding loans and unpaid interest always continue until settled.</p>
      <p className="text-xs text-[var(--ink-muted)]">Carry-forward on shows recorded bank and cash at month-end. Off shows the period cash flow only. Card settlements and other account movements can make these amounts differ.</p>
      <p className="flex justify-between gap-2 text-xs"><span className="text-[var(--ink-muted)]">Bank &amp; cash at month-end</span><strong className="tabular-nums">{money(data.liquidClosing)}</strong></p>
      {data.cashReconciliation!=null&&Math.abs(data.cashReconciliation)>0.01&&<p className="text-xs text-[var(--ink-muted)]">Other account movements / reconciliation: {money(data.cashReconciliation)}</p>}<dl className="space-y-2">
        {carryForwardAccounts(data).map(a=><div key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs border-t border-[var(--divider)] pt-2">
          <dt className="min-w-0 flex-1 text-[var(--ink-muted)] [overflow-wrap:anywhere]">{a.name}</dt>
          <dd className="font-medium text-[var(--ink)] tabular-nums text-right [overflow-wrap:anywhere]">{money(a.opening)}</dd>
        </div>)}
      </dl>
      {data.canSetAutomatic&&<div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--divider)]">
        <div className="min-w-0"><p className="text-xs font-semibold text-[var(--ink)]">Automatically carry forward</p><p className="text-xs text-[var(--ink-muted)]">From {carryMonthName(data.nextMonth)}</p></div>
        <Toggle label="Automatically carry forward future months" checked={data.automatic} disabled={pending} onChange={()=>onChange(!data.automatic,"future")}/>
      </div>}
    </div>}
  </section>;
}
