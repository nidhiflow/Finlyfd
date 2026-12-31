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

// Existing entries should be reviewed, never inferred to be a repayment merely
// from a category. The candidate must be a regular expense with an eligible
// tracked loan on its payment date.
export interface ReviewExpense {
  id:string; type:string; amount:number|string; date:string;
  account_id:string; payment_method?:string|null; account_name?:string|null;
  category_id?:string|null; subcategory_id?:string|null; note?:string|null;
  loan_event?:string|null; loan_account_id?:string|null; to_account_id?:string|null;
  is_recurring?:boolean; repeat_group_id?:string|null;
  allocation_kind?:string|null;
}
export interface ReviewLoan {
  id:string; name:string; kind:string; outstanding:number; startDate:string; status:string;
}
export function isReviewableLoanExpense(tx:ReviewExpense,categoryName?:string){
  return tx.type==="expense"&&!tx.loan_event&&!tx.loan_account_id&&!tx.to_account_id&&
    !tx.is_recurring&&!tx.repeat_group_id&&!tx.allocation_kind&&
    Number.isFinite(Number(tx.amount))&&Number(tx.amount)>0&&
    /^(?:manual:[a-f0-9]{64}|[a-f0-9]{64}:\d+|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(tx.id)&&
    suggestsLoanRepayment(tx.category_id??null,categoryName);
}
export function eligibleReviewLoans(tx:ReviewExpense,loans:ReviewLoan[]){
  const payment=new Date(tx.date);
  if(!Number.isFinite(payment.getTime()))return [];
  const day=indianDay(payment);
  if(day>indianDay(new Date()))return [];
  return loans.filter(l=>l.status!=="closed"&&l.startDate<=day);
}
export function repaymentReviewPayload(tx:ReviewExpense,loan:ReviewLoan,interest:string){
  const split=repaymentSplit(String(Number(tx.amount)),interest,loan.outstanding);
  if(split.error)throw new Error(split.error);
  if(!eligibleReviewLoans(tx,[loan]).length)throw new Error("Select an open loan valid on the payment date");
  const expected={amount:tx.amount,account_id:tx.account_id,date:tx.date,payment_method:tx.payment_method??null,category_id:tx.category_id??null,subcategory_id:tx.subcategory_id??null,note:tx.note??null};
  return {transactionId:tx.id,expected,principal:split.principal,interest:split.interest};
}
export const reviewDismissKey=(userId:string,tx:ReviewExpense)=>"finly-loan-review-dismissed:"+userId+":"+tx.id+":"+tx.amount+":"+tx.date+":"+tx.category_id+":"+tx.subcategory_id;
