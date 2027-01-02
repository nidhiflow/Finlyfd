import {splitPayment,paymentKinds,type PaymentKind} from "../services/loanPayment";
import {useState,useRef} from "react";
import {AlertTriangle, Link2, X} from "lucide-react";
import {eligibleReviewLoans, repaymentReviewPayload, repaymentSplit, reviewDismissKey, type ReviewExpense, type ReviewLoan} from "../services/loanExpense";

const money=(value:number|string)=>"₹"+Number(value).toLocaleString("en-IN",{maximumFractionDigits:2});
type Props={
  expenses:ReviewExpense[];
  loans:ReviewLoan[];
  userId:string;
  accountName:(id:string)=>string;
  onLink:(loanId:string,payload:Record<string,unknown>)=>Promise<unknown>;
  onLinked:()=>void;
};
function wasDismissed(userId:string,tx:ReviewExpense){
  try{return localStorage.getItem(reviewDismissKey(userId,tx))==="1";}catch{return false;}
}
export function LoanRepaymentReview({expenses,loans,userId,accountName,onLink,onLinked}:Props){
  const [dismissed,setDismissed]=useState<string[]>([]);
  const [linked,setLinked]=useState<string[]>([]);
  const [editing,setEditing]=useState<string|null>(null);
  const [loanId,setLoanId]=useState("");
  const [interest,setInterest]=useState("");
  const [kind,setKind]=useState<PaymentKind|"">("");
  const [fees,setFees]=useState("");
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  const savingRef=useRef(false);
  const [showAll,setShowAll]=useState(false);
  const pending=expenses.filter(tx=>!dismissed.includes(tx.id)&&!linked.includes(tx.id)&&!wasDismissed(userId,tx)&&eligibleReviewLoans(tx,loans).length>0);
  if(!pending.length)return null;
  const source=pending.find(tx=>tx.id===editing);
  const eligible=source?eligibleReviewLoans(source,loans):[];
  const loan=eligible.find(l=>l.id===loanId);
  const split=source&&loan?splitPayment(String(Number(source.amount)),interest,fees,loan.outstanding,kind):null;
  function open(tx:ReviewExpense){
    if(savingRef.current)return;
    setEditing(tx.id);setLoanId("");setInterest("");setKind("");setFees("");setError("");
  }
  function dismiss(tx:ReviewExpense){
    if(savingRef.current)return;
    try{localStorage.setItem(reviewDismissKey(userId,tx),"1");}catch{}
    setDismissed(old=>[...old,tx.id]);if(editing===tx.id)setEditing(null);
  }
  async function submit(){
    if(savingRef.current||!source||!loan||!split||split.error)return;
    savingRef.current=true;setSaving(true);setError("");
    try{
      await onLink(loan.id,{transactionId:source.id,expected:source,principal:split.principal,interest:split.interest,fees:split.fees,kind});
      setLinked(old=>[...old,source.id]);setEditing(null);onLinked();
    }catch(e){setError(e instanceof Error?e.message:"Could not link repayment. Please try again.");}
    finally{savingRef.current=false;setSaving(false);}
  }
  return <div className="mt-3 pt-3 border-t border-[var(--divider)] space-y-2">
    <div className="flex items-start gap-2">
      <AlertTriangle className="w-4 h-4 text-[var(--gold)] shrink-0 mt-0.5"/>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[var(--ink)]">{pending.length===1?"1 loan expense needs review":pending.length+" loan expenses need review"}</p>
        <p className="text-[11px] text-[var(--ink-muted)]">Already deducted from your bank balance, but not linked to a loan. Review only actual repayments.</p>
      </div>
    </div>
    {(showAll?pending:pending.slice(0,3)).map(tx=><div key={tx.id} className="rounded-xl border border-[var(--divider)] bg-[var(--surface-raised)] p-3">
      <div className="flex justify-between gap-2 items-start">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--ink)] tabular-nums">{money(tx.amount)}</p>
          <p className="text-[11px] text-[var(--ink-muted)]">{tx.account_name||accountName(tx.account_id)} · {new Date(tx.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})}</p>
        </div>
        <button type="button" aria-label="Hide reminder for this expense" title="Hide reminder (does not change this expense)" disabled={saving} onClick={()=>dismiss(tx)} className="p-1 text-[var(--ink-muted)]"><X className="h-4 w-4"/></button>
      </div>
      {source?.id===tx.id?<>
        <label className="block mt-2 text-xs text-[var(--ink)]" htmlFor={"review-loan-"+tx.id}>Pay towards loan</label>
        <select id={"review-loan-"+tx.id} value={loanId} disabled={saving} onChange={e=>{setLoanId(e.target.value);setInterest("");setKind("");setFees("");setError("");}} className="w-full mt-1 rounded-lg bg-[var(--bg-deep)] border border-[var(--divider)] p-2 text-sm text-[var(--ink)]">
          <option value="">Choose loan account</option>
          {eligible.map(item=><option key={item.id} value={item.id}>{item.name} · {money(item.outstanding)}</option>)}
        </select>
        {loan&&<><select className="w-full mt-2 rounded-lg bg-[var(--bg-deep)] border border-[var(--divider)] p-2 text-sm" aria-label="Payment type" value={kind} onChange={e=>setKind(e.target.value as PaymentKind)}><option value="">Choose payment type</option>{paymentKinds.filter(k=>k.id!=="settlement").map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select>{(kind==="emi"||kind==="manual")&&<><label className="block mt-2 text-xs text-[var(--ink)]" htmlFor={"review-interest-"+tx.id}>Actual interest (enter 0 only if none)</label>
          <input id={"review-interest-"+tx.id} type="text" inputMode="decimal" value={interest} placeholder="0" disabled={saving} onChange={e=>{setInterest(e.target.value);setError("");}} className="w-full mt-1 rounded-lg bg-[var(--bg-deep)] border border-[var(--divider)] p-2 text-sm text-[var(--ink)]"/>
          </>}{kind&&kind!=="fees"&&<label className="block text-xs mt-2">Fees (optional)<input className="w-full p-2 rounded-lg bg-[var(--bg-deep)] border border-[var(--divider)]" inputMode="decimal" value={fees} onChange={e=>setFees(e.target.value)} placeholder="0"/></label>}{split&&!split.error&&<div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[var(--ink-muted)]">
            <span>Principal repayment<strong className="block text-[var(--ink)] tabular-nums">{money(split.principal)}</strong></span>
            <span>Remaining principal<strong className="block text-[var(--ink)] tabular-nums">{money(Math.max(0,loan.outstanding-split.principal))}</strong></span>
          </div>}
        </>}
        {(error||split?.error)&&<p role="alert" className="text-xs mt-2 text-[var(--expense)]">{error||split?.error}</p>}
        <p className="text-[11px] mt-2 text-[var(--ink-muted)]">No extra expense or bank debit will be created.</p>
        <div className="flex gap-2 mt-2">
          <button type="button" disabled={saving||!loan||!split||!!split.error} onClick={submit} className="flex-1 rounded-lg bg-[var(--gold)] text-[#241B0A] disabled:opacity-40 text-xs font-semibold py-2.5">{saving?"Linking…":"Confirm repayment link"}</button>
          <button type="button" disabled={saving} onClick={()=>setEditing(null)} className="rounded-lg border border-[var(--divider)] px-3 text-xs text-[var(--ink)]">Cancel</button>
        </div>
      </>:<button type="button" disabled={saving} onClick={()=>open(tx)} className="mt-2 flex items-center justify-center gap-1 w-full rounded-lg border border-[var(--gold)] text-[var(--gold)] py-2 text-xs font-semibold"><Link2 className="w-4 h-4"/> Link repayment</button>}
    </div>)}
    {pending.length>3&&<button type="button" className="text-xs font-medium text-[var(--gold)]" onClick={()=>setShowAll(v=>!v)}>{showAll?"Show fewer":"Review all "+pending.length+" expenses"}</button>}
  </div>;
}
