// A category suggests a repayment; only the user's explicit loan selection links it.
export const UNLINKED_LOAN_EXPENSE = "__ordinary_expense__";
export const suggestsLoanRepayment = (id:string|null,name?:string) =>
  id==="loans-out" || /\b(loans?|debt|credits?)\b/i.test(name??"");
export function repaymentSplit(total:string,interest:string,outstanding:number){
  const valid=(s:string)=>/^\d+(?:\.\d{0,2})?$/.test(s)&&Number.isFinite(Number(s))&&Number(s)<=1e10;
  if(!valid(total)||Number(total)<=0||!valid(interest||"0"))return {error:"Enter valid repayment and interest amounts",principal:0,interest:0};
  const cents=Math.round(Number(total)*100),interestCents=Math.round(Number(interest||"0")*100),principal=(cents-interestCents)/100;
  if(interestCents>cents)return {error:"Interest cannot exceed the payment",principal:0,interest:0};
  if(principal>outstanding)return {error:"Principal exceeds outstanding loan amount",principal,interest:interestCents/100};
  return {error:null,principal,interest:interestCents/100};
}
export const indianDay=(date:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
