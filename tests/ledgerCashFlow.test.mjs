import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ledgerCashFlow,isLedgerInvestment,matchesLedgerType} from '../src/app/services/cashFlow.ts';

test('ledger combines savings and investments without changing the balance',()=>{
  const rows=[
    {type:'income',amount:100000},
    {type:'expense',amount:5265},
    {type:'expense',amount:5000,original:{allocation_kind:'savings'}},
    {type:'expense',amount:100000,original:{allocation_kind:'investment'}},
    {type:'transfer',amount:1000,original:{investment_direction:'in'}},
  ];
  assert.deepEqual(ledgerCashFlow(rows),{income:100000,expense:5265,investment:106000,balance:-11265});
  for(const row of rows.slice(2))assert.equal(matchesLedgerType(row,'investment'),true);
  assert.equal(matchesLedgerType(rows[2],'expense'),false);
  assert.equal(matchesLedgerType(rows[1],'expense'),true);
});
test('net investment withdrawals, bank transfers and interest reconcile to the paise',()=>{
  const rows=[
    {type:'income',amount:100000},
    {type:'expense',amount:20000.25},
    {type:'savings',amount:20000,original:{category_id:'savings'}},
    {type:'expense',amount:40000,original:{category_id:'invest',subcategory_id:'iv9'}},
    {type:'transfer',amount:10000,original:{investment_direction:'out'}},
    {type:'transfer',amount:1000},
    {type:'expense',amount:125.50,original:{loan_event:'interest'}},
    {type:'transfer',amount:25000,original:{loan_event:'principal'}},
  ];
  assert.deepEqual(ledgerCashFlow(rows),{income:100000,expense:20125.75,investment:50000,balance:29874.25});
  assert.equal(isLedgerInvestment(rows[4]),true);
  assert.equal(isLedgerInvestment(rows[5]),false);
  assert.equal(isLedgerInvestment(rows[7]),false);
  assert.deepEqual(ledgerCashFlow([{type:'transfer',amount:1250,original:{investment_direction:'out'}}]),{income:0,expense:0,investment:-1250,balance:1250});
});
test('ordinary insurance and investment fees remain expenses',()=>{
  const rows=[{type:'expense',amount:2500,original:{category_id:'invest',subcategory_id:'iv4'}},{type:'expense',amount:500,original:{category_id:'invest',subcategory_id:'iv12'}}];
  assert.deepEqual(ledgerCashFlow(rows),{income:0,expense:3000,investment:0,balance:-3000});
  assert.ok(rows.every(row=>!isLedgerInvestment(row)));
});
test('all ledger views share exactly four responsive metrics, without cramped date headers',()=>{
  const source=readFileSync(new URL('../src/app/screens/TransactionsScreen.tsx',import.meta.url),'utf8');
  const component=source.slice(source.indexOf('function LedgerMetrics'),source.indexOf('// ─── Transaction Row'));
  assert.deepEqual([...component.matchAll(/label: "([^"]+)"/g)].map(m=>m[1]),['Income','Expense','Investment','Balance']);
  assert.match(component,/grid grid-cols-4/);
  assert.match(component,/min-w-0/);
  assert.match(component,/overflow-wrap:anywhere/);
  assert.equal((source.match(/<LedgerMetrics summary=/g)||[]).length,4);
  assert.equal((source.match(/aria-expanded=\{isOpen\}/g)||[]).length,2);
  assert.doesNotMatch(source,/Unallocated|Deductions|Floating Add Button|label: "Savings"/);
});
