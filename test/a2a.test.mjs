import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { KaiCalls, KaiCallsError, handleA2ARequest } from '../dist/index.js';

const secret = 'a'.repeat(64);
const businessId = '11111111-1111-4111-8111-111111111111';
const connectionId = '22222222-2222-4222-8222-222222222222';
const request = (changes = {}) => ({ jsonrpc: '2.0', id: 'rpc-1', method: 'message/send', params: {
  message: { kind: 'message', role: 'user', messageId: 'message-1', parts: [{ kind: 'text', text: 'Is Tuesday available?' }], contextId: 'agent:context.1' },
  metadata: { source: 'public_a2a', business_id: businessId, connection_id: connectionId, connection_revision: 2 },
}, ...changes });
function signed(body, timestamp = Math.floor(Date.now() / 1000)) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  return { raw, signature: `t=${timestamp},v1=${createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest('hex')}` };
}
const receive = (body, handler = () => 'Tuesday is available.') => {
  const { raw, signature } = signed(body);
  return handleA2ARequest(raw, signature, secret, handler);
};

test('signed receiver calls the existing brain with scoped public-intake context', async () => {
  let input;
  const result = await receive(request(), async message => { input = message; return { text: 'Tuesday is available.', contextId: 'agent:context.2' }; });
  assert.deepEqual(input, { text: 'Is Tuesday available?', contextId: 'agent:context.1', messageId: 'message-1', source: 'public_a2a', businessId, connectionId, connectionRevision: 2 });
  assert.equal(result.id, 'rpc-1');
  assert.equal(result.result.kind, 'message');
  assert.equal(result.result.role, 'agent');
  assert.match(result.result.messageId, /^[a-f0-9-]{36}$/);
  assert.equal(result.result.contextId, 'agent:context.2');
  assert.deepEqual(result.result.parts, [{ kind: 'text', text: 'Tuesday is available.' }]);
});

test('tampering, expiry, future signatures and missing secrets fail before brain invocation', async () => {
  let calls = 0;
  const handler = () => { calls++; return 'must not run'; };
  const good = signed(request());
  for (const [raw, signature, key] of [
    [good.raw + ' ', good.signature, secret],
    [good.raw, signed(request(), Math.floor(Date.now() / 1000) - 301).signature, secret],
    [good.raw, signed(request(), Math.floor(Date.now() / 1000) + 301).signature, secret],
    [good.raw, good.signature, ''],
    [good.raw, good.signature + ',v1=duplicate', secret],
  ]) await assert.rejects(handleA2ARequest(raw, signature, key, handler), e => e instanceof KaiCallsError && e.status === 401);
  assert.equal(calls, 0);
});

test('byte limits apply to multilingual bodies before authentication', async () => {
  await assert.rejects(handleA2ARequest('界'.repeat(22000), '', secret, () => 'no'), e => e.status === 413);
});

test('invalid message, metadata and unsupported operations never enter the brain', async () => {
  let calls = 0;
  const invalid = [
    request({ method: 'tasks/get' }),
    request({ params: { ...request().params, metadata: { ...request().params.metadata, source: 'owner' } } }),
    request({ params: { ...request().params, metadata: { ...request().params.metadata, connection_revision: 0 } } }),
    request({ params: { ...request().params, metadata: { ...request().params.metadata, business_id: '' } } }),
    request({ params: { ...request().params, message: { ...request().params.message, role: 'agent' } } }),
    request({ params: { ...request().params, message: { ...request().params.message, contextId: '界'.repeat(65) } } }),
    request({ params: { ...request().params, message: { ...request().params.message, parts: [{ kind: 'file', text: 'no' }] } } }),
    request({ params: { ...request().params, message: { ...request().params.message, parts: [{ kind: 'text', text: 'x'.repeat(4001) }] } } }),
  ];
  for (const body of invalid) assert.ok('error' in await receive(body, () => { calls++; return 'no'; }));
  assert.equal(calls, 0);
});

test('parse failures and brain errors produce sanitized JSON-RPC errors', async () => {
  assert.equal((await receive('{invalid')).error.code, -32700);
  const failed = await receive(request(), () => { throw new Error('private credential'); });
  assert.equal(failed.error.code, -32603);
  assert.ok(!JSON.stringify(failed).includes('credential'));
  assert.equal((await receive(request(), () => ({ text: 'ok', contextId: '界'.repeat(65) }))).error.code, -32603);
  assert.equal((await receive(request(), () => '界'.repeat(5334))).error.code, -32603);
});

test('a valid signature cannot invoke the brain for malformed business or connection UUIDs', async () => {
  let calls = 0;
  for (const field of ['business_id', 'connection_id']) {
    for (const invalid of ['arbitrary-label', '11111111-1111-0111-8111-111111111111', '11111111-1111-4111-7111-111111111111']) {
      const body = request({ params: { ...request().params, metadata: { ...request().params.metadata, [field]: invalid } } });
      assert.equal((await receive(body, () => { calls++; return 'no'; })).error.code, -32602);
    }
  }
  assert.equal(calls, 0);
});

test('send and card map to the existing public A2A endpoint and preserve signed contexts', async () => {
  const calls = [];
  const kai = new KaiCalls({ apiKey: 'fixture', fetch: async (url, init) => {
    calls.push({ url, init });
    const body = init.body ? JSON.parse(init.body) : null;
    return new Response(JSON.stringify(body ? { jsonrpc: '2.0', id: body.id, result: { kind: 'message', role: 'agent', messageId: 'reply', parts: [{ kind: 'text', text: 'yes' }], contextId: 'signed-context' } } : { name: 'Business agent' }));
  } });
  const result = await kai.a2a.send('business +1', 'Hello', { messageId: 'm1', contextId: 'previous' });
  assert.equal(result.contextId, 'signed-context');
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(calls[0].url, 'https://www.kaicalls.com/api/a2a?handle=business+%2B1');
  assert.equal(sent.params.message.contextId, 'previous');
  assert.equal(sent.params.message.messageId, 'm1');
  assert.equal(sent.params.message.role, 'user');
  assert.deepEqual(await kai.a2a.card('business'), { name: 'Business agent' });
  assert.equal(calls[1].init.method, 'GET');
});

test('send surfaces JSON-RPC errors and rejects mismatched response identities', async () => {
  for (const body of [
    { jsonrpc: '2.0', id: 'm1', error: { code: -32004, message: 'Agent unavailable' } },
    { jsonrpc: '2.0', id: 'other', result: {} },
    { jsonrpc: '2.0', id: 'm1', error: null },
  ]) {
    const kai = new KaiCalls({ apiKey: 'fixture', fetch: async () => new Response(JSON.stringify(body)) });
    await assert.rejects(kai.a2a.send('business', 'hello', { messageId: 'm1' }), KaiCallsError);
  }
});

test('connection A2A opt-in is explicit and remains absent for legacy SDK callers', async () => {
  const bodies = [];
  const kai = new KaiCalls({ apiKey: 'fixture', fetch: async (_url, init) => { bodies.push(JSON.parse(init.body)); return new Response('{}'); } });
  const params = { businessId: 'business', agentId: 'agent', externalAgentId: 'external', webhookUrl: 'https://agent.example.com/events', idempotencyKey: 'once' };
  await kai.agentConnections.connect(params);
  await kai.agentConnections.connect({ ...params, a2aEnabled: true, a2aUrl: 'https://agent.example.com/a2a' });
  assert.ok(!('a2a_enabled' in bodies[0]));
  assert.equal(bodies[1].a2a_enabled, true);
  assert.equal(bodies[1].a2a_url, 'https://agent.example.com/a2a');
});
