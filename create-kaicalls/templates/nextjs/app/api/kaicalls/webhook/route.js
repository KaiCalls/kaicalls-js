import { receive } from '../../../../receiver.mjs'
export const runtime = 'nodejs'

async function save(row){
  const url = new URL('/rest/v1/kai_inbox?on_conflict=business_id,call_id',process.env.SUPABASE_URL)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key || url.protocol !== 'https:') throw Error('Missing secure database configuration')
  const response = await fetch(url,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
    headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key,
      Prefer:'resolution=ignore-duplicates,return=representation'},
    body:JSON.stringify(row)
  })
  if(!response.ok) throw Error('Storage unavailable')
  return (await response.json()).length > 0
}
export async function POST(request) {
  const parts = []
  let size=0
  if (!request.body) return new Response(null,{status:400})
  for await(const part of request.body){
    size += part.length
    if (size>1048576) return new Response(null,{status:413})
    parts.push(part)
  }
  const status = await receive(Buffer.concat(parts),request.headers.get('x-kaicalls-signature'),{
    business:process.env.KAICALLS_BUSINESS_ID,secret:process.env.KAICALLS_WEBHOOK_SECRET,save
  })
  return new Response(null,{status})
}
