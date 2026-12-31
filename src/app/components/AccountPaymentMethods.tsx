import { Banknote, Check, FileText, Globe, Smartphone } from "lucide-react";
import { PAYMENT_METHODS, suggestedPaymentMethods, toggleAccountPaymentMethod, type PaymentMethod } from "../services/paymentMethods";

const icons={upi:Smartphone,netbanking:Globe,cheque:FileText,cash:Banknote};
export function AccountPaymentMethods({type,selected,accent,onChange,disabled=false,error}:{
  type:string;selected:PaymentMethod[];accent:string;onChange:(methods:PaymentMethod[])=>void;disabled?:boolean;error?:string;
}){
  const options=suggestedPaymentMethods(type);
  if(!options.length)return null;
  return <fieldset disabled={disabled} aria-describedby="account-payment-methods-help" aria-invalid={Boolean(error)} className="min-w-0">
    <legend className="text-[var(--ink-muted)] mb-2 text-[11px] font-bold tracking-wide">PAYMENT METHODS</legend>
    <p id="account-payment-methods-help" className="text-xs text-[var(--ink-muted)] mb-2">Select all methods you use with this account. They share the same balance.</p>
    <div className="grid grid-cols-2 gap-2">
      {options.map(method=>{
        const Icon=icons[method as keyof typeof icons];
        const active=selected.includes(method);
        return <button key={method} type="button" aria-pressed={active}
          onClick={()=>onChange(toggleAccountPaymentMethod(type,selected,method))}
          className="finly-choice min-h-11 flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-left text-[var(--ink)] disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--gold)]"
          style={{background:active?accent+"22":"var(--surface-raised)",border:"1px solid "+(active?accent:"var(--divider)")}}>
          <Icon aria-hidden="true" className="w-4 h-4 shrink-0" style={{color:active?accent:"var(--ink-muted)"}}/>
          <span className="flex-1 min-w-0">{PAYMENT_METHODS.find(m=>m.id===method)?.label}</span>
          <span aria-hidden="true" className="w-4 h-4 shrink-0 rounded-full flex items-center justify-center" style={{border:"1px solid "+(active?accent:"var(--ink-muted)"),background:active?accent:"transparent"}}>
            {active&&<Check className="w-3 h-3 text-[#101719]" strokeWidth={3}/>}
          </span>
        </button>;
      })}
    </div>
    {error&&<p role="alert" className="text-xs text-[var(--expense)] mt-1">{error}</p>}
  </fieldset>;
}
