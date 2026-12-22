#!/usr/bin/env node
import * as fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'

const root = path.dirname(fileURLToPath(import.meta.url))
const stacks = ['express', 'nextjs', 'fastapi']
const goals = {
  receptionist: 'Collect a caller’s name, reason and preferred callback method. Check that a staff member receives the right message.',
  leads: 'Save a pending lead for review. Confirm the requested item and correction before syncing to a CRM. See integrations/hubspot and integrations/gohighlevel.',
  booking: 'Capture a requested time and timezone. Verify availability against a test calendar before offering any confirmation.',
  outbound: 'Prepare a callback request for approval. Do not dial. Verify recipient permission, calling window and suppression rules before any live action.',
  agent: 'Connect an assistant using integrations/claude-code. Verify the intended workspace and agent with a read-only lookup.',
  saas: 'Use integrations/saas. Test two separate workspaces and reject mismatched deliveries before writing any customer data.',
  agency: 'Map each client’s existing routing, alerts and rollback steps. Use separate keys and test numbers for each client. See integrations/saas.'
}
const help = `KaiCalls starter · Node 20.18+

npx --yes create-kaicalls@latest [destination] [--template express|nextjs|fastapi] [--goal NAME] [--yes]
npx --yes create-kaicalls@latest --wizard           Open the local setup guide
npx --yes create-kaicalls@latest --test [destination]  Verify and rerun a starter demo
npx --yes create-kaicalls@latest --check            Check API access only, using KAICALLS_API_KEY

Goals: ${Object.keys(goals).join(', ')}
Run from your project to detect its stack. New files go into a separate
kaicalls-starter directory by default. No existing files are replaced.
--yes accepts defaults without prompting. Setup runs an offline demo.
--check uses read-only KaiCalls requests and never provisions a line.`

export function detect(dir) {
  let deps = {}
  const pkg = path.join(dir, 'package.json')
  if (fs.existsSync(pkg)) {
    const parsed = JSON.parse(fs.readFileSync(pkg,'utf8').replace(/^\uFEFF/,''))
    deps = {...parsed.dependencies,...parsed.devDependencies}
  }
  const has = f => fs.existsSync(path.join(dir,f))
  const template = deps.next ? 'nextjs' : deps.express ? 'express' :
    has('requirements.txt') || has('pyproject.toml') ? 'fastapi' : 'express'
  return {template, supabase: Boolean(deps['@supabase/supabase-js'] || has('supabase/config.toml'))}
}

export async function diagnose(key, request = fetch) {
  if (!key?.trim()) throw Error('Set KAICALLS_API_KEY in the server environment first. No request sent.')
  async function read(route) {
    let res
    try {
      res = await request('https://www.kaicalls.com/api/v1/'+route, {
        headers: {Authorization:'Bearer '+key.trim()}, redirect:'error', signal: AbortSignal.timeout(10000)
      })
    } catch { throw Error('Connection failed. Check access to www.kaicalls.com and retry.') }
    if (!res.ok) throw Error('HTTP '+res.status+' on '+route+'. Check key, scopes and workspace.')
    try {return await res.json()} catch {throw Error('Unexpected response format for '+route)}
  }
  const c = await read('capabilities')
  if (c.authenticated !== true || !Array.isArray(c.enabled_scopes)) throw Error('API access unconfirmed.')
  if (!c.enabled_scopes.includes('agents:read')) throw Error('Authenticated. Add agents:read to verify agents.')
  const a = await read('agents')
  if (!Array.isArray(a.agents)) throw Error('Unexpected agent list.')
  if (!a.agents.length) throw Error('Authenticated but no visible agents. Check the business and agent assignment.')
  return 'Authenticated. Visible agents: '+a.agents.length+'. calls:read: '+c.enabled_scopes.includes('calls:read')+
    '. Verify the business, phone routing and actual delivery separately.'
}

function files(dir, prefix='') {
  const entries=[]
  for (const e of fs.readdirSync(dir,{withFileTypes:true})) {
    const name=path.join(prefix,e.name)
    if (['node_modules','.git','.next','__pycache__','.venv','venv','dist','build','coverage','inbox'].includes(e.name)) continue
    if (/^\.env(?!\.example$)|\.(pem|key|log|sqlite|db|pyc)$|^\.npmrc$/i.test(e.name)) continue
    const src=path.join(dir,e.name)
    if (e.isDirectory()) entries.push(...files(src,name))
    else if (e.isFile()) entries.push({name,src})
    else throw Error('Unexpected link in package.')
  }
  return entries
}

async function choose(rl,label,choices,fallback) {
  const reply = (await rl.question(label+' ('+choices.join(', ')+') ['+fallback+']: ')).trim()
  return reply || fallback
}

