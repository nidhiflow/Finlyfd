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
  const expense=sum(t=>t.type==='expense'&&!allocationKind(t)&&(!t.original?.loan_event||t.original.loan_event==='interest'));
  const savings=sum(t=>allocationKind(t)==='savings'),directInvested=sum(t=>allocationKind(t)==='investment');
  const transferredInvested=sum(t=>t.type==='transfer'&&!t.original?.loan_event&&t.original?.investment_direction==='in');
  const withdrawn=sum(t=>t.type==='transfer'&&!t.original?.loan_event&&t.original?.investment_direction==='out');
  const invested=money(directInvested+transferredInvested),totalOutflow=money(expense+savings+invested);
  return {income,expense,savings,invested,withdrawn,directInvested,transferredInvested,totalOutflow,legacyAllocated:money(savings+directInvested),balance:money(income-totalOutflow+withdrawn)};
}

// The ledger presents savings and investment allocations together. Net withdrawals
// reduce the investment total, so its four figures always reconcile.
export function ledgerCashFlow(txs:Entry[]) {
  const {income,expense,savings,invested,withdrawn,balance}=periodCashFlow(txs);
  const investment=Math.round((savings+invested-withdrawn)*100)/100;
  return {income,expense,investment,balance};
}

export function isLedgerInvestment(t:Entry) {
  return allocationKind(t)!==null||
    (t.type==='transfer'&&!t.original?.loan_event&&['in','out'].includes(t.original?.investment_direction));
}

export function matchesLedgerType(t:Entry,type:'all'|'income'|'expense'|'investment'|'transfer') {
  if(type==='all')return true;
  if(type==='investment')return isLedgerInvestment(t);
  if(type==='expense')return t.type==='expense'&&!isLedgerInvestment(t);
  return t.type===type;
}
