import test from 'node:test';
import assert from 'node:assert/strict';
import {splitPayment} from '../src/app/services/loanPayment.ts';
import {financialTip} from '../src/app/services/financialTip.ts';
test('EMI never assumes missing interest; prepayments, interest and fees are exact',()=>{
  assert.ok(splitPayment('15000','','',600000,'emi').error);
  assert.deepEqual(splitPayment('15100','5000','100',600000,'emi'),{principal:10000,interest:5000,fees:100,error:null});
  assert.equal(splitPayment('200000','','',600000,'prepayment').principal,200000);
  assert.equal(splitPayment('5000','','',600000,'interest_only').principal,0);
  assert.ok(splitPayment('100','200','0',600000,'emi').error);
});
test('financial insight uses actual investment change; no fabricated percentage for zero baseline',()=>{
  const a={income:100000,expense:20000,investment:10800,balance:69200};
  assert.match(financialTip('Prem',a,{...a,investment:10000},null,'month'),/8%/);
  assert.doesNotMatch(financialTip('Prem',a,{...a,investment:0},null,'month'),/%/);
});
