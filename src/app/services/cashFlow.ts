// Keep this classification in sync with backend services/cashFlow.js.
export const COST_SUBCATEGORIES = ['iv4','iv5','iv6','iv12'];
export const ASSET_SUBCATEGORIES = ['iv1','iv2','iv3','iv7','iv8','iv9','iv10','iv11'];
export const isAllocationCategory = (categoryId:string|null|undefined, subId:string|null|undefined) =>
  categoryId==='savings'||(categoryId==='invest'&&(!subId||!COST_SUBCATEGORIES.includes(subId)));
type Entry={type:string;amount:number;original?:any};
export function allocationKind(t:Entry):'savings'|'investment'|null {
  if(!['expense','savings'].includes(t.type))return null;
  const o=t.original;
  if(o?.allocation_kind==='investment'||o?.allocation_kind==='savings')return o.allocation_kind;
  if(o?.category_id==='invest'&&isAllocationCategory(o.category_id,o.subcategory_id))return 'investment';
  return t.type==='savings'||o?.category_id==='savings'?'savings':null;
}
export function periodCashFlow(txs:Entry[]) {
  const sum=(filter:(t:Entry)=>boolean)=>txs.filter(filter).reduce((n,t)=>n+Math.round(Math.abs(t.amount)*100),0)/100;
  const money=(n:number)=>Math.round(n*100)/100;
  const income=sum(t=>t.type==='income'&&!t.original?.loan_event);
  const expense=sum(t=>t.type==='expense'&&!allocationKind(t)&&(!t.original?.loan_event||['interest','fee'].includes(t.original.loan_event)));
  const savings=sum(t=>allocationKind(t)==='savings'),directInvested=sum(t=>allocationKind(t)==='investment');
  const transferredInvested=sum(t=>t.type==='transfer'&&!t.original?.loan_event&&t.original?.investment_direction==='in');
  const withdrawn=sum(t=>t.type==='transfer'&&!t.original?.loan_event&&t.original?.investment_direction==='out');
  const invested=money(directInvested+transferredInvested),totalOutflow=money(expense+savings+invested);
  return {income,expense,savings,invested,withdrawn,directInvested,transferredInvested,totalOutflow,legacyAllocated:money(savings+directInvested),balance:money(income-totalOutflow+withdrawn)};
}

export type LoanCashFlow={proceeds:number;principal:number;interest:number;fees?:number};
export type CashFlowView={income:number;expense:number;investment:number;balance:number;loans:LoanCashFlow};
type SummaryFields={income:number;expense:number;savings:number;invested:number;withdrawn:number;cashFlow?:CashFlowView};
const money=(n:number)=>Math.round(n*100)/100;
export const emptyLoanCashFlow:LoanCashFlow={proceeds:0,principal:0,interest:0};

export function loanCashFlowFromEntries(txs:Entry[]):LoanCashFlow {
  const sum=(event:string,type:string)=>txs.filter(t=>t.type===type&&t.original?.loan_event===event)
    .reduce((total,t)=>total+Math.round(Math.abs(t.amount)*100),0)/100;
  return {proceeds:sum('disbursement','transfer'),principal:sum('principal','transfer'),interest:sum('interest','expense'),...(sum('fee','expense')?{fees:sum('fee','expense')}:{})};
}

// Loan disbursement and principal are cash flows, not earnings or consumption.
// Interest is already included in expense, so it must never be added again.
export function cashFlowView(base:SummaryFields,loans:LoanCashFlow=emptyLoanCashFlow):CashFlowView {
  if(base.cashFlow)return base.cashFlow;
  const income=money(base.income+loans.proceeds),expense=money(base.expense+loans.principal);
  const investment=money(base.savings+base.invested-base.withdrawn);
  return {income,expense,investment,balance:money(income-expense-investment),loans};
}

export function dashboardBalance(cash:CashFlowView,carry:boolean,liquidOpening:number) {
  return money(cash.balance+(carry?liquidOpening:0));
}

// All ledger views use the same loan-inclusive cash projection as the dashboard.
export function ledgerCashFlow(txs:Entry[]) {
  const {income,expense,investment,balance}=cashFlowView(periodCashFlow(txs),loanCashFlowFromEntries(txs));
  return {income,expense,investment,balance};
}

export function isLedgerInvestment(t:Entry) {
  return allocationKind(t)!==null||
    (t.type==='transfer'&&!t.original?.loan_event&&['in','out'].includes(t.original?.investment_direction));
}

export function matchesLedgerType(t:Entry,type:'all'|'income'|'expense'|'investment'|'transfer') {
  if(type==='all')return true;
  if(type==='investment')return isLedgerInvestment(t);
  if(type==='income')return t.type==='income'||(t.type==='transfer'&&t.original?.loan_event==='disbursement');
  if(type==='expense')return (t.type==='expense'&&!isLedgerInvestment(t))||(t.type==='transfer'&&t.original?.loan_event==='principal');
  return t.type===type&&!t.original?.loan_event;
}
