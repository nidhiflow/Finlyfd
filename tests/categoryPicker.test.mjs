import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { categorySelection } from '../src/app/services/categorySelection.ts';

const result=buildSync({entryPoints:['src/app/components/TransactionCategoryPicker.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic'});
const mod={exports:{}};
new Function('require','module','exports',result.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);
const {TransactionCategoryPicker}=mod.exports;
const cats=[
  {id:'food',name:'Food & Dining',emoji:'🍽️',type:'expense',color:'#FF6B35',subs:[{id:'fd1',name:'Breakfast',emoji:'🍳'},{id:'fd4',name:'Coffee & Tea',emoji:'☕'}]},
  {id:'transport',name:'Transport',emoji:'🚗',type:'expense',color:'#4895EF',subs:[{id:'t1',name:'Petrol',emoji:'⛽'}]},
  {id:'provisions',name:'Home Provisions',emoji:'🛒',type:'expense',color:'#D4A24C',subs:[]},
  {id:'custom',name:'A long custom category with multiple words',emoji:'📂',type:'expense',color:'#D4A24C',subs:[]}
];
const props={categories:cats,categoryId:null,subId:null,pinnedIds:['food'],accent:'#E2725B',onCategory:()=>{},onSubcategory:()=>{},onClear:()=>{},onNewCategory:()=>{},onPin:()=>{},onNewSubcategory:()=>{}};
const render=(extra={})=>renderToStaticMarkup(React.createElement(TransactionCategoryPicker,{...props,...extra}));

test('categories are directly available in a native horizontal scrolling row, including pinned and custom categories',()=>{
  const html=render();
  assert.match(html,/role="group" aria-label="Categories"[^>]*overflow-x-auto/);
  assert.match(html,/aria-label="Scroll categories left"/);
  assert.match(html,/aria-label="Scroll categories right"/);
  for(const cat of cats) assert.ok(html.includes('aria-label="'+cat.name.replaceAll('&','&amp;')+'"'));
  assert.match(html,/aria-label="Unpin Food &amp; Dining" aria-pressed="true"/);
  assert.match(html,/aria-label="Create a new category"/);
  assert.doesNotMatch(html,/aria-label="Subcategories"|role="dialog"|<select/);
});
test('only selected category subcategories show inline and the selected category and subcategory remain highlighted',()=>{
  const food=render({categoryId:'food',subId:'fd4'});
  assert.match(food,/role="group" aria-label="Subcategories"[^>]*overflow-x-auto/);
  assert.match(food,/aria-label="Food &amp; Dining" aria-pressed="true"/);
  assert.match(food,/aria-label="Coffee &amp; Tea"[^>]*data-selected="true"|data-selected="true" aria-pressed="true" aria-label="Coffee &amp; Tea"/);
  assert.match(food,/aria-label="Breakfast"/);
  assert.doesNotMatch(food,/aria-label="Petrol"|role="dialog"|<select/);
  const transport=render({categoryId:'transport',subId:null});
  assert.match(transport,/aria-label="Transport" aria-pressed="true"/);
  assert.match(transport,/aria-label="Petrol"/);
  assert.doesNotMatch(transport,/aria-label="Coffee &amp; Tea"/);
  assert.match(transport,/aria-label="Create a new subcategory"/);
  const empty=render({categoryId:'custom'});
  assert.match(empty,/aria-label="Create a new subcategory"/);
  assert.doesNotMatch(empty,/aria-label="Coffee &amp; Tea"|aria-label="Petrol"/);
});
test('income categories show the same native selector with only income subcategories',()=>{
  const salary={id:'salary',name:'Salary',emoji:'💰',type:'income',color:'#6FBE9B',subs:[{id:'monthly',name:'Monthly salary',emoji:'💵'}]};
  const html=render({categories:[salary],categoryId:'salary',subId:'monthly',accent:'#6FBE9B'});
  assert.match(html,/aria-label="Salary" aria-pressed="true"/);
  assert.match(html,/aria-pressed="true" aria-label="Monthly salary"/);
  assert.doesNotMatch(html,/Food &amp; Dining|Transport|<select/);
});
test('switching categories clears the previous subcategory while reselecting keeps it',()=>{
  assert.deepEqual(categorySelection('food','fd4','food'),{categoryId:'food',subId:'fd4'});
  assert.deepEqual(categorySelection('food','fd4','transport'),{categoryId:'transport',subId:null});
  assert.deepEqual(categorySelection(null,null,'food'),{categoryId:'food',subId:null});
  const screen=readFileSync('src/app/screens/AddTransactionScreen.tsx','utf8');
  const component=readFileSync('src/app/components/TransactionCategoryPicker.tsx','utf8');
  assert.match(screen,/txType !== "transfer" && <div[^>]*>\s*<TransactionCategoryPicker/);
  assert.match(screen,/categorySelection\(catId,subId,next\)/);
  assert.match(screen,/setSubId\(selection.subId\)/);
  assert.match(screen,/selectedCat\?\.subs\.length && !selectedSub/);
  assert.match(screen,/onNewSubcategory=\{\(parent,sub\)=>\{const newId=addSubcategory\(parent,sub\);setSubId\(newId\)/);
  assert.match(component,/rail\.scrollBy\(\{left: direction/);
  assert.doesNotMatch(screen,/showCategoryPicker|showSubSheet|SubcategorySheet/);
});
