import { ChevronDown, HelpCircle, Wallet } from "lucide-react";
import { useState } from "react";
import { isLegacyDigitalAccount } from "../services/paymentMethods";
import type { MonthlyBalance } from "../services/api";

const money=(value:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const monthName=(month:string)=>new Intl.DateTimeFormat("en-IN",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month+"-01T00:00:00Z"));

function Toggle({label,checked,disabled,onChange}:{label:string;checked:boolean;disabled:boolean;onChange:()=>void}){
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={onChange}
    className="relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    style={{background:checked?"var(--gold)":"var(--surface-raised)",border:"1px solid var(--divider)"}}>
    <span className="absolute top-[2px] w-[18px] h-[18px] rounded-full transition-all" style={{left:checked?21:2,background:checked?"#241B0A":"var(--ink-muted)"}}/>
  </button>;
}

export function MonthlyBalancePanel({data,pending,onChange}:{data:MonthlyBalance;pending:boolean;onChange:(enabled:boolean,scope:"month"|"future")=>void}){
  const [expanded,setExpanded]=useState(false);
  const [showHelp,setShowHelp]=useState(false);
  return <section aria-label="Monthly carry-forward" className="rounded-[18px] p-4" style={{background:"var(--surface)",border:"1px solid var(--divider)"}}>
    <div className="flex gap-3 items-start">
      <div className="w-9 h-9 rounded-xl grid place-items-center shrink-0" style={{background:"var(--neutral-chip)"}}><Wallet className="w-4 h-4" style={{color:"var(--ink-muted)"}}/></div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-semibold text-[var(--ink)]">Carry forward balance</h3>
          <button type="button" aria-label="How carry-forward works" aria-expanded={showHelp} onClick={()=>setShowHelp(!showHelp)} className="p-1 text-[var(--ink-muted)]"><HelpCircle className="w-4 h-4"/></button>
        </div>
        <p className="text-xs text-[var(--ink-muted)] mt-1">{data.enabled?"Previous balances included":"This month’s cash flow only"} · {monthName(data.month)}</p>
      </div>
      <Toggle label={"Carry forward into "+monthName(data.month)} checked={data.enabled} disabled={pending} onChange={()=>onChange(!data.enabled,"month")}/>
    </div>
    {showHelp&&<p className="mt-3 rounded-xl p-3 text-xs leading-relaxed text-[var(--ink-muted)]" style={{background:"var(--surface-raised)"}}>Finly calculates the opening amount from each tracked account and transactions dated before the month starts (IST). No new income, transfer or adjustment entry is created. Switching this off changes only this month's dashboard, not your actual account balances. Backdated edits will recalculate the affected months.</p>}
    <div className="mt-4 space-y-2 text-xs tabular-nums">
      <div className="flex justify-between gap-3"><span className="text-[var(--ink-muted)]">Opening balance {data.enabled?"":"(not carried)"}</span><span className="text-[var(--ink)] font-medium">{money(data.opening)}</span></div>
      <div className="flex justify-between gap-3"><span className="text-[var(--ink-muted)]">This month’s unallocated cash flow</span><span className="text-[var(--ink)] font-medium">{money(data.balance)}</span></div>
      <div className="flex justify-between gap-3"><span className="text-[var(--ink-muted)]">Available bank & cash at month-end</span><span className="text-[var(--ink)] font-medium">{money(data.liquidClosing??data.closing)}</span></div>
      <div className="flex justify-between gap-3"><span className="text-[var(--ink-muted)]">Account movement (reconciled)</span><span className="text-[var(--ink)] font-medium">{money(data.movement)}</span></div>
      {data.newOpening!==0&&<div className="flex justify-between gap-3"><span className="text-[var(--ink-muted)]">New account opening amounts</span><span className="text-[var(--ink)] font-medium">{money(data.newOpening)}</span></div>}
      <div className="flex justify-between gap-3 pt-2 border-t border-[var(--divider)]"><span className="text-[var(--ink)] font-semibold">All recorded accounts · closing</span><span className="text-[var(--ink)] font-bold">{money(data.closing)}</span></div>
      {data.unallocatedDifference!==0&&<p role="status" className="rounded-lg p-2 text-xs" style={{background:"var(--surface-raised)",color:"var(--ink-muted)"}}>Total account movement differs from recorded net earnings and legacy allocations by {money(data.unallocatedDifference)}. Review account links and recorded amounts before reconciling.</p>}
    </div>
    <button type="button" className="flex items-center justify-between w-full mt-3 py-2 text-xs text-[var(--ink-muted)] border-t border-[var(--divider)]" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <span>{expanded?"Hide":"View"} account breakdown ({data.accounts.length})</span><ChevronDown className={"w-4 h-4 "+(expanded?"rotate-180":"")}/>
    </button>
    {expanded&&<div className="space-y-2 mt-1">
      <div className="grid grid-cols-[minmax(0,1fr)_repeat(2,minmax(0,1fr))] gap-1 text-[10px] text-[var(--ink-muted)]"><span>Account</span><span className="text-right">Opening</span><span className="text-right">Closing</span></div>
      {data.accounts.map(a=><div key={a.id} className="grid grid-cols-[minmax(0,1fr)_repeat(2,minmax(0,1fr))] gap-1 items-center py-2 border-t border-[var(--divider)] text-[11px] tabular-nums">
        <div className="min-w-0"><p className="font-medium truncate text-[var(--ink)]" title={a.name}>{a.name}</p><p className="text-[var(--ink-muted)] truncate">{a.newOpening!==0?"New opening "+money(a.newOpening):isLegacyDigitalAccount(a.type)?"Legacy digital account":a.type}</p></div>
        <span className="text-right break-words text-[var(--ink-muted)]">{money(a.opening)}</span><span className="text-right break-words font-medium text-[var(--ink)]">{money(a.closing)}</span>
      </div>)}
      {!data.accounts.length&&<p className="text-xs text-[var(--ink-muted)] py-2">No tracked accounts at this month-end.</p>}
      <p className="text-[10px] leading-relaxed text-[var(--ink-muted)]">Calculated from recorded ledger entries, not a live bank statement. Entries after this month are excluded.</p>
    </div>}
    {data.canSetAutomatic&&<div className="flex items-center justify-between gap-3 pt-3 mt-2 border-t border-[var(--divider)]">
      <div className="min-w-0"><p className="text-xs font-semibold text-[var(--ink)]">Automatically carry forward future months</p><p className="text-[11px] text-[var(--ink-muted)] mt-0.5">From {monthName(data.nextMonth)}. Previous months stay unchanged.</p></div>
      <Toggle label="Automatically carry forward future months" checked={data.automatic} disabled={pending} onChange={()=>onChange(!data.automatic,"future")}/>
    </div>}
    {pending&&<p role="status" className="text-xs mt-2 text-[var(--ink-muted)]">Saving preference…</p>}
  </section>;
}
