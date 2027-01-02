import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {paymentMethodForAccount} from '../src/app/services/paymentMethods.ts';
import {dashboardBalance} from '../src/app/services/cashFlow.ts';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
test('compatible transaction payment method survives source change; incompatible and retired options clear',()=>{
 assert.equal(paymentMethodForAccount('upi','savings',['upi','cash']),'upi');
 assert.equal(paymentMethodForAccount('upi','salary',['netbanking']),'');
 assert.equal(paymentMethodForAccount('cash','investment',['cash','cheque']),'cash');
 assert.equal(paymentMethodForAccount('other','bank',['other']),'');
 assert.equal(paymentMethodForAccount('upi','digital',['upi']),'');
});
test('recurring creation is discoverable, premium gated and returned to management after save',()=>{
 const entry=read('app/screens/AddTransactionScreen.tsx'),list=read('app/screens/RecurringTransactionsScreen.tsx');
 assert.match(list,/Add recurring transaction/);
 assert.match(list,/createRecurring:true/);
 assert.match(entry,/createRecurring === true && hasPremium/);
 assert.match(entry,/aria-pressed=\{recurring\} onClick=\{toggleRecurring\}/);
 assert.match(entry,/checkPremium\("Recurring Transactions"/);
 assert.match(entry,/Loan repayments and split receipts cannot repeat/);
 assert.match(entry,/is_recurring: recurring/);
 assert.match(entry,/repeat_end_date: recurring/);
 assert.match(entry,/createRecurring && recurring \? "\/dashboard\/recurring"/);
});
test('production OTP copy and alternate origin do not advertise demo verification or loosen CORS',()=>{
 for(const s of ['Login','Signup'])assert.doesNotMatch(read('app/screens/auth/'+s+'Screen.tsx'),/Use any 6-digit code|123456/);
 const main=read('main.tsx');
 assert.match(main,/window.location.hostname === 'finlyfd.onrender.com'/);
 assert.match(main,/window.location.replace\('https:\/\/nidhiflow.in' \+ window.location.pathname/);
 assert.ok(main.indexOf('window.location.replace')<main.indexOf('warmUpBackend();'));
});
test('ledger and dashboard withhold empty totals while loading',()=>{
 const ledger=read('app/screens/TransactionsScreen.tsx'),home=read('app/screens/DashboardScreen.tsx');
 assert.match(ledger,/isLoading\?<FinlySkeleton[^\n]+Loading ledger totals/);
 assert.match(ledger,/loadError\?<p role="alert"/);
 assert.match(home,/checklistLoaded && !gettingStartedDismissed/);
 assert.match(home,/isLoading\?<LoadingRows label="Loading accounts"/);
});
test('cash flow plus prior liquid balance is not the same as actual closing bank cash after card settlement',()=>{
 const cash={income:0,expense:0,investment:0,balance:0,loans:{proceeds:0,principal:0,interest:0}};
 assert.equal(dashboardBalance(cash,false,10000),0);
 assert.equal(dashboardBalance(cash,true,10000),10000);
 assert.notEqual(dashboardBalance(cash,true,10000),7999.65);
 assert.match(read('app/components/MonthlyBalancePanel.tsx'),/Bank &amp; cash at month-end/);
});
