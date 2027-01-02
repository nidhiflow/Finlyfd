export type PaymentKind="emi"|"prepayment"|"interest_only"|"settlement"|"fees"|"manual";
export const paymentKinds: {id:PaymentKind;label:string}[]=[
  {id:"emi",label:"Monthly EMI"},{id:"prepayment",label:"Principal prepayment"},{id:"interest_only",label:"Interest only"},
  {id:"settlement",label:"Final settlement"},{id:"fees",label:"Fees only"},{id:"manual",label:"Other split payment"}
];
export const paymentKindLabel=(kind:string)=>paymentKinds.find(k=>k.id===kind)?.label??"Repayment";
export function splitPayment(total:string,interest:string,fees:string,outstanding:number,kind:PaymentKind|"",settlementConfirmed=false){
  const valid=(s:string)=>/^\d+(?:\.\d{1,2})?$/.test(s)&&Number.isFinite(Number(s))&&Number(s)<=1e10;
  const error=(msg:string)=>({error:msg,principal:0,interest:0,fees:0});
  if(!kind)return error("Choose the payment type");
  if(kind==="settlement"&&!settlementConfirmed)return error("Confirm lender settlement in Accounts");
  if(!valid(total)||Number(total)<=0)return error("Enter a positive payment");
  if((kind==="emi"||kind==="manual"||kind==="settlement")&&!valid(interest))return error("Enter actual interest from your lender (enter 0 if none)");
  if(fees!==""&&!valid(fees))return error("Enter valid fees");
  const cents=Math.round(Number(total)*100),f=kind==="fees"?cents:Math.round(Number(fees||0)*100);
  const i=kind==="interest_only"?cents-f:kind==="prepayment"||kind==="fees"?0:Math.round(Number(interest)*100);
  const p=cents-i-f;
  if(i<0||p<0||f<0)return error("Interest and fees cannot exceed total payment");
  if(p>Math.round(outstanding*100))return error("Principal exceeds outstanding loan amount");
  if(kind==="prepayment"&&p<=0)return error("Enter a positive principal payment");
  if(kind==="interest_only"&&i<=0)return error("Enter a positive interest payment");
  if(kind==="emi"&&p+i<=0)return error("Enter principal or interest for the EMI");
  if(kind==="settlement"&&p!==Math.round(outstanding*100))return error("Final settlement must clear all principal");
  return {error:null,principal:p/100,interest:i/100,fees:f/100};
}
export type RepaymentModel="flexible"|"emi"|"interest_only"|"bullet";
export interface LoanTerms {model:RepaymentModel;rateType:"fixed"|"floating";policy:"reduce_tenure"|"reduce_emi";tenureMonths:number|null;emiDay:number|null;emiAmount:number|null;openingInterest:number;rateChanges:{date:string;rate:number}[];interestReconciliation:{date:string;unpaid:number}|null}
export interface Forecast {rate:number;plannedEmi:number|null;nextDue:string|null;maturity:string;remainingMonths:number;futureInterest:number;unpaidInterest:number|null;complete:boolean;rows:{date:string;principal:number;interest:number;payment:number;outstanding:number}[]}
export interface PaymentGroup {request:string;date:string;principal:number;interest:number;fees:number;kind:PaymentKind;fundingId?:string;paymentMethod?:string|null}
export interface TermsForm {model:RepaymentModel;rateType:"fixed"|"floating";policy:"reduce_tenure"|"reduce_emi";tenureMonths:string;emiDay:string;emiAmount:string;openingInterest:string}
export const defaultTerms=():TermsForm=>({model:"flexible",rateType:"fixed",policy:"reduce_tenure",tenureMonths:"",emiDay:"",emiAmount:"",openingInterest:"0"});
export const formTerms=(t?:LoanTerms|null):TermsForm=>t?{model:t.model,rateType:t.rateType,policy:t.policy,tenureMonths:String(t.tenureMonths??""),emiDay:String(t.emiDay??""),emiAmount:String(t.emiAmount??""),openingInterest:String(t.openingInterest??0)}:defaultTerms();
export const termsPayload=(t:TermsForm)=>({...t,tenureMonths:t.tenureMonths||null,emiDay:t.emiDay||null,emiAmount:t.emiAmount||null,openingInterest:t.openingInterest||"0"});
export function estimatedEmi(principal:number,rate:number,months:number){
  if(!Number.isFinite(principal)||!Number.isFinite(rate)||principal<=0||rate<0||rate>100||!Number.isInteger(months)||months<1||months>600)return null;
  const r=rate/1200;return Math.round((r===0?principal/months:principal*r/(-Math.expm1(-months*Math.log1p(r))))*100)/100;
}
