import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {availablePaymentMethods,isLegacyDigitalAccount,paymentMethodLabel,isPaymentMethod,suggestedPaymentMethods,toggleAccountPaymentMethod,accountPaymentMethodsForType} from '../src/app/services/paymentMethods.ts';

const all=['upi','netbanking','cheque','cash'];
test('standard payment methods are separate from account type and respect saved choices',()=>{
  assert.equal(isLegacyDigitalAccount('wallet'),true);
  assert.equal(isLegacyDigitalAccount('UPI'),true);
  assert.equal(isLegacyDigitalAccount('salary'),false);
  assert.deepEqual(suggestedPaymentMethods('wallet'),[]);
  assert.deepEqual(suggestedPaymentMethods('salary'),all);
  assert.deepEqual(availablePaymentMethods('salary',['netbanking','other']),['netbanking']);
  assert.deepEqual(availablePaymentMethods('salary',['cash','upi']),['upi','cash']);
  assert.deepEqual(availablePaymentMethods('cash',['cash']),['cash']);
  assert.deepEqual(availablePaymentMethods('savings',[]),all);
  assert.deepEqual(availablePaymentMethods('salary',['card','other']),all);
  assert.deepEqual(availablePaymentMethods('cash',null),all);
  assert.deepEqual(availablePaymentMethods('wallet',['other']),[]);
  assert.equal(paymentMethodLabel('other'),'Other');
  assert.equal(paymentMethodLabel('card'),'Card');
  assert.equal(paymentMethodLabel('upi'),'UPI');
  assert.equal(isPaymentMethod('wallet'),false);
});

test('multiple account toggles are independent; same type or another bank type preserves selection',()=>{
  let selected=all;
  selected=toggleAccountPaymentMethod('savings',selected,'cash');
  selected=toggleAccountPaymentMethod('savings',selected,'cheque');
  assert.deepEqual(selected,['upi','netbanking']);
  selected=toggleAccountPaymentMethod('savings',selected,'cash');
  assert.deepEqual(selected,['upi','netbanking','cash']);
  assert.deepEqual(accountPaymentMethodsForType('savings','savings',selected),selected);
  assert.deepEqual(accountPaymentMethodsForType('savings','salary',selected),selected);
  assert.deepEqual(accountPaymentMethodsForType('salary','wallet',selected),[]);
  assert.deepEqual(accountPaymentMethodsForType('wallet','salary',[]),all);
  assert.deepEqual(toggleAccountPaymentMethod('salary',[], 'upi'),['upi']);
  assert.deepEqual(toggleAccountPaymentMethod('salary',['upi'],'upi'),[]);
  assert.deepEqual(toggleAccountPaymentMethod('salary',selected,'other'),selected);
});

function component(file){
  const r=buildSync({entryPoints:[file],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic'});
  const mod={exports:{}};new Function('require','module','exports',r.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);return mod.exports;
}
const {AccountPaymentMethods}=component('src/app/components/AccountPaymentMethods.tsx');
const getButtons=element=>{
  const children=Array.isArray(element?.props?.children)?element.props.children:[element?.props?.children];
  return element?.type==='button'?[element]:children.flat(Infinity).filter(c=>c&&typeof c==='object').flatMap(getButtons);
};
test('account method buttons really invoke state callbacks and render accurate pressed state for create/edit',()=>{
  let selected=all;
  const props={type:'salary',accent:'#22C55E',onChange:next=>{selected=next;}};
  let view=()=>AccountPaymentMethods({...props,selected});
  let buttons=getButtons(view());
  assert.equal(buttons.length,4);
  for(const b of buttons)assert.equal(b.props['aria-pressed'],true);
  buttons[2].props.onClick(); // Disable cheque
  buttons=getButtons(view());
  assert.deepEqual(selected,['upi','netbanking','cash']);
  assert.equal(buttons[2].props['aria-pressed'],false);
  buttons[3].props.onClick();
  assert.deepEqual(selected,['upi','netbanking']);
  let html=renderToStaticMarkup(React.createElement(AccountPaymentMethods,{...props,selected}));
  assert.equal((html.match(/aria-pressed="true"/g)||[]).length,2);
  assert.equal((html.match(/aria-pressed="false"/g)||[]).length,2);
  for(const label of ['UPI','Net banking','Cheque','Cash'])assert.ok(html.includes(label));
  assert.doesNotMatch(html,/>Other<|>Card</);
  // Simulate edit after loading saved methods from an API response.
  selected=availablePaymentMethods('salary',['upi','cash']);
  buttons=getButtons(view());
  assert.deepEqual(buttons.map(b=>b.props['aria-pressed']),[true,false,false,true]);
  buttons[1].props.onClick();
  assert.deepEqual(selected,['upi','netbanking','cash']);
  assert.equal(AccountPaymentMethods({...props,type:'wallet',selected}),null);
});

test('account form saves choices, shows saved chips and validates empty selection; transaction and loan repayment honor them',()=>{
  const account=readFileSync('src/app/screens/AccountsScreen.tsx','utf8');
  const transaction=readFileSync('src/app/screens/AddTransactionScreen.tsx','utf8');
  const loans=readFileSync('src/app/components/LoanPanel.tsx','utf8');
  assert.match(account,/<AccountPaymentMethods type=\{form.type\} selected=\{form.paymentModes\}/);
  assert.match(account,/!form.paymentModes.length\)e.paymentModes="Select at least one payment method"/);
  assert.equal((account.match(/payment_modes: form.paymentModes/g)||[]).length,2);
  assert.match(account,/paymentModes: availablePaymentMethods\(editAccount.type,/);
  assert.match(account,/availablePaymentMethods\(account.type,account.hasConfiguredModes/);
  assert.match(transaction,/availablePaymentMethods\(selectedAcc.type,selectedAcc.paymentModes\)/);
  assert.match(transaction,/availablePaymentMethods\(draftAccount.type,draftAccount.paymentModes\)/);
  assert.match(transaction,/type="radio" name="transaction-payment-method"/);
  assert.match(transaction,/payment_modes:form.paymentModes/);
  assert.match(transaction,/Previously recorded payment method/);
  assert.match(loans,/availablePaymentMethods\(selectedFunding.type,selectedFunding.hasConfiguredModes/);
});
