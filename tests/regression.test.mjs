import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getReportRange, moveReportDate, localDateKey, parseLocalDateKey } from '../src/app/utils/reportPeriods.ts';
import { localAuthService as auth } from '../src/app/services/authLocal.ts';
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),clear:()=>data.clear()};};
Object.defineProperty(globalThis,'localStorage',{value:storage()});
Object.defineProperty(globalThis,'sessionStorage',{value:storage()});
const day=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()];
test('monthly range and month navigation never skip February',()=>{
 const r=getReportRange('monthly',new Date(2026,0,31));
 assert.deepEqual(day(r.first),[2026,1,1]);assert.deepEqual(day(r.last),[2026,1,31]);
 assert.deepEqual(day(moveReportDate('monthly',new Date(2026,0,31),1)),[2026,2,1]);
 assert.equal(new Date(r.current.endDate).getHours(),23);
});
test('weekly range follows Monday and compares previous seven days',()=>{
 const r=getReportRange('weekly',new Date(2026,0,4));
 assert.deepEqual(day(r.first),[2025,12,29]);assert.deepEqual(day(r.last),[2026,1,4]);
 assert.deepEqual(day(new Date(r.previous.startDate)),[2025,12,22]);
});
test('annual and custom ranges are inclusive, invalid range rejected',()=>{
 const r=getReportRange('annual',new Date(2024,9,1));assert.deepEqual(day(r.last),[2024,12,31]);
 const c=getReportRange('custom',new Date(),new Date(2026,0,1),new Date(2026,0,3));
 assert.deepEqual(day(new Date(c.previous.startDate)),[2025,12,29]);
 assert.equal(getReportRange('custom',new Date(),new Date(2026,0,3),new Date(2026,0,1)),null);
});
test('MPIN hashes are salted and invalid MPIN is rejected',async()=>{
 await auth.setupMPIN('1234'); const hash=localStorage.getItem('finly_mpin_hash');
 assert.notEqual(hash,'1234');assert.equal(await auth.verifyMPIN('1234'),true);assert.equal(await auth.verifyMPIN('4321'),false);
 await auth.setupMPIN('1234');assert.notEqual(localStorage.getItem('finly_mpin_hash'),hash);
});
test('session is locked across account switches, inactivity and logout',()=>{
 auth.saveSessionEmail('one@example.invalid');auth.updateLastActivity();auth.markUnlocked();
 assert.equal(auth.isUnlocked(),true);assert.equal(auth.isSessionValid(),true);
 localStorage.setItem('finly_last_activity',String(Date.now()-86400001));assert.equal(auth.isSessionValid(),false);
 auth.saveSessionEmail('two@example.invalid');assert.equal(auth.isUnlocked(),false);assert.equal(auth.hasMPIN(),false);
 auth.clearAll();assert.equal(auth.isSessionValid(),false);
});
test('simulated biometric never authenticates',async()=>{
 auth.setBiometricEnabled(true);assert.equal(auth.isBiometricEnabled(),false);assert.equal(await auth.authenticateWithBiometric(),false);
});

test('week start preference and local calendar dates are respected',()=>{
 const r=getReportRange('weekly',new Date(2026,0,4),null,null,0);
 assert.deepEqual(day(r.first),[2026,1,4]);
 assert.equal(localDateKey(new Date(2026,0,31,23,59)),'2026-01-31');
 assert.deepEqual(day(parseLocalDateKey('2026-01-31')),[2026,1,31]);
});

test('quarterly and half-yearly reports use exact calendar periods and previous ranges',()=>{
 const q=getReportRange('quarterly',new Date(2027,0,31));assert.deepEqual(day(q.first),[2027,1,1]);assert.deepEqual(day(q.last),[2027,3,31]);assert.deepEqual(day(new Date(q.previous.startDate)),[2026,10,1]);
 assert.deepEqual(day(moveReportDate('quarterly',new Date(2027,0,31),-1)),[2026,10,1]);
 const h=getReportRange('halfYearly',new Date(2024,7,31));assert.deepEqual(day(h.first),[2024,7,1]);assert.deepEqual(day(h.last),[2024,12,31]);assert.deepEqual(day(new Date(h.previous.startDate)),[2024,1,1]);
 assert.deepEqual(day(moveReportDate('halfYearly',new Date(2024,7,31),1)),[2025,1,1]);
});
