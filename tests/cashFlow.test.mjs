import test from 'node:test';
import assert from 'node:assert/strict';
import {periodCashFlow,isAllocationCategory} from '../src/app/services/cashFlow.ts';
test('savings are calculated once and investment transfers only affect unallocated cash',()=>{
  const txs=[{type:'income',amount:100000},{type:'expense',amount:40000},{type:'transfer',amount:15000,original:{investment_direction:'in'}},{type:'transfer',amount:10000,original:{investment_direction:'in'}},{type:'transfer',amount:2000}];
  assert.deepEqual(periodCashFlow(txs),{income:100000,expense:40000,savings:60000,legacyAllocated:0,invested:25000,withdrawn:0,balance:35000});
  assert.deepEqual(periodCashFlow([...txs,{type:'transfer',amount:500,original:{investment_direction:'out'}},{type:'savings',amount:250},{type:'transfer',amount:5000,original:{loan_event:'disbursement'}},{type:'expense',amount:100,original:{loan_event:'interest'}}]),{income:100000,expense:40100,savings:59900,legacyAllocated:250,invested:25000,withdrawn:500,balance:35150});
  assert.equal(periodCashFlow([{type:'expense',amount:12.34}]).savings,-12.34);
});
test('new built-in asset allocations go to Transfer; insurance and fees remain expenses',()=>{
  assert.equal(isAllocationCategory('invest','iv7'),true);
  assert.equal(isAllocationCategory('savings','sv1'),true);
  assert.equal(isAllocationCategory('invest','custom-asset'),true);
  assert.equal(isAllocationCategory('invest','iv4'),false);
  assert.equal(isAllocationCategory('invest','iv12'),false);
});
