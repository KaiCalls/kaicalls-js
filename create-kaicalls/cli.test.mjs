import test from 'node:test'
import assert from 'node:assert/strict'
import { diagnose,detect } from './cli.mjs'
import * as fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

function sandbox(t){
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'kai cli '))
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}))
  return {cwd,run:(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('./cli.mjs',import.meta.url)),...args],{cwd,encoding:'utf8',env:{...process.env,KAICALLS_API_KEY:''}})}
}

test('Auto-detect dependencies without executing project scripts',t=>{
  const {cwd}=sandbox(t)
  assert.equal(detect(cwd).template,'express')
  fs.writeFileSync(path.join(cwd,'requirements.txt'),'')
  assert.equal(detect(cwd).template,'fastapi')
  fs.writeFileSync(path.join(cwd,'package.json'),JSON.stringify({dependencies:{next:'latest','@supabase/supabase-js':'latest'}}))
  assert.deepEqual(detect(cwd),{template:'nextjs',supabase:true})
})

for (const stack of ['express','fastapi','nextjs']) test(stack+' scaffolds locally and refuses overwrite',t=>{
  const {cwd,run}=sandbox(t)
  const result=run('--yes','--template',stack,'--goal','leads')
  assert.equal(result.status,0,result.stderr)
  assert.match(result.stdout,/Local demo passed/)
  const target=path.join(cwd,'kaicalls-starter')
  for(const f of ['README.md','SETUP.md','integrations/README.md','.env.example','.gitignore']) assert.ok(fs.existsSync(path.join(target,f)),f)
  assert.ok(!fs.existsSync(path.join(target,'.env')))
  assert.equal(run('--test').status,0)
  fs.writeFileSync(path.join(target,'demo.mjs'),'throw Error("never run")')
  assert.notEqual(run('--yes').status,0)
  assert.match(run('--test').stderr,/Starter files changed/)
  assert.equal(fs.readFileSync(path.join(target,'demo.mjs'),'utf8'),'throw Error("never run")')
})

test('Invalid input and missing credentials never create files',t=>{
  const {cwd,run}=sandbox(t)
  for(const args of [['--goal','__proto__'],['--template','../'],['--check'],['--check','--wizard']])
    assert.notEqual(run(...args).status,0)
  assert.deepEqual(fs.readdirSync(cwd),[])
})

test('Diagnostics require access and never print response data',async()=>{
  let calls=0
  const mock=async (url,options)=>{
    calls++
    assert.equal(options.headers.Authorization,'Bearer dummy')
    assert.equal(options.redirect,'error')
    assert.equal(url,'https://www.kaicalls.com/api/v1/'+(calls===1?'capabilities':'agents'))
    return Response.json(calls===1?{authenticated:true,enabled_scopes:['agents:read']}:{agents:[{name:'private'}]})
  }
  const out=await diagnose('dummy',mock)
  assert.equal(calls,2)
  assert.doesNotMatch(out,/private|dummy/)
  await assert.rejects(diagnose('dummy',()=>Response.json({authenticated:true,enabled_scopes:[]})),/agents:read/)
  await assert.rejects(diagnose('dummy',()=>new Response('private',{status:401})),/HTTP 401/)
  await assert.rejects(diagnose('',mock),/No request/)
})
