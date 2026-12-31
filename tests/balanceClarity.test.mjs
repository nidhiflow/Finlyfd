import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {outstandingLoans,repaymentAmount,validateLoanRepayment} from '../src/app/services/loanBalances.ts';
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
test('open loans include principal and accrued interest across periods, with unknown interest explicit',()=>{
  const loans=[{status:'overdue',outstanding:250000,estimatedInterest:12500},{status:'settlement_due',outstanding:0,estimatedInterest:300},{status:'closed',outstanding:0,estimatedInterest:500}];
  assert.deepEqual(outstandingLoans(loans),{count:2,principal:250000,knownInterest:12800,unknownInterestCount:0,estimatedTotal:262800});
  const render=l=>renderToStaticMarkup(React.createElement(CurrentLoanBalance,{loans:l}));
  assert.match(render(loans),/₹2,62,800/);
  const unknown=[...loans,{status:'active',outstanding:100000,estimatedInterest:null}];
  assert.equal(outstandingLoans(unknown).estimatedTotal,null);
  assert.match(render(unknown),/unknown/);assert.doesNotMatch(render(unknown),/Estimated total due today/);
  assert.equal(render([loans[2]]),'');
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
