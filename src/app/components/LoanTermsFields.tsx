import {type TermsForm,estimatedEmi} from "../services/loanPayment";
const field="w-full min-h-10 mt-1 px-3 py-2 rounded-xl bg-[var(--bg-deep)] border border-[var(--divider)] text-[var(--ink)]";
export function LoanTermsFields({terms,onChange,principal,rate,existing=false,edit=false}:{terms:TermsForm;onChange:(t:TermsForm)=>void;principal:number;rate:number|null;existing?:boolean;edit?:boolean}){
 const set=<K extends keyof TermsForm>(k:K,v:TermsForm[K])=>onChange({...terms,[k]:v});
 const emi=rate===null?null:estimatedEmi(principal,rate,Number(terms.tenureMonths));
 return <div className="space-y-2 text-sm">
   <label className="block">Repayment plan<select className={field} value={terms.model} onChange={e=>set("model",e.target.value as TermsForm["model"])}><option value="flexible">Flexible / manual</option><option value="emi">Monthly EMI</option><option value="interest_only">Interest only (principal at maturity)</option><option value="bullet">Full payment at maturity</option></select></label>
   <label className="block">Interest rate type<select className={field} value={terms.rateType} onChange={e=>set("rateType",e.target.value as TermsForm["rateType"])}><option value="fixed">Fixed</option><option value="floating">Floating (record rate changes)</option></select></label>
   {terms.model!=="flexible"&&<label className="block">{edit?"Remaining tenure from today (months)":existing?"Remaining tenure from tracking start (months)":"Loan tenure (months)"}<input className={field} inputMode="numeric" value={terms.tenureMonths} onChange={e=>set("tenureMonths",e.target.value)} placeholder="60"/></label>}
   {["emi","interest_only"].includes(terms.model)&&<label className="block">Monthly payment day<input className={field} inputMode="numeric" value={terms.emiDay} onChange={e=>set("emiDay",e.target.value)} placeholder="5"/></label>}
   {terms.model==="emi"&&<><label className="block">Lender EMI (₹, optional)<input className={field} inputMode="decimal" value={terms.emiAmount} onChange={e=>set("emiAmount",e.target.value)} placeholder={emi===null?"Enter actual EMI":String(emi)}/></label>
    <p className="text-xs text-[var(--ink-muted)]">{emi===null?"Enter amount, rate and tenure for an EMI estimate.":"Estimated EMI: ₹"+emi.toLocaleString("en-IN",{maximumFractionDigits:2})}</p>
    <label className="block">After a prepayment<select className={field} value={terms.policy} onChange={e=>set("policy",e.target.value as TermsForm["policy"])}><option value="reduce_tenure">Keep EMI, reduce tenure</option><option value="reduce_emi">Keep tenure, reduce EMI</option></select></label></>}
   {existing&&!edit&&<label className="block">Unpaid interest at tracking start (₹)<input className={field} inputMode="decimal" value={terms.openingInterest} onChange={e=>set("openingInterest",e.target.value)}/></label>}
   <p className="text-xs text-[var(--ink-muted)]">Forecasts are estimates, not automatic bank debits. Confirm actual payments and lender fees separately.</p>
 </div>;
}
