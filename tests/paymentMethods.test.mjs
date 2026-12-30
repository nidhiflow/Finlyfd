import test from 'node:test';
import assert from 'node:assert/strict';
import {availablePaymentMethods,isLegacyDigitalAccount,paymentMethodLabel,isPaymentMethod,suggestedPaymentMethods} from '../src/app/services/paymentMethods.ts';
test('payment method is separate from account type and explicit preferences take priority',()=>{
  assert.equal(isLegacyDigitalAccount('wallet'),true);
  assert.equal(isLegacyDigitalAccount('UPI'),true);
  assert.equal(isLegacyDigitalAccount('salary'),false);
  assert.deepEqual(suggestedPaymentMethods('wallet'),[]);
  assert.ok(suggestedPaymentMethods('salary').includes('upi'));
  assert.ok(suggestedPaymentMethods('salary').includes('netbanking'));
  assert.deepEqual(availablePaymentMethods('salary',['netbanking']),['netbanking']);
  assert.deepEqual(availablePaymentMethods('salary',[]),[]);
  assert.deepEqual(availablePaymentMethods('cash',null),['cash']);
  assert.equal(paymentMethodLabel('upi'),'UPI');
  assert.equal(isPaymentMethod('wallet'),false);
});
