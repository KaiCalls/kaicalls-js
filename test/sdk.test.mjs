import test from 'node:test';
import assert from 'node:assert/strict';
import { KaiCalls, KaiCallsError } from '../dist/index.js';

function mockFetch(handler) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const result = handler(url, init);
    return new Response(JSON.stringify(result.body), {
      status: result.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  impl.calls = calls;
  return impl;
}

test('requires an api key', () => {
  assert.throws(() => new KaiCalls({ apiKey: '' }), /apiKey is required/);
});

test('external agent connection preserves the one-time secret and discovers all API access separately', async () => {
  const fetchImpl = mockFetch((url, init) => ({
    body:
      init.method === 'POST'
        ? {
            connection: { business_id: 'business-1', revision: 1 },
            replayed: false,
            webhook_secret: 'store-me',
          }
        : {
            operations: [
              {
                method: 'POST',
                path: '/api/v1/calls',
                credential_authorized: false,
                missing_scopes: ['calls:write'],
              },
            ],
            channels: [],
          },
  }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  const receipt = await kai.agentConnections.connect({
    businessId: 'business-1',
    agentId: 'agent-1',
    externalAgentId: 'agent:desk',
    webhookUrl: 'https://agent.example.com/events',
    idempotencyKey: 'connect-1',
  });
  assert.equal(receipt.webhook_secret, 'store-me');
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].init.headers['Idempotency-Key'], 'connect-1');
  assert.deepEqual(JSON.parse(fetchImpl.calls[0].init.body), {
    business_id: 'business-1',
    agent_id: 'agent-1',
    external_agent_id: 'agent:desk',
    webhook_url: 'https://agent.example.com/events',
    expected_revision: 0,
    external_reply_timeout_seconds: null,
  });
  const discovery = await kai.agentConnections.get('business-1');
  assert.deepEqual(discovery.operations[0].missing_scopes, ['calls:write']);
  assert.equal(
    fetchImpl.calls[1].url,
    'https://www.kaicalls.com/api/v1/agent-connections?business_id=business-1',
  );
  await kai.agentConnections.disconnect('business-1', 1);
  assert.equal(fetchImpl.calls[2].init.method, 'DELETE');
  assert.deepEqual(JSON.parse(fetchImpl.calls[2].init.body), {
    business_id: 'business-1',
    expected_revision: 1,
  });
});

test('calls.create maps camelCase params to snake_case and posts', async () => {
  const fetchImpl = mockFetch(() => ({
    status: 201,
    body: { id: 'call-1', status: 'queued' },
  }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });

  const call = await kai.calls.create({
    agentId: 'agent-1',
    to: '+15125551234',
    name: 'John',
    firstMessage: 'Hey John',
    leadId: 'lead-1',
    maxDuration: 300,
  });

  assert.equal(call.id, 'call-1');
  const { url, init } = fetchImpl.calls[0];
  assert.equal(url, 'https://www.kaicalls.com/api/v1/calls');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Bearer kc_live_test');
  const body = JSON.parse(init.body);
  assert.deepEqual(body, {
    agent_id: 'agent-1',
    to: '+15125551234',
    name: 'John',
    first_message: 'Hey John',
    lead_id: 'lead-1',
    max_duration: 300,
  });
});

test('calls.get uses ?id= query (no dynamic path segments)', async () => {
  const fetchImpl = mockFetch(() => ({ body: { id: 'call-1', status: 'ended' } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  await kai.calls.get('call-1');
  assert.equal(fetchImpl.calls[0].url, 'https://www.kaicalls.com/api/v1/calls?id=call-1');
});

test('calls.wait polls until a terminal status', async () => {
  let n = 0;
  const fetchImpl = mockFetch(() => {
    n += 1;
    return { body: { id: 'call-1', status: n < 3 ? 'in-progress' : 'ended', summary: 'done' } };
  });
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  const result = await kai.calls.wait('call-1', { intervalMs: 1 });
  assert.equal(result.status, 'ended');
  assert.equal(result.summary, 'done');
  assert.equal(n, 3);
});

test('calls.wait keeps polling an ended call until its result is written', async () => {
  let n = 0;
  const fetchImpl = mockFetch(() => {
    n += 1;
    const result = n < 3 ? { summary: null, duration: null } : { summary: 'done', duration: 51 };
    return { body: { id: 'call-1', status: 'ended', ...result } };
  });
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  assert.equal((await kai.calls.wait('call-1', { intervalMs: 1 })).summary, 'done');
});

test('calls.wait returns an ended call with no result once the result wait is over', async () => {
  const fetchImpl = mockFetch(() => ({ body: { id: 'call-1', status: 'ended', summary: null } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  const result = await kai.calls.wait('call-1', { intervalMs: 1, resultTimeoutMs: 5 });
  assert.equal(result.status, 'ended');
});

test('agents.update sends only provided fields', async () => {
  const fetchImpl = mockFetch(() => ({ body: { id: 'agent-1', updated: true } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  await kai.agents.update({
    id: 'agent-1',
    inboundPrompt: 'New prompt',
    vapiConfig: { endCallPhrases: ['goodbye'] },
  });
  const body = JSON.parse(fetchImpl.calls[0].init.body);
  assert.deepEqual(body, {
    id: 'agent-1',
    inbound_prompt: 'New prompt',
    vapi_config: { endCallPhrases: ['goodbye'] },
  });
  assert.equal(fetchImpl.calls[0].init.method, 'PATCH');
});

test('leads.list joins multiple statuses with commas', async () => {
  const fetchImpl = mockFetch(() => ({ body: { leads: [], has_more: false } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  await kai.leads.list({ status: ['new', 'contacted'], limit: 10 });
  const url = new URL(fetchImpl.calls[0].url);
  assert.equal(url.searchParams.get('status'), 'new,contacted');
  assert.equal(url.searchParams.get('limit'), '10');
});

test('sms.send posts the documented shape', async () => {
  const fetchImpl = mockFetch(() => ({ body: { success: true, message_sid: 'SM1' } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  const res = await kai.sms.send({
    to: '+15125551234',
    fromAgentId: 'agent-1',
    message: 'Hi!',
  });
  assert.equal(res.success, true);
  const body = JSON.parse(fetchImpl.calls[0].init.body);
  assert.deepEqual(body, { to: '+15125551234', from_agent_id: 'agent-1', message: 'Hi!' });
});

test('communicationRuns.create sends the Idempotency-Key header', async () => {
  const fetchImpl = mockFetch(() => ({ status: 201, body: { success: true } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  await kai.communicationRuns.create({ business_id: 'biz-1' }, { idempotencyKey: 'idem-1' });
  assert.equal(fetchImpl.calls[0].init.headers['Idempotency-Key'], 'idem-1');
});

test('API errors raise KaiCallsError with code and status', async () => {
  const fetchImpl = mockFetch(() => ({
    status: 403,
    body: { error: { code: 'forbidden', message: 'Missing required scope' } },
  }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  await assert.rejects(
    () => kai.calls.create({ agentId: 'a', to: '+1' }),
    (err) => {
      assert.ok(err instanceof KaiCallsError);
      assert.equal(err.status, 403);
      assert.equal(err.code, 'forbidden');
      assert.match(err.message, /Missing required scope/);
      return true;
    },
  );
});

test('signup emails a code first, then returns the key once the code is sent back', async () => {
  const replies = [
    { status: 200, body: { status: 'otp_sent', challenge_id: 'ch-1', expires_in_seconds: 600 } },
    {
      status: 200,
      body: { status: 'preview_ready', api_key: 'kc_live_new', business_id: 'biz-1' },
    },
  ];
  const fetchImpl = mockFetch(() => replies.shift());
  const details = {
    businessName: 'Smith Law',
    email: 'a@b.com',
    apiKeyScopes: ['agents:read', 'calls:read', 'calls:write'],
  };
  const started = await KaiCalls.signup(details, { fetch: fetchImpl });
  assert.equal(started.status, 'otp_sent');
  assert.equal(started.api_key, undefined);

  const account = await KaiCalls.signup(
    { ...details, otpCode: '123456', challengeId: started.challenge_id },
    { fetch: fetchImpl },
  );
  assert.equal(account.api_key, 'kc_live_new');

  const sent = {
    business_name: 'Smith Law',
    email: 'a@b.com',
    api_key_scopes: ['agents:read', 'calls:read', 'calls:write'],
  };
  assert.deepEqual(JSON.parse(fetchImpl.calls[0].init.body), sent);
  assert.deepEqual(JSON.parse(fetchImpl.calls[1].init.body), {
    ...sent,
    otp_code: '123456',
    challenge_id: 'ch-1',
  });
  assert.equal(fetchImpl.calls[0].init.headers.Authorization, undefined);
});

test('signup with only half of the code pair fails before it emails another code', async () => {
  const fetchImpl = mockFetch(() => ({ status: 200, body: {} }));
  await assert.rejects(
    KaiCalls.signup(
      { businessName: 'Smith Law', email: 'a@b.com', otpCode: '123456' },
      { fetch: fetchImpl },
    ),
    /must be sent together/,
  );
  assert.equal(fetchImpl.calls.length, 0);
});

test('signup in payment mode sends the plan', async () => {
  const fetchImpl = mockFetch(() => ({
    status: 200,
    body: { status: 'otp_sent', challenge_id: 'ch-1', expires_in_seconds: 600 },
  }));
  await KaiCalls.signup(
    { businessName: 'Smith Law', email: 'a@b.com', activationMode: 'payment', planId: 'plan-x' },
    { fetch: fetchImpl },
  );
  assert.deepEqual(JSON.parse(fetchImpl.calls[0].init.body), {
    business_name: 'Smith Law',
    email: 'a@b.com',
    activation_mode: 'payment',
    plan_id: 'plan-x',
  });
});

test('raw request escape hatch hits arbitrary paths', async () => {
  const fetchImpl = mockFetch(() => ({ body: { ok: true } }));
  const kai = new KaiCalls({ apiKey: 'kc_live_test', fetch: fetchImpl });
  await kai.request('/api/sdr/pipeline', { query: { businessId: 'biz-1' } });
  assert.equal(
    fetchImpl.calls[0].url,
    'https://www.kaicalls.com/api/sdr/pipeline?businessId=biz-1',
  );
});

test('calls.wait refuses a scheduled call, which has no id yet', async () => {
  let requests = 0;
  const kai = new KaiCalls({
    apiKey: 'kc_live_test',
    fetch: async () => {
      requests += 1;
      return new Response('{}');
    },
  });
  await assert.rejects(kai.calls.wait(null), { code: 'call_not_placed' });
  assert.equal(requests, 0);
});
