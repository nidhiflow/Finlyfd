type Cash = {income:number;expense:number;investment:number;balance:number};
const rupees=(n:number)=>"₹"+Math.abs(n).toLocaleString("en-IN",{maximumFractionDigits:0});
export function financialTip(name:string,current:Cash,previous:Cash|null,loan:{name:string;outstanding:number}|null,period:string){
  const who=name.trim().split(/\s+/)[0]||"there";
  if(previous&&previous.investment>0&&current.investment>previous.investment){
    const change=Math.round((current.investment/previous.investment-1)*1000)/10;
    if(change>0)return `Hey, ${who}, net investment is up ${change}% versus ${period==="month to date"?"the same period last month":"the previous "+period}.`;
  }
  if(current.investment>0)return `Hey, ${who}, you allocated ${rupees(current.investment)} to investments this ${period}.`;
  if(loan&&loan.outstanding>0)return `Hey, ${who}, ${loan.name} has ${rupees(loan.outstanding)} principal left. Compare repayment options in Accounts.`;
  if(current.expense>0&&current.balance<0)return `Hey, ${who}, outflows exceeded inflows by ${rupees(current.balance)} this ${period}. Review your entries.`;
  if(current.income>0)return `Hey, ${who}, your recorded cash flow this ${period} leaves ${rupees(current.balance)} ${current.balance<0?"short":"available before carry forward"}.`;
  return `Hey, ${who}, log a transaction to see a personalised money insight here.`;
}
