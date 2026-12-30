import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loansAPI, type TrackedLoan } from "../services/api";
import { availablePaymentMethods, PAYMENT_METHODS, type PaymentMethod } from "../services/paymentMethods";

type BankAccount={id:string;name:string;type:string;loan_details?:unknown;loanTracked?:boolean;paymentModes?:PaymentMethod[];hasConfiguredModes?:boolean};
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const fmt=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const field="w-full min-h-11 mt-1 px-3 py-2 rounded-xl bg-[var(--bg-deep)] border border-[var(--divider)] text-[var(--ink)]";
const primary="w-full min-h-11 rounded-xl bg-[var(--gold)] text-[#241B0A] font-semibold disabled:opacity-50";
const secondary="min-h-11 rounded-xl border border-[var(--divider)] px-3 text-[var(--ink)]";
const kinds=["Gold","Home","Car","Personal","Education","Business","Other"];

export function LoanPanel({accounts,visible,onChanged,openRequest,initialName,initialBank}:{accounts:BankAccount[];visible:boolean;onChanged:()=>Promise<void>;openRequest?:string;initialName?:string;initialBank?:string}){
  const [loans,setLoans]=useState<TrackedLoan[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [correctId,setCorrectId]=useState("");
  const [creating,setCreating]=useState(false),[repaying,setRepaying]=useState<TrackedLoan|null>(null),[showClosed,setShowClosed]=useState(false),[history,setHistory]=useState("");
  const [name,setName]=useState(""),[bankName,setBankName]=useState(""),[kind,setKind]=useState("Gold"),[reference,setReference]=useState("");
  const [mode,setMode]=useState<"new"|"existing">("new"),[principal,setPrincipal]=useState(""),[opening,setOpening]=useState(""),[annualRate,setAnnualRate]=useState("");
  const [startDate,setStartDate]=useState(today),[dueDate,setDueDate]=useState(""),[fundingId,setFundingId]=useState(""),[requestId,setRequestId]=useState("");
  const [principalPay,setPrincipalPay]=useState(""),[interestPay,setInterestPay]=useState(""),[payDate,setPayDate]=useState(today),[settled,setSettled]=useState(false),[method,setMethod]=useState<PaymentMethod|"">("");
  const funding=accounts.filter(a=>!a.loanTracked&&!a.loan_details&&!["loan","liability","credit","wallet","upi","digital","upi/wallet","upi / wallet","upi / digital"].includes(a.type.toLowerCase()));
  const load=async()=>{setLoading(true);try{setLoans(await loansAPI.getAll());setError("");}catch(e:any){setError(e.message||"Could not load loans");}finally{setLoading(false);}};
  useEffect(()=>{void load();},[]);
  const beginCreate=()=>{setCreating(true);setRepaying(null);setName(initialName||"");setBankName(initialBank||"");setKind("Gold");setReference("");setMode("new");setPrincipal("");setOpening("");setAnnualRate("");setStartDate(today());setDueDate("");setFundingId("");setRequestId(crypto.randomUUID());};
  useEffect(()=>{if(openRequest){if(openRequest.startsWith("create"))beginCreate();document.getElementById("loan-accounts")?.scrollIntoView({behavior:"smooth",block:"start"});}},[openRequest]);
  const beginRepay=(loan:TrackedLoan)=>{setRepaying(loan);setCreating(false);setPrincipalPay("");setInterestPay("");setFundingId("");setPayDate(today());setMethod("");setSettled(false);setRequestId(crypto.randomUUID());};
  const create=async()=>{if(busy)return;setBusy(true);try{await loansAPI.create({request_id:requestId,name,bankName,kind,reference,mode,principal,opening,annualRate:annualRate===""?null:annualRate,startDate,dueDate:dueDate||null,fundingId});setCreating(false);toast.success("Loan account saved");await load();await onChanged();}catch(e:any){toast.error(e.message||"Could not create loan");}finally{setBusy(false);}};
  const repay=async()=>{if(busy||!repaying)return;setBusy(true);try{const updated=await loansAPI.repay(repaying.id,{request_id:requestId,principal:principalPay||"0",interest:interestPay||"0",date:payDate,fundingId,settled,payment_method:method||null});setRepaying(null);toast.success(updated.status==="closed"?"Loan closed":"Repayment saved");await load();await onChanged();}catch(e:any){toast.error(e.message||"Could not record repayment");}finally{setBusy(false);}};
  const selectedFunding=funding.find(a=>a.id===fundingId);
  const methods=selectedFunding?availablePaymentMethods(selectedFunding.type,selectedFunding.hasConfiguredModes?selectedFunding.paymentModes??[]:null):[];
  const money=(n:number)=>visible?fmt(n):"₹ ••••";
  const openLoans=loans.filter(l=>l.status!=="closed"),closedLoans=loans.filter(l=>l.status==="closed");
  return <section id="loan-accounts" className="mx-4 mb-4 rounded-[18px] bg-[var(--surface)] border border-[var(--divider)] p-4 space-y-3 scroll-mt-16">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-[var(--ink)]">Loan accounts</h2><button className={secondary} onClick={beginCreate}>+ Add loan</button></div>
    <p className="text-sm text-[var(--ink-muted)]">Track borrowed funds, principal, interest and maturity separately from your earnings. Your bank balances update automatically.</p>
    {loading&&<p className="text-sm text-[var(--ink-muted)]">Loading loans…</p>}
    {error&&<p role="alert" className="text-sm text-[var(--expense)]">{error} <button className="underline" onClick={load}>Retry</button></p>}
    {!loading&&!error&&!loans.length&&!creating&&<p className="text-sm text-[var(--ink-muted)]">No tracked loans yet. Create a new loan or record the outstanding balance of an existing loan.</p>}
    {creating&&<form className="space-y-3 p-3 rounded-xl bg-[var(--surface-raised)]" onSubmit={e=>{e.preventDefault();void create();}}>
      <h3 className="font-semibold">Set up loan</h3>
      <div className="grid grid-cols-2 gap-2">{(["new","existing"] as const).map(v=><button type="button" key={v} aria-pressed={mode===v} className={secondary+(mode===v?" border-[var(--gold)] text-[var(--gold)]":"")} onClick={()=>setMode(v)}>{v==="new"?"New loan received":"Already borrowed"}</button>)}</div>
      <label className="block text-sm">Lender<input required value={bankName} onChange={e=>setBankName(e.target.value)} className={field} placeholder="SBI, Canara Bank…" maxLength={120}/></label>
      <label className="block text-sm">Loan account name<input required value={name} onChange={e=>setName(e.target.value)} className={field} placeholder="Canara Gold Loan" maxLength={120}/></label>
      <label className="block text-sm">Loan type<select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
      <label className="block text-sm">Loan reference (last 4 only, optional)<input className={field} value={reference} maxLength={4} onChange={e=>setReference(e.target.value.replace(/[^a-zA-Z0-9]/g,""))}/></label>
      <label className="block text-sm">Original amount (₹)<input className={field} required type="number" min="0.01" step="0.01" value={principal} onChange={e=>setPrincipal(e.target.value)}/></label>
      {mode==="existing"&&<label className="block text-sm">Principal currently outstanding (₹)<input className={field} required type="number" min="0" max={principal||undefined} step="0.01" value={opening} onChange={e=>setOpening(e.target.value)}/><span className="text-xs text-[var(--ink-muted)]">No new credit to a bank account. Record the balance from your lender's statement.</span></label>}
      <label className="block text-sm">Annual interest rate (%) — optional<input className={field} type="number" min="0" max="100" step="0.01" placeholder="e.g. 10" value={annualRate} onChange={e=>setAnnualRate(e.target.value)}/></label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="block text-sm">{mode==="new"?"Disbursement date":"Tracking start date"}<input required className={field} type="date" max={today()} value={startDate} onChange={e=>setStartDate(e.target.value)}/></label>
        <label className="block text-sm">Maturity / review date<input className={field} type="date" min={startDate} value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label>
      </div>
      {mode==="new"&&<label className="block text-sm">Receive into<select required className={field} value={fundingId} onChange={e=>setFundingId(e.target.value)}><option value="">Select bank or cash account</option>{funding.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
      <p className="text-xs text-[var(--ink-muted)]">{mode==="new"?"This records one loan inflow and an equal liability, not salary or earned income.":"Interest estimates begin on the tracking start date; previous interest is not inferred."} Interest is an estimate based on simple daily reducing principal, not a bank quote.</p>
      <button type="submit" disabled={busy} className={primary}>{busy?"Saving…":"Save loan"}</button><button className={secondary+" w-full"} type="button" disabled={busy} onClick={()=>setCreating(false)}>Cancel</button>
    </form>}
    {[...openLoans,...(showClosed?closedLoans:[])].map(l=><article key={l.id} className="rounded-xl p-3 border border-[var(--divider)] bg-[var(--bg-deep)] space-y-3">
      <div className="flex justify-between items-start gap-2"><div><h3 className="font-semibold">{l.name}</h3><p className="text-xs text-[var(--ink-muted)]">{l.bankName} · {l.kind}{l.reference?" · ••••"+l.reference:""}</p></div><span className={l.status==="closed"?"text-[var(--mint)] text-xs":"text-[var(--gold)] text-xs"}>{l.status==="settlement_due"?"Confirm settlement":l.status==="due_soon"?"Due soon":l.status==="overdue"?"Overdue":l.status==="closed"?"Closed":"Active"}</span></div>
      <div className="grid grid-cols-2 gap-2 text-sm"><div><p className="text-[var(--ink-muted)] text-xs">Principal outstanding</p><p className="font-semibold">{money(l.outstanding)}</p></div><div><p className="text-[var(--ink-muted)] text-xs">Original principal</p><p>{money(l.principal)}</p></div><div><p className="text-[var(--ink-muted)] text-xs">Principal paid</p><p>{money(l.principalPaid)}</p></div><div><p className="text-[var(--ink-muted)] text-xs">Interest paid in Finly</p><p>{money(l.interestPaid)}</p></div></div>
      <div className="h-2 rounded-full bg-[var(--divider)] overflow-hidden" role="progressbar" aria-label="Principal repaid" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100*l.principalPaid/l.principal)}><div className="h-full bg-[var(--mint)]" style={{width:Math.min(100,100*l.principalPaid/l.principal)+"%"}}/></div>
      {l.status!=="closed"&&<p className="text-xs text-[var(--ink-muted)]">{l.annualRate==null?"No interest estimate (rate not entered).":l.annualRate+"% p.a. · estimated unpaid interest "+(l.estimatedInterest!=null?money(l.estimatedInterest):"—")}{l.dueDate?" · Review "+l.dueDate:""}</p>}
      {l.status==="closed"&&<p className="text-xs text-[var(--ink-muted)]">Closed {l.closedAt} · history preserved</p>}
      <div className="flex gap-2">{l.status!=="closed"&&<button className={primary+" flex-1"} onClick={()=>beginRepay(l)}>{l.outstanding===0?"Settle interest / close":"Record repayment"}</button>}<button className={secondary} onClick={()=>setHistory(history===l.id?"":l.id)}>{history===l.id?"Hide":"History"}</button></div>
      {history===l.id&&<div className="space-y-2">{l.history.length?l.history.map(e=><div key={e.id} className="flex justify-between gap-2 text-xs"><span>{new Date(e.date).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})} · {e.event==="disbursement"?"Loan received":e.event==="principal"?"Principal repaid":"Interest paid"}</span><span>{money(e.amount)}</span></div>):<p className="text-xs text-[var(--ink-muted)]">No transactions recorded here yet.</p>}</div>}
      {history===l.id&&l.lastRepayment&&<div className="space-y-2"><button type="button" disabled={busy} className={secondary+" w-full text-[var(--expense)]"} onClick={()=>setCorrectId(correctId===l.id?"":l.id)}>{correctId===l.id?"Cancel correction":"Correct latest mistaken repayment"}</button>{correctId===l.id&&<><p className="text-sm text-[var(--ink-muted)]">Remove the recorded payment from {l.lastRepayment.date}: {money(l.lastRepayment.principal)} principal + {money(l.lastRepayment.interest)} interest. This restores the tracked bank balance and reopens the loan if necessary. Only use this if the entry was wrong, not if you actually paid the lender.</p><button className={primary} disabled={busy} onClick={async()=>{setBusy(true);try{await loansAPI.correctLast(l.id,l.lastRepayment!.request);setCorrectId("");toast.success("Mistaken repayment corrected");await load();await onChanged();}catch(e:any){toast.error(e.message);}finally{setBusy(false);}}}>Confirm correction</button></>}</div>}
      {repaying?.id===l.id&&<form className="space-y-3 p-3 rounded-xl bg-[var(--surface)]" onSubmit={e=>{e.preventDefault();void repay();}}>
        <h4 className="font-semibold">Record repayment</h4>
        <label className="block text-sm">Principal paid (₹)<input className={field} type="number" step="0.01" min="0" max={l.outstanding} value={principalPay} onChange={e=>{setPrincipalPay(e.target.value);setSettled(false);}}/></label>
        <label className="block text-sm">Interest paid (₹)<input className={field} type="number" step="0.01" min="0" value={interestPay} onChange={e=>{setInterestPay(e.target.value);setSettled(false);}}/></label>
        <p className="text-sm text-[var(--ink-muted)]">Total payment: {money(Number(principalPay||0)+Number(interestPay||0))}. Use the principal/interest split from your bank statement.</p>
        {(Number(principalPay||0)+Number(interestPay||0)>0)&&<><label className="block text-sm">Pay from<select required className={field} value={fundingId} onChange={e=>{setFundingId(e.target.value);setMethod("");}}><option value="">Select account</option>{funding.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <fieldset><legend className="text-xs text-[var(--ink-muted)]">Payment method (optional)</legend><div className="grid grid-cols-2 gap-2">{(["",...methods] as (PaymentMethod|"")[]).map(m=><label key={m||"none"} className="relative"><input className="peer sr-only" type="radio" name="loan-payment-method" checked={method===m} onChange={()=>setMethod(m)}/><span className={secondary+" flex items-center justify-center peer-checked:border-[var(--gold)] peer-checked:text-[var(--gold)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--gold)]"}>{m?PAYMENT_METHODS.find(p=>p.id===m)?.label:"Not specified"}</span></label>)}</div></fieldset></>}
        <label className="block text-sm">Payment / settlement date<input className={field} required type="date" value={payDate} min={l.startDate} max={today()} onChange={e=>setPayDate(e.target.value)}/></label>
        {Math.round((l.outstanding-Number(principalPay||0))*100)===0&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={settled} onChange={e=>setSettled(e.target.checked)}/>My lender confirms all principal, interest and fees are settled. Close this loan.</label>}
        <button type="submit" disabled={busy} className={primary}>{busy?"Saving…":settled?"Save and close loan":"Save repayment"}</button>
        <button type="button" disabled={busy} className={secondary+" w-full"} onClick={()=>setRepaying(null)}>Cancel</button>
      </form>}
    </article>)}
    {closedLoans.length>0&&<button className={secondary+" w-full"} onClick={()=>setShowClosed(!showClosed)}>{showClosed?"Hide closed loans":`Show closed loans (${closedLoans.length})`}</button>}
    {accounts.some(a=>a.type==="loan"&&!a.loanTracked)&&<p className="text-xs text-[var(--ink-muted)]">Existing manual loan accounts are unchanged. Do not add a second copy of the same debt without reconciling its balance.</p>}
  </section>;
}
