import test from 'node:test';
import assert from 'node:assert/strict';
import {availablePaymentMethods,isLegacyDigitalAccount,paymentMethodLabel,isPaymentMethod,suggestedPaymentMethods} from '../src/app/services/paymentMethods.ts';
test('payment method is separate from account type and standard methods are available regardless of legacy preferences',()=>{
  assert.equal(isLegacyDigitalAccount('wallet'),true);
  assert.equal(isLegacyDigitalAccount('UPI'),true);
  assert.equal(isLegacyDigitalAccount('salary'),false);
  assert.deepEqual(suggestedPaymentMethods('wallet'),[]);
  assert.ok(suggestedPaymentMethods('salary').includes('upi'));
  assert.ok(suggestedPaymentMethods('salary').includes('netbanking'));
  assert.deepEqual(availablePaymentMethods('salary',['netbanking','other']),['upi','netbanking','cheque','cash']);
  assert.deepEqual(availablePaymentMethods('salary',[]),['upi','netbanking','cheque','cash']);
  assert.deepEqual(availablePaymentMethods('cash',null),['upi','netbanking','cheque','cash']);
  assert.deepEqual(availablePaymentMethods('wallet',['other']),[]);
  assert.equal(paymentMethodLabel('other'),'Other');
  assert.equal(paymentMethodLabel('card'),'Card');
  assert.equal(paymentMethodLabel('upi'),'UPI');
  assert.equal(isPaymentMethod('wallet'),false);
});
