import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cashFlowView,dashboardBalance,ledgerCashFlow,periodCashFlow,loanCashFlowFromEntries,matchesLedgerType,isLedgerInvestment} from '../src/app/services/cashFlow.ts';

test('dashboard screenshot: include borrowing and principal while keeping earned income intact',()=>{
  const entries=[
    {type:'income',amount:100000},
    {type:'expense',amount:5265},
    {type:'expense',amount:5000,original:{allocation_kind:'savings'}},
    {type:'expense',amount:101000,original:{allocation_kind:'investment'}},
    {type:'transfer',amount:250000,original:{loan_event:'disbursement'}},
    {type:'transfer',amount:25000,original:{loan_event:'principal'}},
  ];
  const earned=periodCashFlow(entries);
  assert.equal(earned.income,100000);assert.equal(earned.expense,5265);
  const expected={income:350000,expense:30265,investment:106000,balance:213735};
  assert.deepEqual(ledgerCashFlow(entries),expected);
  const dashboard=cashFlowView(earned,loanCashFlowFromEntries(entries));
  assert.deepEqual(dashboard,{...expected,loans:{proceeds:250000,principal:25000,interest:0}});
  assert.equal(dashboardBalance(dashboard,false,676450),213735);
  assert.equal(dashboardBalance(dashboard,true,676450),890185);
  assert.equal(matchesLedgerType(entries[4],'income'),true);
  assert.equal(matchesLedgerType(entries[5],'expense'),true);
  assert.equal(isLedgerInvestment(entries[4]),false);
});
test('gold loan proceeds fund real expenses; principal and interest counted exactly once',()=>{
  const entries=[{type:'transfer',amount:300000,original:{loan_event:'disbursement'}},{type:'expense',amount:40000},{type:'transfer',amount:100000,original:{loan_event:'principal'}},{type:'expense',amount:2500,original:{loan_event:'interest'}}];
  assert.deepEqual(ledgerCashFlow(entries),{income:300000,expense:142500,investment:0,balance:157500});
  const server={income:300000,expense:142500,investment:0,balance:157500,loans:{proceeds:300000,principal:100000,interest:2500}};
  assert.deepEqual(cashFlowView({...periodCashFlow(entries),cashFlow:server},loanCashFlowFromEntries(entries)),server);
});
test('dashboard contains only the requested four main figures and one compact carry toggle',()=>{
  const dash=readFileSync(new URL('../src/app/screens/DashboardScreen.tsx',import.meta.url),'utf8');
  const panel=readFileSync(new URL('../src/app/components/MonthlyBalancePanel.tsx',import.meta.url),'utf8');
  const hero=dash.slice(dash.indexOf('Start Here Hero Card'),dash.indexOf('        </motion.div>',dash.indexOf('Start Here Hero Card')));
  assert.match(hero,/"Bank & cash \(month-end\)":"Balance"/);
  for(const label of ['Income','Expense','Investment'])assert.ok(hero.includes('"'+label+'"'));
  assert.doesNotMatch(hero,/Savings allocated|Remaining income|Total deductions|Investment withdrawals/);
  assert.match(dash,/<CurrentLoanBalance/);
  assert.match(readFileSync(new URL("../src/app/components/CurrentLoanBalance.tsx",import.meta.url),"utf8"),/Outstanding principal today/);
  assert.match(panel,/useState\(false\)/);
  assert.match(panel,/\{expanded&&<div/);
  assert.match(panel,/role="switch"/);
});
