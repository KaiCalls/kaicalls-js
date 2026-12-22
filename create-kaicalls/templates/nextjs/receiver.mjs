import { createHmac, timingSafeEqual } from 'node:crypto'

// Verify bytes before parsing. Accept only the default JSON subscription.
export async function receive(raw, header, { business, secret, save }) {
  if (!business || !secret) return 503
  if (raw.length > 1048576) return 413
  const match = /^t=([0-9]{10}),v1=([a-f0-9]{64})$/.exec(header ?? '')
  if (!match || Math.abs(Math.floor(Date.now()/1000) - Number(match[1])) > 300) return 401
  const mac = createHmac('sha256', secret).update(match[1]+'.').update(raw).digest()
  if (!timingSafeEqual(mac, Buffer.from(match[2], 'hex'))) return 401
  let event
  try { event = JSON.parse(raw.toString('utf8')) } catch { return 400 }
  if (event?.business_id !== business) return 403
  if (event.event !== 'call.completed') return 204
  const data = event.data
  if (typeof data?.call_id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.call_id)) return 400
  if (Object.hasOwn(data,'business_id') && data.business_id !== business) return 403
  // A completed call can be unsuccessful. Leave every outcome pending human review.
  try {
    const created = await save({business_id:business, call_id:data.call_id, state:'review'})
    return created ? 201 : 200
  } catch { return 503 }
}
