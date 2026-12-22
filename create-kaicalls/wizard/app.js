const $=id=>document.getElementById(id)
const goals={
 receptionist:['Answer calls','Collect a callback request. Confirm business hours, fallback and the alert recipient.'],
 leads:['Qualify leads','Save a pending lead with the corrected customer request. Verify the destination before enabling CRM sync.'],
 booking:['Book appointments','Collect the requested time and time zone. Confirm a booking only after the calendar returns a matching event.'],
 outbound:['Outbound calls','Draft a callback plan. Require documented permission and explicit approval before dialing.'],
 agent:['AI assistant','Connect one assistant using OAuth. Check the workspace and read back the test call.'],
 saas:['Embed in SaaS','Bind each receiver to one business. Test two tenants and reject cross-business writes.'],
 agency:['Client rollout','Keep keys and routing separate for each client. Rehearse rollback on an isolated line.']
}
const clients={
 Codex:'codex mcp add kaicalls --url https://www.kaicalls.com/api/mcp\ncodex mcp login kaicalls',
 'Claude Code':'claude mcp add --transport http kaicalls https://www.kaicalls.com/api/mcp\nThen authenticate in /mcp.',
 Cursor:'Open Plugins → Productivity → KaiCalls → Add. Sign in and choose the authorized business.',
 Other:'Follow the connector guide at https://www.kaicalls.com/docs/api/connectors for your client.'
}
const steps={
 demo:['Local receiver','Run the local test. Check Node 20.18+ and Python 3.10+ for FastAPI. This exercises sample requests only.'],
 account:['API key','Set KAICALLS_API_KEY and KAICALLS_BUSINESS_ID outside the browser. Restart the local guide and run the checks. Never paste a key into chat.'],
 agent:['Business agent','Confirm the agent name in the correct workspace and agents:read. Review the initial greeting and approved facts in the browser preview.'],
 line:['Number assignment','Confirm numbers:read and a number assigned to that agent. Call it directly before connecting an existing line.'],
 hook:['Event subscription','Check webhooks:read. After approval subscribe a public HTTPS receiver to call.completed. Check the exact address separately.'],
 call:['Customer call','Dial the published test line from another phone. Check first ring, missed and closed paths. Match the received message to Call History.'],
 delivery:['Verified delivery','Find a fresh signed event at your endpoint. Match business and call IDs to the dashboard. Replay locally and verify one durable record.'],
 destination:['Business outcome','Verify the expected result in the actual destination, then repeat with a different test call.'],
 handoff:['Owner handoff','Have the owner find the request, confirm who follows up and demonstrate the rollback plan.']
}
let goal='receptionist', state={},generation=0
const label=id=>$(id).selectedOptions[0].textContent
const value=id=>$(id).value
const manual=['call','delivery','destination','handoff']
function checks(){
 $('checks').replaceChildren()
 for(const [id,[name,detail]] of Object.entries(steps)){
  const item=document.createElement('details'), title=document.createElement('summary'), status=document.createElement('span')
  status.textContent=state[id]||'Pending'
  if(['Test passed','Authenticated','Agent found','Assignment found','Subscribed','Self-confirmed'].includes(status.textContent))status.className='ok'
  title.append(name,status);const p=document.createElement('p');p.textContent=detail+(id==='destination'?' '+goals[goal][1]:'')
  item.append(title,p)
  const fix=document.createElement('button');fix.textContent='Copy fix prompt'
  fix.onclick=()=>copy($('prompt').textContent+'\nFocus on '+name+' ('+status.textContent+'). '+p.textContent,fix)
  item.append(fix)
  if(manual.includes(id)){
   const done=document.createElement('button');done.textContent=state[id]?'Undo confirmation':'I verified this'
   done.onclick=()=>{state[id]=state[id]?null:'Self-confirmed';checks()}
   item.append(done)
  }
  $('checks').append(item)
 }
 $('final').textContent=manual.filter(x=>state[x]).length+' of 4 field checks self-confirmed. Export before closing. No production changes are made by this guide.'
}
function update(){
 $('created').textContent=''
 generation++;state={};$('result').textContent='';$('msg').textContent='';$('notice').textContent=''
 for(const b of $('goals').children)b.setAttribute('aria-pressed',String(b.dataset.id===goal))
 const dest=value('integration')
 $('hint').textContent=goals[goal][1]+' The starter provides a receiver. Configure the business workflow separately.'+(dest?' Open integrations/'+dest+'/README.md.':'')
 $('cmd').textContent='npx --yes https://www.kaicalls.com/developers/create-kaicalls-0.1.0.tgz kaicalls-starter --template '+value('stack')+' --goal '+goal+' --yes'
 $('assistant').textContent='Set up with '+value('tool')
 $('connect').textContent=clients[value('tool')]
 $('prompt').textContent=['Help me add KaiCalls to this project using '+label('stack')+' and '+label('integration')+'. My assistant is '+value('tool')+'.',goals[goal][1],
 'Inspect the existing project and preserve local edits. Read the generated SETUP.md and README.md'+(dest?' and integrations/'+dest+'/README.md':'')+'. If the starter is missing, run this command from the project root into a new empty directory: '+$('cmd').textContent,
 'Use server-side secrets only. Never print keys. Run the offline tests first. Inspect existing routing and match the authorized workspace and agent. Verify signatures on raw bytes, tenant binding and duplicate handling. Identify missing permissions and test the smallest safe change.',
 'Stop for approval before external writes, calls, paid provisioning, changing phone routes or publishing. Show what passed locally, what needs a live test, and how to undo each change.'].join('\n\n')
 checks()
}
for(const [id,[name]] of Object.entries(goals)){
 const b=document.createElement('button');b.textContent=name;b.dataset.id=id;b.onclick=()=>{if(goal!==id){goal=id;update()}};$('goals').append(b)
}
for(const id of ['stack','tool','integration'])$(id).onchange=update
async function copy(s,b){
 try{await navigator.clipboard.writeText(s);const old=b.textContent;b.textContent='Copied';setTimeout(()=>b.textContent=old,1400)}
 catch{window.prompt('Copy this text',s)}
}
$('copy').onclick=()=>copy($('prompt').textContent,$('copy'))
$('copyCmd').onclick=()=>copy($('cmd').textContent,$('copyCmd'))
$('clear').onclick=update
async function run(id,url,display){
 const lock=create=>document.querySelectorAll('select,#goals button,#clear').forEach(el=>el.disabled=create)
 if(id==='create')lock(true)
 const g=generation;$(id).disabled=true;$(display).textContent='Checking…'
 if(id==='inspect'){for(const k of Object.keys(state))if(k!=='demo')delete state[k]}else delete state.demo
 checks()
 try{
  const r=await fetch(url,{method:'POST',headers:{'X-Kai-Setup':'1'}})
  const data=await r.json()
  if(g!==generation)return
  if(data.error||!r.ok){$(display).textContent=data.error||'Check failed.';return}
  if(id==='create'&&data.created===true){state.demo='Test passed';$(display).textContent='Created kaicalls-starter. Open SETUP.md and README.md inside it. Sample checks passed.'}
  else if(id==='demo'&&data.passed===true){state.demo='Test passed';$(display).textContent='Sample requests passed. No phone call was placed.'}
  else if(id==='inspect'){Object.assign(state,data);$(display).textContent='Read-only snapshot. Confirm the agent, number and destination yourself.'}
  checks()
 }catch{if(g===generation)$(display).textContent='Restart the local setup server and retry.'}finally{$(id).disabled=false;if(id==='create')lock(false)}
}
$('demo').onclick=()=>run('demo','/demo/'+value('stack'),'result')
$('create').onclick=()=>run('create','/create/'+value('stack')+'/'+goal,'created')
$('inspect').onclick=()=>run('inspect','/inspect','msg')
$('report').onclick=()=>{
 const data=[new Date().toISOString(),goals[goal][0],label('stack'),label('tool'),label('integration'),...Object.entries(steps).map(([k,[n,d]])=>n+' — '+(state[k]||'Pending')+'\n'+d),$('final').textContent]
 const a=document.createElement('a');a.download='KaiCalls-setup.txt';a.href=URL.createObjectURL(new Blob([data.join('\n\n')],{type:'text/plain'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
update()
