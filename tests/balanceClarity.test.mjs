import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {dashboardLoanRows,outstandingLoans,repaymentAmount,validateLoanRepayment} from '../src/app/services/loanBalances.ts';
function component(file){
  const r=buildSync({entryPoints:[file],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic'});
  const mod={exports:{}};new Function('require','module','exports',r.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);return mod.exports;
}
const {accountBalanceBreakdown}=component('src/app/services/accountBalances.ts');
const {AccountBalanceBanner}=component('src/app/components/AccountBalanceBanner.tsx');
const {CurrentLoanBalance}=component('src/app/components/CurrentLoanBalance.tsx');
const {saveBarInset}=component('src/app/components/TransactionSaveBar.tsx');
const account=(id,type,balance,trackBalance=true)=>({id,name:id,type,balance,trackBalance});
const accounts=[account('salary','salary',480000),account('cash','cash',20000),account('stocks','investment',200000),account('loan','loan',-35000),account('ignore','other',99999,false)];
test('all-time recorded total reconciles signed accounts, excluding untracked amounts',()=>{
  assert.deepEqual(accountBalanceBreakdown(accounts),{bank:500000,investment:200000,other:0,debt:-35000,total:665000});
  assert.equal(accountBalanceBreakdown([...accounts,account('legacy','loan',1000)]).total,666000);
  const transfer=accounts.map(a=>a.id==='salary'?{...a,balance:a.balance-500}:a.id==='cash'?{...a,balance:a.balance+500}:a);
  assert.equal(accountBalanceBreakdown(transfer).total,665000);
});
test('breakdown displays the same total without claiming bank sync; privacy and errors mask all amounts',()=>{
  const render=props=>renderToStaticMarkup(React.createElement(AccountBalanceBanner,{accounts,visible:true,loading:false,error:false,onToggle:()=>{},...props}));
  for(const item of ['Net recorded balance','₹6,65,000','₹5,00,000','₹2,00,000','−₹35,000','How is this calculated?'])assert.ok(render({}).includes(item),item);
  for(const props of [{visible:false},{loading:true},{error:true}])assert.doesNotMatch(render(props),/6,65,000|5,00,000|2,00,000|35,000/);
});
const loan=(fields)=>({id:'loan',name:'Loan',bankName:'Bank',kind:'Home',reference:'9876',
  principal:600000,opening:600000,principalPaid:400000,outstanding:200000,annualRate:9.5,
  estimatedInterest:12500,interestPaid:0,startDate:'2026-12-01',dueDate:'2027-12-01',
  closedAt:null,status:'active',lastRepayment:null,history:[],...fields});
const renderLoans=(loans,entries=[],fallbackPrincipal)=>renderToStaticMarkup(React.createElement(CurrentLoanBalance,{loans,entries,fallbackPrincipal}));
test('open loans include principal and accrued interest across periods, with unknown interest explicit',()=>{
  const loans=[loan({id:'a',status:'overdue',outstanding:250000,estimatedInterest:12500}),loan({id:'b',status:'settlement_due',outstanding:0,estimatedInterest:300}),loan({id:'c',status:'closed',outstanding:0,estimatedInterest:500})];
  assert.deepEqual(outstandingLoans(loans),{count:2,principal:250000,knownInterest:12800,unknownInterestCount:0,estimatedTotal:262800});
  assert.match(renderLoans(loans),/₹2,62,500/);
  const unknown=[...loans,loan({id:'d',status:'active',outstanding:100000,annualRate:null,estimatedInterest:null})];
  assert.equal(outstandingLoans(unknown).estimatedTotal,null);
  assert.match(renderLoans(unknown),/Unknown \(rate not set\)/);
  assert.equal(renderLoans([loans[2]]),'');
  assert.match(renderLoans(null,[],250000),/Individual loan details unavailable/);
  assert.match(renderLoans(null,[],250000),/₹2,50,000/);
});
test('dashboard segregates home and gold loans, showing lifetime principal and independent collapsed details',()=>{
  const home=loan({id:'home',name:'Home loan',bankName:'HDFC Bank',reference:'123456789876'});
  const gold=loan({id:'gold',name:'Gold loan',kind:'Gold',bankName:'Canara Bank',reference:'4862',principal:125000,principalPaid:100000,outstanding:25000,annualRate:null,estimatedInterest:null});
  const entries=[
    {loan_account_id:'home',loan_event:'principal',type:'transfer',amount:'400000'},
    {loan_account_id:'gold',loan_event:'principal',type:'transfer',amount:'100000'},
    {loan_account_id:'gold',loan_event:'interest',type:'expense',amount:'500.25'},
    {loan_account_id:'home',loan_event:'disbursement',type:'transfer',amount:600000},
    {type:'expense',amount:200000}, // ordinary expense cannot be assigned to either loan
    {loan_account_id:'other',loan_event:'principal',type:'transfer',amount:999},
  ];
  const rows=dashboardLoanRows([home,gold],entries);
  assert.deepEqual(rows.map(r=>r.activity),[{proceeds:600000,repaid:400000},{proceeds:0,repaid:100500.25}]);
  assert.equal(outstandingLoans([home,gold]).principal,225000);
  const html=renderLoans([home,gold],entries);
  const cards=html.match(/<details[^>]*>[\s\S]*?<\/details>/g);
  assert.equal(cards.length,2);
  for(const expected of ['Home loan','HDFC Bank','••••9876','₹6,00,000','₹4,00,000','₹2,00,000'])assert.ok(cards[0].includes(expected),expected);
  for(const expected of ['Gold loan','Canara Bank','••••4862','₹1,25,000','₹1,00,000','₹25,000','₹1,00,500.25'])assert.ok(cards[1].includes(expected),expected);
  assert.doesNotMatch(html,/123456789876|<details[^>]* open/);
  assert.match(html,/₹2,25,000/);
  // A different month changes the activity only, not the lifetime balances.
  assert.deepEqual(dashboardLoanRows([home,gold],[]).map(r=>r.loan.outstanding),[200000,25000]);
  const closed=loan({id:'closed',name:'Settled loan',status:'closed',principalPaid:600000,outstanding:0});
  assert.equal(dashboardLoanRows([closed],[]).length,0);
  assert.equal(dashboardLoanRows([closed],[{loan_account_id:'closed',loan_event:'principal',type:'transfer',amount:600000}]).length,1);
});
test('repayment text inputs validate exact decimals and do not permit invalid closure',()=>{
  for(const val of ['-1','1e3','0.001','12.','100000000001','NaN'])assert.equal(repaymentAmount(val),null,val);
  assert.equal(repaymentAmount(''),0);assert.equal(repaymentAmount('100.25'),100.25);
  assert.equal(validateLoanRepayment('100.25','5.50',100.25,true),null);
  assert.equal(validateLoanRepayment('','',0,true),null);
  assert.notEqual(validateLoanRepayment('100.26','',100.25,false),null);
  assert.notEqual(validateLoanRepayment('100','',100.25,true),null);
  assert.notEqual(validateLoanRepayment('','',100.25,false),null);
  const source=readFileSync('src/app/components/LoanPanel.tsx','utf8');
  assert.match(source,/type="text" inputMode="decimal"[^>]*value=\{principalPay\}/);
  assert.match(source,/type="text" inputMode="decimal"[^>]*value=\{interestPay\}/);
});
test('save bar remains above mobile keyboard without shifting on pinch zoom',()=>{
  assert.equal(saveBarInset(800,800,0,1),0);
  assert.equal(saveBarInset(800,500,0,1),300);
  assert.equal(saveBarInset(800,500,50,1),250);
  assert.equal(saveBarInset(800,400,0,2),0);
});
