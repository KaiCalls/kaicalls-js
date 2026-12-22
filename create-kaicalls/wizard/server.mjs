import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'

const assets = {'/':'index.html','/app.js':'app.js','/style.css':'style.css','/icon':'kai-icon-transparent.webp','/kai':'01-the-answer.webp','/logo':'wordmark.svg','/heading':'Space Grotesk Light.woff2','/body':'Public Sans Thin.woff2'}
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2'}
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
const port=Number(process.env.KAI_SETUP_PORT||0)
const server=http.createServer(async(req,res)=>{
 const origin='http://127.0.0.1:'+server.address().port
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.headers.host!==origin.slice(7))return send(res,403,{})
 try{
  if(req.method==='GET'&&Object.hasOwn(assets,req.url)){
   const name=assets[req.url], data=await readFile(new URL(name,import.meta.url))
   res.writeHead(200,{'Content-Type':types[name.split('.').pop()]});return res.end(data)
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-kai-setup']!=='1')return send(res,403,{})
  const create=req.url.match(/^\/create\/(express|nextjs|fastapi)\/(receptionist|leads|booking|outbound|agent|saas|agency)$/)
  if(create){
   const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url))
   const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(path|systemroot|temp|tmp|home|userprofile|localappdata|pathext)$/i.test(k)))
   try{
    await promisify(execFile)(process.execPath,[cli,'kaicalls-starter','--template',create[1],'--goal',create[2],'--yes'],{env,timeout:35000,windowsHide:true})
    return send(res,200,{created:true})
   }catch{return send(res,409,{error:'Could not finish creating kaicalls-starter. Check for existing files and runtime requirements. Use the terminal command below with a fresh destination.'})}
  }
  const m=req.url.match(/^\/demo\/(express|nextjs|fastapi)$/)
  if(m){
   const cwd=fileURLToPath(new URL('../templates/'+m[1]+'/',import.meta.url))
   const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(path|systemroot|temp|tmp|home|userprofile|localappdata|pathext)$/i.test(k)))
   await promisify(execFile)(process.execPath,['demo.mjs'],{cwd,env:clean,timeout:20000,windowsHide:true})
   return send(res,200,{passed:true})
  }
  if(req.url==='/inspect'){
   const key=process.env.KAICALLS_API_KEY,id=process.env.KAICALLS_BUSINESS_ID
   if(!key||!id)return send(res,200,{error:'Start the wizard with KAICALLS_API_KEY and KAICALLS_BUSINESS_ID set in the server environment.'})
   const get=async path=>{
    const r=await fetch('https://www.kaicalls.com/api/v1/'+path,{redirect:'error',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(9000)})
    if(!r.ok)throw Error(String(r.status))
    return r.json()
   }
   const cap=await get('capabilities')
   if(cap.authenticated!==true||!Array.isArray(cap.enabled_scopes))return send(res,200,{error:'Could not confirm authentication. Review the key in Settings.'})
   const result={account:'Authenticated'}
   const read=async (resource,check)=>{
    if(!cap.enabled_scopes.includes(resource+':read'))return 'Needs '+resource+':read'
    try{const payload=await get(resource+'?business_id='+encodeURIComponent(id))
     if(resource==='webhooks'){
      if(payload.business_id!==id)return 'Workspace mismatch'
      return check(payload.webhooks.filter(x=>!x.business_id||x.business_id===id))
     }
     return check(payload[resource].filter(x=>x.business_id===id))
    }catch{return 'Read failed'}
   }
   const ids=new Set()
   result.agent=await read('agents',a=>{a.forEach(x=>{if(x.id)ids.add(x.id)});return ids.size?'Agent found':'No match'})
   result.line=await read('numbers',a=>a.some(x=>ids.has(x.agent_id))?'Assignment found':'Unconfirmed')
   result.hook=await read('webhooks',a=>a.some(x=>x.is_active===true&&Array.isArray(x.events)&&x.events.includes('call.completed'))?'Subscribed':'Unconfirmed')
   return send(res,200,result)
  }
  return send(res,404,{})
 }catch(e){return send(res,500,{error:req.url==='/inspect'?'Read failed. Check connection, business and key permissions.':'Demo failed. Run demo.mjs in the template folder to see the error.'})}
})
server.listen(port,'127.0.0.1',()=>console.log('KaiCalls setup → http://127.0.0.1:'+server.address().port+'  •  Ctrl+C to close'))
