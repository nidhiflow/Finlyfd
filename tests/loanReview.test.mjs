import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import {isReviewableLoanExpense,eligibleReviewLoans,repaymentReviewPayload} from '../src/app/services/loanExpense.ts';
const expense={id:'manual:'+'a'.repeat(64),type:'expense',amount:'200000',date:'2025-12-31T09:42:17.886Z',category_id:'loans-out',subcategory_id:'lo6',account_id:'sbi',payment_method:'upi',note:null,loan_event:null,loan_account_id:null};
const loans=[{id:'gold',name:'Canara Gold Loan',kind:'Gold',outstanding:125000,startDate:'2025-12-31',status:'active'},{id:'home',name:'HDFC Housing Loan',kind:'Home',outstanding:600000,startDate:'2025-12-31',status:'active'}];
test('unlinked expense is flagged without guessing its destination, and corrected/recurring/ordinary entries are excluded',()=>{
  assert.equal(isReviewableLoanExpense(expense),true);
  for(const fields of [{loan_event:'principal'},{loan_account_id:'home'},{is_recurring:true},{repeat_group_id:'parent'},{to_account_id:'home'},{category_id:'food'},{type:'transfer'}]){
    assert.equal(isReviewableLoanExpense({...expense,...fields}),false);
  }
  assert.deepEqual(eligibleReviewLoans(expense,loans).map(l=>l.id),['gold','home']);
  assert.deepEqual(eligibleReviewLoans(expense,[{...loans[1],startDate:'2026-01-01'}]),[]);
  assert.deepEqual(eligibleReviewLoans(expense,[{...loans[1],status:'closed'}]),[]);
  const p=repaymentReviewPayload(expense,loans[1],'');
  assert.equal(p.transactionId,expense.id);assert.equal(p.principal,200000);assert.equal(p.interest,0);assert.equal(p.expected.amount,'200000');assert.equal(p.expected.date,expense.date);
  assert.throws(()=>repaymentReviewPayload(expense,loans[0],''),/exceeds outstanding/);
  assert.deepEqual(repaymentReviewPayload(expense,loans[1],'5000').principal,195000);
});
// A lightweight hook harness exercises actual component callbacks, rather than
// merely asserting that an API name appears in source.
function componentHarness(){
  const state=[];let cursor=0;const react={useState(initial){const i=cursor++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],next=>{state[i]=typeof next==='function'?next(state[i]):next;}];},useRef(initial){const i=cursor++;if(!(i in state))state[i]={current:initial};return state[i];}};
  const require=createRequire(import.meta.url);const blob=buildSync({entryPoints:['src/app/components/LoanRepaymentReview.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic'}).outputFiles[0].text;
  const mod={exports:{}};new Function('require','module','exports',blob)(id=>id==='react'?react:require(id),mod,mod.exports);
  return props=>{cursor=0;return mod.exports.LoanRepaymentReview(props);};
}
const flatten=x=>!x||typeof x!=='object'?[]:[x,...[x.props?.children].flat(Infinity).flatMap(flatten)];
const btn=(view,label)=>flatten(view).find(e=>e.type==='button'&&[e.props.children].flat(Infinity).includes(label));
test('dashboard review actually calls in-place API once, preserves expense and removes reminder on success',async()=>{
  const render=componentHarness();let calls=[];let refreshes=0;let release;
  const props={expenses:[expense],loans,userId:'test',accountName:()=> 'SBI Savings',onLink:(id,payload)=>{calls.push({id,payload});return new Promise(r=>{release=r;});},onLinked:()=>{refreshes++;}};
  let view=render(props);
  btn(view,' Link repayment').props.onClick();
  view=render(props);assert.equal(btn(view,'Confirm repayment link').props.disabled,true);
  flatten(view).find(e=>e.type==='select').props.onChange({target:{value:'home'}});
  view=render(props);assert.equal(btn(view,'Confirm repayment link').props.disabled,true);
  flatten(view).find(e=>e.type==='select'&&e.props['aria-label']==='Payment type').props.onChange({target:{value:'prepayment'}});
  view=render(props);const confirm=btn(view,'Confirm repayment link');assert.equal(confirm.props.disabled,false);
  const first=confirm.props.onClick();await confirm.props.onClick();assert.equal(calls.length,1);
  assert.equal(calls[0].id,'home');assert.equal(calls[0].payload.principal,200000);assert.equal(calls[0].payload.transactionId,expense.id);
  release();await first;assert.equal(refreshes,1);assert.equal(render(props),null);
});
