import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

test('wizard matches tenant, protects credentials, blocks untrusted origins',async t=>{
 const script=`
 globalThis.fetch=async url=>{
   const table={
     capabilities:{authenticated:true,enabled_scopes:['agents:read','numbers:read','webhooks:read']},
     agents:{agents:[{business_id:'a',id:'1'}]},
     numbers:{numbers:[{business_id:'b',agent_id:'1'}]},
     webhooks:{business_id:'a',webhooks:[{events:['call.completed'],is_active:true}]}
   }
   return Response.json(table[new URL(url).pathname.split('/').pop()])
 }
 await import('./server.mjs')`
 const child=spawn(process.execPath,['--input-type=module','-e',script],{cwd:new URL('.',import.meta.url),env:{...process.env,KAI_SETUP_PORT:'0',KAICALLS_API_KEY:'private-test-value',KAICALLS_BUSINESS_ID:'a'}})
 t.after(()=>child.kill())
 const url=(await once(child.stdout,'data'))[0].toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
 const request=origin=>fetch(url+'/inspect',{method:'POST',headers:{origin,'X-Kai-Setup':'1'}})
 assert.equal((await request('https://example.com')).status,403)
 const response=await (await request(url)).json()
 assert.deepEqual(response,{account:'Authenticated',agent:'Agent found',line:'Unconfirmed',hook:'Subscribed'})
})
