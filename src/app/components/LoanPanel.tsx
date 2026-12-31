import { DateField } from "./CalendarPicker";
import { isAllowedDate, parseDateKey } from "../services/calendarDates";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LoanSummary } from "./LoanSummary";
import { repaymentAmount, validateLoanRepayment } from "../services/loanBalances";
import { loansAPI, type TrackedLoan } from "../services/api";
import { availablePaymentMethods, PAYMENT_METHODS, type PaymentMethod } from "../services/paymentMethods";

type BankAccount={id:string;name:string;type:string;loan_details?:unknown;loanTracked?:boolean;paymentModes?:PaymentMethod[];hasConfiguredModes?:boolean};
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const fmt=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const field="w-full min-h-11 mt-1 px-3 py-2 rounded-xl bg-[var(--bg-deep)] border border-[var(--divider)] text-[var(--ink)]";
const primary="w-full min-h-11 rounded-xl bg-[var(--gold)] text-[#241B0A] font-semibold disabled:opacity-50";
const secondary="min-h-11 rounded-xl border border-[var(--divider)] px-3 text-[var(--ink)]";

export function LoanPanel({accounts,visible,onChanged,openRequest,refreshToken,onAddLoan}:{accounts:BankAccount[];visible:boolean;onChanged:()=>Promise<void>;openRequest?:string;refreshToken:number;onAddLoan:()=>void}){
  const [loans,setLoans]=useState<TrackedLoan[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [correctId,setCorrectId]=useState("");
  const [repaying,setRepaying]=useState<TrackedLoan|null>(null),[showClosed,setShowClosed]=useState(false),[history,setHistory]=useState("");
  const [fundingId,setFundingId]=useState(""),[requestId,setRequestId]=useState("");
  const [principalPay,setPrincipalPay]=useState(""),[interestPay,setInterestPay]=useState(""),[payDate,setPayDate]=useState(today),[settled,setSettled]=useState(false),[method,setMethod]=useState<PaymentMethod|"">("");
  const funding=accounts.filter(a=>!a.loanTracked&&!a.loan_details&&!["loan","liability","credit","wallet","upi","digital","upi/wallet","upi / wallet","upi / digital"].includes(a.type.toLowerCase()));
  const load=async()=>{setLoading(true);try{setLoans(await loansAPI.getAll());setError("");}catch(e:any){setError(e.message||"Could not load loans");}finally{setLoading(false);}};
  useEffect(()=>{void load();},[refreshToken]);
  useEffect(()=>{if(openRequest)document.getElementById("loan-accounts")?.scrollIntoView({behavior:"smooth",block:"start"});},[openRequest]);
  const beginRepay=(loan:TrackedLoan)=>{setRepaying(loan);setPrincipalPay("");setInterestPay("");setFundingId("");setPayDate(today());setMethod("");setSettled(false);setRequestId(crypto.randomUUID());};
  const repay=async()=>{if(busy||!repaying)return;const paymentDay=parseDateKey(payDate);if(!paymentDay||!isAllowedDate(paymentDay,repaying.startDate,today())){toast.error("Choose a payment date between the tracking start date and today");return;}const invalid=validateLoanRepayment(principalPay,interestPay,repaying.outstanding,settled);if(invalid){toast.error(invalid);return;}setBusy(true);try{const updated=await loansAPI.repay(repaying.id,{request_id:requestId,principal:principalPay||"0",interest:interestPay||"0",date:payDate,fundingId,settled,payment_method:method||null});setRepaying(null);toast.success(updated.status==="closed"?"Loan closed":"Repayment saved");await load();await onChanged();}catch(e:any){toast.error(e.message||"Could not record repayment");}finally{setBusy(false);}};
  const principalAmount=repaymentAmount(principalPay),interestAmount=repaymentAmount(interestPay);
  const totalPayment=principalAmount===null||interestAmount===null?null:(Math.round(principalAmount*100)+Math.round(interestAmount*100))/100;
  const selectedFunding=funding.find(a=>a.id===fundingId);
  const methods=selectedFunding?availablePaymentMethods(selectedFunding.type,selectedFunding.hasConfiguredModes?selectedFunding.paymentModes??[]:null):[];
  const money=(n:number)=>visible?fmt(n):"₹ ••••";
  const openLoans=loans.filter(l=>l.status!=="closed"),closedLoans=loans.filter(l=>l.status==="closed");
  return <section id="loan-accounts" className="mx-4 mb-4 rounded-[18px] bg-[var(--surface)] border border-[var(--divider)] p-4 space-y-3 scroll-mt-16 text-[var(--ink)]">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-[var(--ink)]">Loan accounts</h2><button className={secondary} onClick={onAddLoan}>+ Add loan</button></div>
    <p className="text-sm text-[var(--ink-muted)]">Open loans and unpaid interest stay active until settled, regardless of month carry forward.</p>
    {loading&&<p className="text-sm text-[var(--ink-muted)]">Loading loans…</p>}
    {error&&<p role="alert" className="text-sm text-[var(--expense)]">{error} <button className="underline" onClick={load}>Retry</button></p>}
    {!loading&&!error&&!loans.length&&<p className="text-sm text-[var(--ink-muted)]">No tracked loans yet. Create a new loan or record the outstanding balance of an existing loan.</p>}
    {[...openLoans,...(showClosed?closedLoans:[])].map(l=><article key={l.id} className="rounded-xl p-3 border border-[var(--divider)] bg-[var(--bg-deep)] text-[var(--ink)] space-y-3">
      <LoanSummary loan={l} visible={visible} money={money}/>
      <div className="flex flex-wrap gap-2">{l.status!=="closed"&&<button className={primary+" flex-1 min-w-[min(100%,9rem)] px-2 text-sm"} onClick={()=>beginRepay(l)}>{l.outstanding===0?"Settle interest / close":"Record repayment"}</button>}<button className={secondary+" shrink-0 text-sm"} aria-expanded={history===l.id} onClick={()=>setHistory(history===l.id?"":l.id)}>{history===l.id?"Hide history":"History"}</button></div>
      {history===l.id&&<div className="space-y-2 border-t border-[var(--divider)] pt-3">{l.history.length?l.history.map(e=><div key={e.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs"><div className="min-w-0"><p className="font-medium text-[var(--ink)]">{e.event==="disbursement"?"Loan received":e.event==="principal"?"Principal repaid":"Interest paid"}</p><p className="text-[var(--ink-muted)]">{new Date(e.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})}</p></div><span className="font-medium text-[var(--ink)] tabular-nums [overflow-wrap:anywhere]">{money(e.amount)}</span></div>):<p className="text-xs text-[var(--ink-muted)]">No transactions recorded here yet.</p>}</div>}
      {history===l.id&&l.lastRepayment&&<div className="space-y-2"><button type="button" disabled={busy} className={secondary+" w-full text-[var(--expense)]"} onClick={()=>setCorrectId(correctId===l.id?"":l.id)}>{correctId===l.id?"Cancel correction":"Correct latest mistaken repayment"}</button>{correctId===l.id&&<><p className="text-sm text-[var(--ink-muted)]">Remove the recorded payment from {l.lastRepayment.date}: {money(l.lastRepayment.principal)} principal + {money(l.lastRepayment.interest)} interest. This restores the tracked bank balance and reopens the loan if necessary. Only use this if the entry was wrong, not if you actually paid the lender.</p><button className={primary} disabled={busy} onClick={async()=>{setBusy(true);try{await loansAPI.correctLast(l.id,l.lastRepayment!.request);setCorrectId("");toast.success("Mistaken repayment corrected");await load();await onChanged();}catch(e:any){toast.error(e.message);}finally{setBusy(false);}}}>Confirm correction</button></>}</div>}
      {repaying?.id===l.id&&<form className="space-y-3 p-3 rounded-xl bg-[var(--surface)] text-[var(--ink)]" onSubmit={e=>{e.preventDefault();void repay();}}>
        <h4 className="font-semibold text-[var(--ink)]">Record repayment</h4>
        <label className="block text-sm">Principal paid (₹)<input className={field} type="text" inputMode="decimal" placeholder="0.00" value={principalPay} onChange={e=>{setPrincipalPay(e.target.value);setSettled(false);}}/></label>
        <label className="block text-sm">Interest paid (₹)<input className={field} type="text" inputMode="decimal" placeholder="0.00" value={interestPay} onChange={e=>{setInterestPay(e.target.value);setSettled(false);}}/></label>
        <p className="text-sm text-[var(--ink-muted)]">Total payment: {totalPayment===null?"—":money(totalPayment)}. Use the principal/interest split from your bank statement.</p>
        {totalPayment!==null&&totalPayment>0&&<><label className="block text-sm">Pay from<select required className={field} value={fundingId} onChange={e=>{setFundingId(e.target.value);setMethod("");}}><option value="">Select account</option>{funding.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <fieldset><legend className="text-xs text-[var(--ink-muted)]">Payment method (optional)</legend><div className="grid grid-cols-2 gap-2">{methods.map(m=><label key={m||"none"} className="relative"><input className="peer sr-only" type="radio" name="loan-payment-method" checked={method===m} onChange={()=>setMethod(m)}/><span className={secondary+" flex items-center justify-center peer-checked:border-[var(--gold)] peer-checked:text-[var(--gold)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--gold)]"}>{PAYMENT_METHODS.find(p=>p.id===m)?.label}</span></label>)}</div></fieldset></>}
        <div className="block text-sm"><label htmlFor="loan-payment-date">Payment / settlement date</label><DateField id="loan-payment-date" label="Payment / settlement date" className={field} value={payDate} min={l.startDate} max={today()} onChange={setPayDate}/></div>
        {principalAmount!==null&&Math.round((l.outstanding-principalAmount)*100)===0&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={settled} onChange={e=>setSettled(e.target.checked)}/>My lender confirms all principal, interest and fees are settled. Close this loan.</label>}
        <button type="submit" disabled={busy} className={primary}>{busy?"Saving…":settled?"Save and close loan":"Save repayment"}</button>
        <button type="button" disabled={busy} className={secondary+" w-full"} onClick={()=>setRepaying(null)}>Cancel</button>
      </form>}
    </article>)}
    {closedLoans.length>0&&<button className={secondary+" w-full"} onClick={()=>setShowClosed(!showClosed)}>{showClosed?"Hide closed loans":`Show closed loans (${closedLoans.length})`}</button>}
    {accounts.some(a=>a.type==="loan"&&!a.loanTracked)&&<p className="text-xs text-[var(--ink-muted)]">Existing manual loan accounts are unchanged. Do not add a second copy of the same debt without reconciling its balance.</p>}
  </section>;
}
