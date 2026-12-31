import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {calendarCells,calendarDate,dateKey,dateLabel,initialCalendarDate,isAllowedDate,monthAllowed,parseDateKey,yearAllowed} from '../src/app/services/calendarDates.ts';

function component(file){
  const r=buildSync({entryPoints:[file],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic'});
  const mod={exports:{}};new Function('require','module','exports',r.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);return mod.exports;
}
const {CalendarGrid,DateField}=component('src/app/components/CalendarPicker.tsx');
const render=(Component,props)=>renderToStaticMarkup(React.createElement(Component,props));
const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('date-only values preserve the selected calendar day including leap and year boundaries',()=>{
  for(const key of ['2026-12-31','2027-01-01','2028-02-29','1900-03-01','2100-12-31','0001-01-01'])assert.equal(dateKey(parseDateKey(key)),key);
  for(const key of ['2026-02-29','2028-02-30','2026-13-01','2026-01-00','bad','', '0000-01-01'])assert.equal(parseDateKey(key),null);
  assert.equal(dateLabel(parseDateKey('2026-12-31')),'31 Dec 2026');
  assert.equal(calendarCells(2028,1).filter(Boolean).length,29);
  assert.equal(calendarCells(2027,1).filter(Boolean).length,28);
  assert.equal(calendarCells(2026,11).filter(Boolean).at(-1).getDate(),31);
  assert.equal(dateKey(calendarDate(2026,12,1)),'2027-01-01');
});
test('calendar bounds disable unavailable years, months and days and choose a valid initial page',()=>{
  const min='2026-12-15',max='2027-01-15';
  assert.equal(yearAllowed(2025,min,max),false);assert.equal(yearAllowed(2027,min,max),true);assert.equal(yearAllowed(2028,min,max),false);
  assert.equal(monthAllowed(2026,10,min,max),false);assert.equal(monthAllowed(2026,11,min,max),true);
  assert.equal(isAllowedDate(parseDateKey('2026-12-14'),min,max),false);
  assert.equal(isAllowedDate(parseDateKey('2026-12-15'),min,max),true);
  assert.equal(isAllowedDate(parseDateKey('2027-01-16'),min,max),false);
  assert.equal(dateKey(initialCalendarDate(null,min,max,parseDateKey('2025-12-01'))),min);
  assert.equal(dateKey(initialCalendarDate(null,min,max,parseDateKey('2028-12-01'))),max);
});
test('picker is a button not a keyboard date input and calendar exposes direct month/year navigation',()=>{
  const field=render(DateField,{label:'Payment / settlement date',value:'2026-12-31',onChange:()=>{}});
  assert.match(field,/<button[^>]*type="button"[^>]*aria-haspopup="dialog"/);
  assert.match(field,/31 Dec 2026/);
  assert.doesNotMatch(field,/<input/);
  const grid=render(CalendarGrid,{view:parseDateKey('2026-12-31'),selected:parseDateKey('2026-12-31'),min:'2026-12-15',max:'2026-12-31',onView:()=>{},onSelect:()=>{}});
  assert.match(grid,/aria-label="Choose year"/);assert.match(grid,/aria-label="Choose month"/);
  assert.match(grid,/aria-label="14 Dec 2026"[^>]*disabled/);
  assert.match(grid,/aria-label="31 Dec 2026"[^>]*aria-pressed="true"/);
  assert.match(grid,/aria-label="Previous month"[^>]*disabled/);
  assert.match(grid,/aria-label="Next month"[^>]*disabled/);
});
test('all user date-entry fields use the shared picker and existing validation is preserved',()=>{
  const account=source('src/app/screens/AccountsScreen.tsx'),loan=source('src/app/components/LoanPanel.tsx'),goals=source('src/app/screens/GoalsScreen.tsx'),tx=source('src/app/screens/AddTransactionScreen.tsx'),range=source('src/app/components/DateRangePicker.tsx');
  assert.equal((account.match(/<DateField/g)||[]).length,3);
  assert.equal((loan.match(/<DateField/g)||[]).length,1);
  assert.equal((goals.match(/<DateField/g)||[]).length,1);
  assert.match(loan,/isAllowedDate\(paymentDay,repaying.startDate,today\(\)\)/);
  assert.match(tx,/dateOnly date=\{recurEndDate/);
  assert.match(tx,/repeat_end_date:.*setHours\(23,59,59,999\)/);
  assert.match(tx,/<CalendarGrid/);assert.match(range,/<CalendarGrid/);
  const scan=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?scan(dir+'/'+e.name):/\.tsx?$/.test(e.name)?[dir+'/'+e.name]:[]);
  for(const file of scan('src'))assert.doesNotMatch(readFileSync(file,'utf8'),/type=["'](?:date|datetime-local|month|week)["']|\.showPicker\(/,file);
});
