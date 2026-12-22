import { receive } from './receiver.mjs'
import { randomBytes, createHmac } from 'node:crypto'
import assert from 'node:assert/strict'

const rows = new Map()
const secret = randomBytes(32)
const business = 'harbor'
function save(row) {
  const id = row.business_id + ':' + row.call_id
  if (rows.has(id)) return false
  rows.set(id,row)
  return true
}
const payload = {event:'call.completed', business_id:business, data:{business_id:business,call_id:'test_001'}}
const now = Math.floor(Date.now()/1000)
async function send(obj=payload, t=now, edit=false, store=save) {
  const raw = Buffer.from(JSON.stringify(obj,null,2))
  const sig = createHmac('sha256',secret).update(t+'.').update(raw).digest('hex')
  return receive(edit ? Buffer.concat([raw,Buffer.from(' ')]) : raw, 't='+t+',v1='+sig, {business,secret,save:store})
}
assert.equal(await send(),201)
assert.equal(await send(),200)
assert.equal(await send(payload,now,true),401)
assert.equal(await send(payload,now-360),401)
assert.equal(await send({...payload,business_id:'other'}),403)
assert.equal(await send({...payload,data:{...payload.data,business_id:'other'}}),403)
assert.equal(await send({...payload,event:'lead.created'}),204)
assert.equal(await send({...payload,data:{}}),400)
assert.equal(await send(payload,now,false,()=>{throw Error()}),503)
assert.deepEqual([...rows.values()],[{business_id:business,call_id:'test_001',state:'review'}])
console.log('Offline sample: test_001 → 1 pending review. Retry kept 1. Edited, expired and wrong-business events rejected.')
assert.equal(await send({...payload,data:{call_id:'test_002'}}),201)
assert.equal(rows.size,2)
console.log('Second distinct call → 2 reviews. No live connection or customer contact.')
