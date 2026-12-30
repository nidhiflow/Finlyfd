// Keep this classification in sync with backend services/cashFlow.js.
// Only stable built-in allocation IDs are recognized, not free-text notes.
export const COST_SUBCATEGORIES = ['iv4','iv5','iv6','iv12'];
export const ASSET_SUBCATEGORIES = ['iv1','iv2','iv3','iv7','iv8','iv9','iv10','iv11'];
export const isAllocationCategory = (categoryId:string|null|undefined, subId:string|null|undefined) =>
  categoryId==='savings'||(categoryId==='invest'&&(!subId||!COST_SUBCATEGORIES.includes(subId)));
export function periodCashFlow(txs: {type:string;amount:number;original?:any}[]) {
  const sum=(filter:(t:typeof txs[number])=>boolean)=>txs.filter(filter).reduce((n,t)=>n+Math.round(Math.abs(t.amount)*100),0)/100;
  const income=sum(t=>t.type==='income'&&!t.original?.loan_event),expense=sum(t=>t.type==='expense'&&(!t.original?.loan_event||t.original.loan_event==='interest'));
  const legacyAllocated=sum(t=>t.type==='savings');
  const invested=sum(t=>t.type==='transfer'&&t.original?.investment_direction==='in');
  const withdrawn=sum(t=>t.type==='transfer'&&t.original?.investment_direction==='out');
  const savings=Math.round((income-expense)*100)/100;
  return {income,expense,savings,legacyAllocated,invested,withdrawn,balance:Math.round((savings-legacyAllocated-invested+withdrawn)*100)/100};
}
