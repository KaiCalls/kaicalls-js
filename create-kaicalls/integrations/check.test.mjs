import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRead, confirmRead} from './saas/route.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const flow = JSON.parse(read('./n8n/check.json'));
const run = page => Function('$input', flow.nodes[2].parameters.jsCode)({first: () => ({json: page})});
const call = {id:'call_123456', direction:'inbound',status:'ended',created_at:'2026-01-01T09:00:00Z',summary:'private',business_id:'A'};

test('manual workflow uses only built-in nodes and exports no credentials', () => {
  assert.equal(flow.active,false);
  assert.equal(flow.nodes.length,3);
  assert.equal(flow.nodes[1].parameters.url,'https://www.kaicalls.com/api/v1/calls?limit=5');
  for(const [index,n] of flow.nodes.entries()){
    assert.match(n.type,/^n8n-nodes-base\./);
    assert.equal(n.credentials,undefined);
    if(index < 2) assert.equal(flow.connections[n.name].main[0][0].node,flow.nodes[index+1].name);
  }
});
test('only ended inbound receipt fields leave the final step', () => {
  assert.deepEqual(run({calls:[call,{...call,status:'failed'},{...call,direction:'outbound'}]}),
    [{json:{time:call.created_at,suffix:'123456'}}]);
  for(const page of [{},{calls:[]},{calls:[{...call,id:null}]}])assert.throws(()=>run(page));
});
const binding = {tenantId:'owner1',businessId:'A'};
const event = {event:'call.completed',business_id:'A',data:{business_id:'A',call_id:call.id}};
test('retry keeps key stable and call detail must match both fields', () => {
  const route=planRead(binding,event);
  assert.equal(route.url,'https://www.kaicalls.com/api/v1/calls?id=call_123456&business_id=A');
  assert.deepEqual(confirmRead(binding,event,call),{key:route.key,review:'review-intent'});
  assert.equal(confirmRead(binding,event,{...call,status:'failed'}).review,'check-outcome');
  for(const wrong of [{business_id:'B'},{id:'other'}])assert.throws(()=>confirmRead(binding,event,{...call,...wrong}));
});
test('cross-business, ambiguous and malformed events fail closed', () => {
  const b={tenantId:'owner2',businessId:'B'};
  assert.throws(()=>planRead(b,event));
  for(const wrong of [{business_id:'B'},{data:{...event.data,business_id:'B'}},{data:{}},{data:null},{event:'lead.created'},{data:{...event.data,call_id:'bad?id'}}])
    assert.throws(()=>planRead(binding,{...event,...wrong}));
  assert.deepEqual(planRead(b,{...event,business_id:'B',data:{...event.data,business_id:'B'}}).key,['owner2','B',call.id]);
  assert.deepEqual(planRead(binding,event).key,['owner1','A',call.id]);
});
