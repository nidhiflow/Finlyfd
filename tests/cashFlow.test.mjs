import test from 'node:test';
import assert from 'node:assert/strict';
import {periodCashFlow,isAllocationCategory} from '../src/app/services/cashFlow.ts';
test('100k income minus 20k transport, 20k savings and 40k gold leaves 20k',()=>{
  const txs=[{type:'income',amount:100000},{type:'expense',amount:20000},{type:'expense',amount:20000,original:{allocation_kind:'savings'}},{type:'expense',amount:40000,original:{allocation_kind:'investment'}}];
  assert.deepEqual(periodCashFlow(txs),{income:100000,expense:20000,savings:20000,invested:40000,withdrawn:0,directInvested:40000,transferredInvested:0,totalOutflow:80000,legacyAllocated:60000,balance:20000});
});
test('investment transfers, withdrawals, legacy allocations and loan interest reconcile',()=>{
  const txs=[{type:'income',amount:100000},{type:'expense',amount:40000},{type:'transfer',amount:15000,original:{investment_direction:'in'}},{type:'transfer',amount:10000,original:{investment_direction:'in'}},{type:'transfer',amount:2000}];
  assert.deepEqual(periodCashFlow(txs),{income:100000,expense:40000,savings:0,invested:25000,withdrawn:0,directInvested:0,transferredInvested:25000,totalOutflow:65000,legacyAllocated:0,balance:35000});
  assert.deepEqual(periodCashFlow([...txs,{type:'transfer',amount:500,original:{investment_direction:'out'}},{type:'savings',amount:250},{type:'transfer',amount:5000,original:{loan_event:'disbursement'}},{type:'expense',amount:100,original:{loan_event:'interest'}}]),{income:100000,expense:40100,savings:250,invested:25000,withdrawn:500,directInvested:0,transferredInvested:25000,totalOutflow:65350,legacyAllocated:250,balance:35150});
  assert.equal(periodCashFlow([{type:'expense',amount:12.34}]).balance,-12.34);
});
test('asset allocations and explicit savings are separate from insurance costs and fees',()=>{
  assert.equal(isAllocationCategory('invest','iv7'),true);
  assert.equal(isAllocationCategory('savings','sv1'),true);
  assert.equal(isAllocationCategory('invest','custom-asset'),true);
  assert.equal(isAllocationCategory('invest','iv4'),false);
  assert.equal(isAllocationCategory('invest','iv12'),false);
});
import {readFileSync} from 'node:fs';
test('transaction entry keeps compact single-selection payment buttons and a fixed save action',()=>{
  const form=readFileSync(new URL('../src/app/screens/AddTransactionScreen.tsx',import.meta.url),'utf8');
  const layout=readFileSync(new URL('../src/app/layouts/MainLayout.tsx',import.meta.url),'utf8');
  assert.match(form,/grid grid-cols-4 gap-1\.5/);
  assert.match(form,/min-h-\[44px\]/);
  assert.match(form,/type="radio" name="transaction-payment-method"/);
  const saveBar=readFileSync(new URL("../src/app/components/TransactionSaveBar.tsx",import.meta.url),"utf8");
  assert.match(form,/<TransactionSaveBar/);
  assert.match(saveBar,/fixed bottom-0 left-0 right-0 z-40/);
  assert.match(saveBar,/createPortal/);
  assert.match(saveBar,/visualViewport/);
  assert.match(form,/paddingBottom: "calc\(68px \+ env\(safe-area-inset-bottom\)\)"/);
  assert.match(form,/<TransactionCategoryPicker/);
  assert.doesNotMatch(form,/showCategoryPicker|showSubSheet/);
  assert.match(layout,/!isTransactionEntry&&<div className="fixed bottom-0/);
  assert.doesNotMatch(form,/Use Transfer for savings and investments/);
});
