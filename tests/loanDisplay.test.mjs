import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { carryForwardAmount, carryForwardAccounts, carryMonthName } from '../src/app/services/carryForward.ts';
import { dashboardBalance } from '../src/app/services/cashFlow.ts';

function component(file) {
  const result = buildSync({entryPoints:[file],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic'});
  const mod = {exports:{}};
  new Function('require','module','exports',result.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);
  return mod.exports;
}
const {LoanSummary,loanDate}=component('src/app/components/LoanSummary.tsx');
const {MonthlyBalancePanel}=component('src/app/components/MonthlyBalancePanel.tsx');
const sampleLoan={id:'test-loan',name:'Canara GoldLoan-7862 long loan name for narrow mobile screens',bankName:'Canara Bank',kind:'Gold',reference:'7862',principal:250000,opening:250000,principalPaid:42000,outstanding:208000,annualRate:null,estimatedInterest:null,interestPaid:3000,receivedDate:'2026-12-31',startDate:'2026-12-31',dueDate:'2027-12-31',closedAt:null,status:'active',lastRepayment:null,history:[]};
const fmt=n=>'₹'+n.toLocaleString('en-IN');
const renderLoan=(l=sampleLoan,visible=true)=>renderToStaticMarkup(React.createElement(LoanSummary,{loan:l,visible,money:visible?fmt:()=>'₹ ••••'}));
const sampleMonth={month:'2027-01',nextMonth:'2027-02',enabled:false,canSetAutomatic:true,automatic:false,liquidOpening:676450,accounts:[
  {id:'bank',name:'Salary bank',type:'salary',opening:650000},
  {id:'cash',name:'Cash',type:'cash',opening:26450},
  {id:'investment',name:'Investments',type:'investment',opening:100000},
  {id:'loan',name:'Gold loan',type:'loan',opening:-50000},
]};
const renderMonth=data=>renderToStaticMarkup(React.createElement(MonthlyBalancePanel,{data,pending:false,onChange:()=>{}}));

test('loan screenshot values are readable, masked reference and responsive date fields have explicit theme colours',()=>{
  const html=renderLoan();
  for(const value of ['Canara Bank','••••7862','₹2,08,000','₹2,50,000','₹42,000','₹3,000','31 Dec 2026','31 Dec 2027','17%','Not set'])assert.ok(html.includes(value),value);
  assert.match(html,/<h3 class="[^"]*text-\[var\(--ink\)\][^"]*"/);
  assert.match(html,/class="[^"]*grid-cols-2[^"]*"/);
  assert.match(html,/\[overflow-wrap:anywhere\]/);
  assert.equal(loanDate('2027-12-31'),'31 Dec 2027');
  assert.equal(loanDate(null),'Not set');
});
test('privacy toggle masks every loan amount and paid progress; closed and overdue statuses are retained',()=>{
  const hidden=renderLoan(sampleLoan,false);
  assert.doesNotMatch(hidden,/₹2,08,000|₹2,50,000|₹42,000|₹3,000|aria-valuenow/);
  const closed=renderLoan({...sampleLoan,status:'closed',closedAt:'2027-03-01',outstanding:0,principalPaid:250000});
  assert.match(closed,/Closed on/);assert.match(closed,/1 Mar 2027/);
  assert.match(renderLoan({...sampleLoan,status:'overdue',annualRate:9.7,estimatedInterest:1200}),/Estimated unpaid interest/);
});
test('carry forward shows exact prior liquid amount, year boundary, and excludes investments and debts',()=>{
  assert.equal(carryMonthName('2027-01',-1),'Dec 2026');
  assert.deepEqual(carryForwardAccounts(sampleMonth).map(a=>a.id),['bank','cash']);
  assert.equal(carryForwardAmount(sampleMonth),676450);
  assert.equal(carryForwardAmount({...sampleMonth,liquidOpening:undefined}),676450);
  assert.equal(carryForwardAmount({...sampleMonth,liquidOpening:0}),0);
  assert.equal(carryForwardAmount(null),0);
  const flow={income:100000,expense:20000,investment:60000,balance:20000,loans:{proceeds:0,principal:0,interest:0}};
  assert.equal(dashboardBalance(flow,false,carryForwardAmount(sampleMonth)),20000);
  assert.equal(dashboardBalance(flow,true,carryForwardAmount(sampleMonth)),696450);
});
test('default carry forward card has one switch, explicit amount even when off, and no extra reconciliation figures',()=>{
  for(const enabled of [false,true]){
    const html=renderMonth({...sampleMonth,enabled});
    assert.equal((html.match(/role="switch"/g)||[]).length,1);
    assert.match(html,/Bank &amp; cash from Dec 2026/);
    assert.match(html,/₹6,76,450\.00/);
    assert.ok(html.includes(enabled?"Included in this month":"Not included in this month"));
    assert.doesNotMatch(html,/All recorded accounts|Account movement|Opening balance|New account openings|Salary bank/);
    assert.match(html,/aria-expanded="false"/);
  }
  const negative=renderMonth({...sampleMonth,liquidOpening:-250});
  assert.match(negative,/-₹250\.00/);
});
test('loan text tokens have WCAG AA contrast against their dark and light card backgrounds',()=>{
  const css=readFileSync('src/styles/theme.css','utf8');
  const rgb=hex=>hex.match(/[0-9a-f]{2}/gi).map(c=>{const v=parseInt(c,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  const lum=hex=>rgb(hex).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  for(const marker of [':root, .dark-mode {','.light-mode {']){
    const block=css.slice(css.indexOf(marker)).split('}')[0];
    const token=name=>block.match(new RegExp('--'+name+': *(#[0-9A-Fa-f]{6})'))?.[1];
    for(const fg of ['ink','ink-muted'])for(const bg of ['surface','bg-deep','surface-raised']){
      const [a,b]=[lum(token(fg)),lum(token(bg))].sort((x,y)=>y-x);
      assert.ok((a+.05)/(b+.05)>=4.5,marker+' '+fg+' on '+bg);
    }
  }
});
