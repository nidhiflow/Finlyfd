import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { MonthlyBalance } from "../services/api";
import {cashFlowView,dashboardBalance} from "../services/cashFlow";

const money=(value:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(value);
const monthName=(month:string)=>new Intl.DateTimeFormat("en-IN",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month+"-01T00:00:00Z"));

function Toggle({label,checked,disabled,onChange}:{label:string;checked:boolean;disabled:boolean;onChange:()=>void}){
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={onChange}
    className="relative w-12 h-7 rounded-full transition-colors shrink-0 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    style={{background:checked?"var(--gold)":"var(--surface-raised)",border:"1px solid var(--divider)"}}>
    <span className="absolute top-[3px] w-5 h-5 rounded-full transition-all" style={{left:checked?23:3,background:checked?"#241B0A":"var(--ink-muted)"}}/>
  </button>;
}

export function MonthlyBalancePanel({data,pending,onChange}:{data:MonthlyBalance;pending:boolean;onChange:(enabled:boolean,scope:"month"|"future")=>void}){
  const [expanded,setExpanded]=useState(false);
  const liquidOpening=data.liquidOpening??data.accounts.filter(a=>["savings","salary","current","cash","bank","digital","wallet","upi"].includes(a.type.toLowerCase())).reduce((sum,a)=>sum+a.opening,0);
  const cash=cashFlowView(data);
  return <section aria-label="Monthly carry-forward" className="rounded-[18px] p-4 bg-[var(--surface)] border border-[var(--divider)]">
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Carry forward balance</h3>
        <p className="text-xs text-[var(--ink-muted)] mt-1">{data.enabled?"Included in your balance: "+money(liquidOpening):"Include last month's bank & cash balances"}</p>
      </div>
      <Toggle label={"Carry forward into "+monthName(data.month)} checked={data.enabled} disabled={pending} onChange={()=>onChange(!data.enabled,"month")}/>
    </div>
    <button type="button" className="flex items-center justify-between w-full mt-2 pt-2 text-xs text-[var(--ink-muted)] border-t border-[var(--divider)]" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <span>{expanded?"Hide details":"View details"}</span><ChevronDown className={"w-4 h-4 shrink-0 "+(expanded?"rotate-180":"")}/>
    </button>
    {expanded&&<div className="space-y-3 mt-3">
      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">Turning this on adds existing bank and cash opening balances to this month's cash flow. It never creates income or transactions. Recorded account balances remain unchanged when switched off.</p>
      <div className="space-y-2 text-xs tabular-nums">
        <div className="flex justify-between gap-2"><span className="text-[var(--ink-muted)]">Bank & cash opening balance</span><strong className="text-[var(--ink)] text-right">{money(liquidOpening)}</strong></div>
        <div className="flex justify-between gap-2"><span className="text-[var(--ink-muted)]">This month's cash flow</span><strong className="text-[var(--ink)] text-right">{money(cash.balance)}</strong></div>
        <div className="flex justify-between gap-2"><span className="text-[var(--ink-muted)]">Displayed balance</span><strong className="text-[var(--ink)] text-right">{money(dashboardBalance(cash,data.enabled,liquidOpening))}</strong></div>
        <div className="flex justify-between gap-2"><span className="text-[var(--ink-muted)]">Recorded bank & cash at month-end</span><strong className="text-[var(--ink)] text-right">{money(data.liquidClosing??data.closing)}</strong></div>
        <div className="flex justify-between gap-2"><span className="text-[var(--ink-muted)]">All accounts at month-end</span><strong className="text-[var(--ink)] text-right">{money(data.closing)}</strong></div>
        {data.newOpening!==0&&<div className="flex justify-between gap-2"><span className="text-[var(--ink-muted)]">New account openings</span><strong className="text-[var(--ink)] text-right">{money(data.newOpening)}</strong></div>}
        {data.unallocatedDifference!==0&&<p role="status" className="rounded-lg p-2 text-[var(--ink-muted)] bg-[var(--surface-raised)]">Account reconciliation difference: {money(data.unallocatedDifference)}. Review recorded transactions and account balances.</p>}
      </div>
      <div className="grid grid-cols-3 gap-1 text-[10px] text-[var(--ink-muted)]"><span>Account</span><span className="text-right">Opening</span><span className="text-right">Closing</span></div>
      {data.accounts.map(a=><div key={a.id} className="grid grid-cols-3 gap-1 items-center border-t border-[var(--divider)] pt-2 text-[11px] tabular-nums">
        <span className="min-w-0 truncate text-[var(--ink)]" title={a.name}>{a.name}</span><span className="text-right text-[var(--ink-muted)] [overflow-wrap:anywhere]">{money(a.opening)}</span><span className="text-right font-medium text-[var(--ink)] [overflow-wrap:anywhere]">{money(a.closing)}</span>
      </div>)}
      {data.canSetAutomatic&&<div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--divider)]">
        <div className="min-w-0"><p className="text-xs font-semibold text-[var(--ink)]">Carry forward future months automatically</p><p className="text-[11px] text-[var(--ink-muted)]">From {monthName(data.nextMonth)}</p></div>
        <Toggle label="Automatically carry forward future months" checked={data.automatic} disabled={pending} onChange={()=>onChange(!data.automatic,"future")}/>
      </div>}
    </div>}
    {pending&&<p role="status" className="text-xs mt-2 text-[var(--ink-muted)]">Saving…</p>}
  </section>;
}