function runDemo(target, stack) {
  // Refuse to execute modified entry points or local modules on --test.
  for (const {name,src} of files(path.join(root,'templates',stack))) {
    const file=path.join(target,name)
    if (!fs.lstatSync(file).isFile() || !fs.readFileSync(src).equals(fs.readFileSync(file)))
      throw Error('Starter files changed. Inspect your code before running node demo.mjs yourself.')
  }
  const env=Object.fromEntries(Object.entries(process.env).filter(([k]) =>
    /^(PATH|HOME|SYSTEMROOT|TEMP|TMP|USERPROFILE|LOCALAPPDATA|APPDATA|WINDIR|PATHEXT|LANG|VIRTUAL_ENV)$/i.test(k)))
  const r=spawnSync(process.execPath,['demo.mjs'],{cwd:target,env,stdio:'inherit',timeout:30000})
  if (r.status!==0) throw Error('Local demo failed. See README.md in the starter and verify runtime prerequisites.')
  console.log('Local demo passed using synthetic data. Live setup remains unverified.')
}

async function main(){
  const {values:v,positionals:p}=parseArgs({allowPositionals:true,options:{
    template:{type:'string'},goal:{type:'string'},help:{type:'boolean',short:'h'},
    yes:{type:'boolean',short:'y'},wizard:{type:'boolean'},test:{type:'boolean'},check:{type:'boolean'}
  }})
  if (v.help) return console.log(help)
  if (p.length>1 || [v.check,v.wizard,v.test].filter(Boolean).length>1 ||
      ((v.wizard||v.check)&&p.length) || ((v.check||v.wizard||v.test)&&(v.goal!=null||v.template!=null)))
    throw Error('Choose one mode. See --help.')
  if (v.wizard) return import('./wizard/server.mjs')
  if (v.check) return console.log(await diagnose(process.env.KAICALLS_API_KEY))
  const target=path.resolve(p[0]??'kaicalls-starter')
  if(v.test){
    const stack=JSON.parse(fs.readFileSync(path.join(target,'kaicalls-starter.json'),'utf8')).template
    if(!stacks.includes(stack)) throw Error('Unrecognized starter.')
    return runDemo(target,stack)
  }
  if(fs.existsSync(target) && (!fs.lstatSync(target).isDirectory()||fs.readdirSync(target).length))
    throw Error('Destination must be a new or empty directory. Existing files are untouched.')
  const d=detect(process.cwd())
  let template=v.template??d.template, goal=v.goal??'receptionist'
  if (!v.yes && process.stdin.isTTY && process.stdout.isTTY) {
    const rl=createInterface({input:process.stdin,output:process.stdout})
    try{
      if(v.goal==null) goal=await choose(rl,'Goal',Object.keys(goals),goal)
      if(v.template==null) template=await choose(rl,'Starter',stacks,template)
    }finally{rl.close()}
  }
  if(!stacks.includes(template)||!Object.hasOwn(goals,goal)) throw Error('Unknown goal or template. See --help.')
  const entries=[...files(path.join(root,'templates',template)),...files(path.join(root,'integrations'),'integrations')]
  fs.mkdirSync(target,{recursive:true})
  for(const {name,src} of entries){
    const dest=path.join(target,name)
    fs.mkdirSync(path.dirname(dest),{recursive:true})
    fs.copyFileSync(src,dest,fs.constants.COPYFILE_EXCL)
  }
  const write=(name,body)=>fs.writeFileSync(path.join(target,name),body,{flag:'wx'})
  if(!fs.existsSync(path.join(target,'.gitignore'))) write('.gitignore','.env*\n!.env.example\n.venv/\nnode_modules/\n.next/\n__pycache__/\ninbox/\n*.sqlite*\n*.db\n')
  write('kaicalls-starter.json', JSON.stringify({template,goal},null,2)+'\n')
  write('SETUP.md',`# KaiCalls · ${goal}

${goals[goal]}

## Prompt for your coding assistant

Inspect my existing project and this ${template} starter. ${goals[goal]}
${d.supabase?'I use Supabase. Keep service credentials on the server and enforce tenant isolation.':''}
Preserve current integrations and never print secrets. Follow README.md to run the starter locally.
Map the receiver into the existing project following its conventions. Verify a signed sample,
a duplicate, a wrong business and an altered request. Report which checks used fixtures.
Do not provision, pay, contact customers, change live settings or deploy.

## After the offline test

Use the [KaiCalls quickstart](https://www.kaicalls.com/docs/api/quickstart) with an authorized test business.
Configure real secrets only in a private server environment. Confirm the correct line and agent.
Check an external test call, the matching call ID and the actual destination before accepting delivery.
`)
  console.log('Created '+template+' starter for '+goal+' in '+target)
  console.log('Open SETUP.md for your assistant prompt and README.md for server setup.')
  runDemo(target,template)
}
if(process.argv[1] && fs.realpathSync(process.argv[1])===fs.realpathSync(fileURLToPath(import.meta.url))){
  main().catch(e=>{
    console.error(e.code ? 'Setup failed ('+e.code+'). Check the destination and run --help.' : e.message)
    process.exitCode=1
  })
}
