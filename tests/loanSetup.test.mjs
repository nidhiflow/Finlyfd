import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('loan inputs are inline in account creation, and standard payment options are single-select',()=>{
  const account=readFileSync(new URL('../src/app/screens/AccountsScreen.tsx',import.meta.url),'utf8');
  const transaction=readFileSync(new URL('../src/app/screens/AddTransactionScreen.tsx',import.meta.url),'utf8');
  const panel=readFileSync(new URL('../src/app/components/LoanPanel.tsx',import.meta.url),'utf8');
  const modal=account.slice(account.indexOf('export function AccountModal'),account.indexOf('function FilterSheet'));
  for(const label of ['Loan amount','Annual interest rate','Loan received date','Maturity date','Outstanding principal','Receive into account'])assert.ok(modal.includes(label));
  assert.ok(modal.includes('newLoan&&l'));
  assert.ok(modal.includes('!newLoan&&<div><label htmlFor="opening-balance"'));
  assert.ok(account.includes('loansAPI.create(loanPayload(form))'));
  assert.ok(transaction.includes('loansAPI.create(loanPayload(form))'));
  assert.ok(transaction.includes('type="radio" name="transaction-payment-method"'));
  assert.doesNotMatch(transaction,/Not specified/);
  assert.doesNotMatch(panel,/Not specified/);
});
