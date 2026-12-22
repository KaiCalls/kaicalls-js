// Input is a signature-verified default JSON event. Never use a request body
// to choose a tenant's verification key, database or external destination.
export function planRead(binding, event) {
  const valid = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
  if (!valid(binding?.tenantId) || !valid(binding?.businessId)) throw Error('Missing binding');
  if (event?.event !== 'call.completed') throw Error('Unexpected event');
  if (event.business_id !== binding.businessId ||
      event.data?.business_id !== binding.businessId) throw Error('Business mismatch');
  const id = event.data.call_id;
  if (!valid(id)) throw Error('Missing or invalid call ID');
  const url = new URL('https://www.kaicalls.com/api/v1/calls');
  url.searchParams.set('id', id);
  url.searchParams.set('business_id', binding.businessId);
  return {key: [binding.tenantId, binding.businessId, id], url: url.href};
}
export function confirmRead(binding, event, call) {
  const {key} = planRead(binding, event);
  if (call?.business_id !== binding.businessId || call.id !== key[2]) throw Error('Call mismatch');
  return {key, review: call.direction === 'inbound' && call.status === 'ended' ? 'review-intent' : 'check-outcome'};
}
