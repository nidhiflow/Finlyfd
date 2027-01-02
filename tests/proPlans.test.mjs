import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=p=>fs.readFileSync(new URL('../src/app/'+p,import.meta.url),'utf8');
test('annual Pro checkout uses server price and no unconfigured billing cycles',()=>{
 const s=source('screens/SubscriptionsScreen.tsx');assert.match(s,/plan:"Pro",billingCycle:"yearly"/);assert.match(s,/status\?\.enabled/);assert.match(s,/prices\.yearly/);assert.doesNotMatch(s,/setBilling/);assert.match(s,/Paid checkout is not yet enabled/);
});
test('access expiry is checked directly and administrator UI is separate from Pro',()=>{
 const a=source('context/AccessContext.tsx'),s=source('screens/AdminScreen.tsx');assert.match(a,/Date\.parse\(access\.expiresAt\)>now/);assert.match(s,/access\.isAdmin!==true/);assert.match(s,/access\?\.isAdmin===true/);
});
