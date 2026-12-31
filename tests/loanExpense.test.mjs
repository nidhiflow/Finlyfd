import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestsLoanRepayment, repaymentSplit, indianDay} from '../src/app/services/loanExpense.ts';
import {readFileSync} from 'node:fs';
test('loan category prompts explicit linking and correct principal/interest split',()=>{
  assert.equal(suggestsLoanRepayment('loans-out','Loans & Credits'),true);
  assert.equal(suggestsLoanRepayment('transport','Transport'),false);
  assert.deepEqual(repaymentSplit('200000','',600000),{error:null,principal:200000,interest:0});
  assert.deepEqual(repaymentSplit('10000','1500',600000),{error:null,principal:8500,interest:1500});
  assert.ok(repaymentSplit('20000','21000',600000).error);
  assert.ok(repaymentSplit('600001','',600000).error);
  assert.equal(indianDay(new Date('2026-12-31T20:00:00Z')),'2027-01-01');
});
test('expense UI uses the repayment endpoint or in-place linking, not an additional expense',()=>{
  const source=readFileSync(new URL('../src/app/screens/AddTransactionScreen.tsx',import.meta.url),'utf8');
  assert.match(source,/if\(linkedLoan&&split\)/);
  assert.match(source,/loansAPI.linkExpense\(linkedLoan.id/);
  assert.match(source,/else await loansAPI.repay\(linkedLoan.id/);
  assert.match(source,/Ordinary expense \(not a tracked loan\)/);
  assert.match(source,/No additional bank debit/);
});
