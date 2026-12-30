import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminTabs, adminRequestKey, adminStateForKey, createAdminRequestGate, validateAdminTabData } from '../src/app/utils/adminTabState.ts';

const summary={users:{total:62},payments:{paid_orders:0},promo:{},support:{},loginEvents:[]};
const responses={Overview:summary,Users:{items:[],hasMore:false},Subscriptions:{summary,items:[]},Support:{items:[]},Audit:{items:[]}};

test('all 20 admin tab transitions hide the previous tab response before effects run',()=>{
  for(const from of adminTabs) for(const to of adminTabs) {
    const key=adminRequestKey(from,0,'');
    const state={key,status:'success',data:responses[from]};
    const view=adminStateForKey(state,adminRequestKey(to,0,''));
    assert.equal(view.status,from===to?'success':'loading');
    if(from!==to) assert.equal('data' in view,false);
  }
});
test('user pagination and search cannot render stale results or errors',()=>{
  const key=adminRequestKey('Users',0,'');
  for(const state of [{key,status:'success',data:responses.Users},{key,status:'error',message:'failed'}]) {
    assert.equal(adminStateForKey(state,adminRequestKey('Users',1,'')).status,'loading');
    assert.equal(adminStateForKey(state,adminRequestKey('Users',0,'alice')).status,'loading');
  }
});
test('late responses and superseded refreshes cannot overwrite the latest request',()=>{
  const gate=createAdminRequestGate();
  const first=gate.start(), second=gate.start();
  assert.equal(gate.isCurrent(first),false);
  assert.equal(gate.isCurrent(second),true);
  gate.invalidate();
  assert.equal(gate.isCurrent(second),false);
  const third=gate.start();
  assert.equal(gate.isCurrent(third),true);
});
test('valid responses including empty tabs load; malformed or wrong-shaped responses fail safely',()=>{
  for(const tab of adminTabs){
    assert.doesNotThrow(()=>validateAdminTabData(tab,responses[tab]));
    assert.throws(()=>validateAdminTabData(tab,null),/Unexpected admin response/);
  }
  assert.throws(()=>validateAdminTabData('Subscriptions',summary),/Unexpected admin response/);
  assert.throws(()=>validateAdminTabData('Subscriptions',{summary:{users:{}},items:[]}),/Unexpected admin response/);
  assert.throws(()=>validateAdminTabData('Audit',{items:[{}]}),/Unexpected admin response/);
  assert.throws(()=>validateAdminTabData('Users',{items:null,hasMore:false}),/Unexpected admin response/);
});
