import express from 'express'
import { randomUUID, createHash } from 'node:crypto'
import { writeFile, link, mkdir, rm } from 'node:fs/promises'
import { receive } from './receiver.mjs'

async function save(row) {
  await mkdir('inbox',{recursive:true,mode:0o700})
  const name = createHash('sha256').update(JSON.stringify([row.business_id,row.call_id])).digest('hex')
  const tmp = 'inbox/' + randomUUID() + '.tmp'
  await writeFile(tmp,JSON.stringify(row),{flag:'wx',mode:0o600})
  try {
    await link(tmp,'inbox/'+name+'.json')
    return true
  } catch (e) {
    if (e.code==='EEXIST') return false
    throw e
  } finally { await rm(tmp,{force:true}) }
}
const app = express()
app.post('/api/kaicalls/webhook',express.raw({type:'*/*',limit:'1mb',inflate:false}),async(req,res)=>{
  if (!Buffer.isBuffer(req.body)) return res.sendStatus(400)
  res.sendStatus(await receive(req.body,req.get('X-KaiCalls-Signature'), {
    business:process.env.KAICALLS_BUSINESS_ID, secret:process.env.KAICALLS_WEBHOOK_SECRET,save
  }))
})
app.listen(Number(process.env.PORT || 3000),'127.0.0.1',()=>console.log('Listening on loopback. POST /api/kaicalls/webhook'))
