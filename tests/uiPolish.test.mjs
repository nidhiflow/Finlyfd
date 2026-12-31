import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
function lum(hex) {
  const parts=hex.match(/\w{2}/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return parts[0]*.2126+parts[1]*.7152+parts[2]*.0722;
}
test('financial text colors maintain readable contrast in both themes',()=>{
  const css=read('styles/theme.css');
  for(const mode of [':root, .dark-mode','.light-mode']){
    const block=css.slice(css.indexOf(mode+' {')).split('}')[0];
    const token=name=>block.match(new RegExp('--'+name+': #(\\w{6})'))?.[1];
    for(const foreground of ['ink','ink-muted','ink-faint','income','expense','savings']){
      for(const background of ['bg-deep','surface','surface-raised']){
        assert.ok(token(foreground)&&token(background));
        const pair=[lum(token(foreground)),lum(token(background))].sort((a,b)=>b-a);
        assert.ok((pair[0]+.05)/(pair[1]+.05)>=4.5,mode+' '+foreground+' '+background);
      }
    }
  }
});
test('responsive navigation, rail selection, fixed save and reduced motion remain available',()=>{
  const css=read('styles/finly-ui.css'),shell=read('app/layouts/MainLayout.tsx'),entry=read('app/screens/AddTransactionScreen.tsx');
  assert.match(shell,/finly-nav grid grid-cols-5/);
  assert.match(shell,/aria-current=/);
  assert.match(css,/prefers-reduced-motion: reduce/);
  assert.match(read('app/App.tsx'),/MotionConfig reducedMotion="user"/);
  assert.match(entry,/name="transaction-payment-method"/);
  assert.match(entry,/TransactionSaveBar/);
  assert.match(read('app/components/TransactionCategoryPicker.tsx'),/overflow-x-auto/);
  assert.match(css,/finly-ledger-row[\s\S]*minmax\(0,1fr\)/);
});
test('loading UI and loan details are presentation-only and existing callbacks remain connected',()=>{
  for(const screen of ['Dashboard','Accounts','Transactions','Goals','Reports']) assert.match(read('app/screens/'+screen+'Screen.tsx'),/isLoading[\s\S]*<LoadingRows/);
  assert.match(read('app/components/CurrentLoanBalance.tsx'),/<details key=\{l.id\} className="finly-loan/);
  assert.match(read('app/components/MonthlyBalancePanel.tsx'),/onChange\(!data.enabled,"month"\)/);
  assert.match(read('app/screens/AddTransactionScreen.tsx'),/setTimeout\(onDone, 1800\)/);
  assert.match(read('app/screens/ReportsScreen.tsx'),/viewBox="-48 12 456 286"/);
});
