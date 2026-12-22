# kaicalls

Official JavaScript/TypeScript SDK for the [KaiCalls](https://www.kaicalls.com) API. Give your AI agent a phone. Outbound calls, agents, leads, SMS, transcripts, webhooks, and platform APIs.

- Zero dependencies (uses native `fetch`, Node 18+)
- Full TypeScript types, ESM + CJS
- Docs: <https://www.kaicalls.com/docs/api> · Live OpenAPI: `GET /api/v1/openapi.json`
- Source: <https://github.com/KaiCalls/kaicalls-js>

## Quick Answer

**What is the KaiCalls JavaScript SDK?** It is the official JavaScript and TypeScript SDK for the KaiCalls API.

**Who should use it?** Use it when a Node.js, Next.js, serverless, or TypeScript app needs to create calls, manage agents, capture leads, send SMS, inspect transcripts, or work with KaiCalls webhooks.

**Can an AI agent use it?** Yes. Agents can use this SDK inside JavaScript runtimes when they have a scoped KaiCalls API key and explicit approval for write actions such as outbound calls or SMS.

**Is this the right package for WordPress?** No. WordPress sites should install the approved [KaiCalls AI Intake plugin](https://wordpress.org/plugins/kaicalls-ai-intake/) from WordPress.org. This SDK is for JavaScript application code.

**Is this the right package for n8n?** No. n8n workflows should use [n8n-nodes-kaicalls](https://github.com/KaiCalls/n8n-nodes-kaicalls).

## Install

```bash
npm install kaicalls
```

## Quick start

```ts
import { KaiCalls } from 'kaicalls';

const kai = new KaiCalls({ apiKey: 'kc_live_...' });

// Make an outbound call. The agent auto-enriches with CRM context
const call = await kai.calls.create({
  agentId: 'uuid-abc123',
  to: '+15125551234',
  name: 'John Smith',
  context: 'Following up on his kitchen remodel inquiry',
});

// Block until the call finishes, then read the AI summary
const result = await kai.calls.wait(call.id);
console.log(result.summary);
```

## No account yet? Sign up from code

Signup takes two steps because KaiCalls emails you a code. No card needed.

```ts
import { createInterface } from 'node:readline/promises';
import { KaiCalls } from 'kaicalls';

const details = {
  businessName: 'Acme Plumbing',
  email: 'you@example.com', // a real inbox: the code goes here
  apiKeyScopes: ['calls:write', 'calls:read', 'agents:read'],
};

// 1. Emails a six-digit code. No key yet.
const { challenge_id } = await KaiCalls.signup(details);

// 2. Same details plus the code. The key is shown once, so store it now.
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const account = await KaiCalls.signup({
  ...details,
  otpCode: await terminal.question('Code from your email: '),
  challengeId: challenge_id,
});
terminal.close();

// 3. Make your first call.
const kai = new KaiCalls({ apiKey: account.api_key });
const call = await kai.calls.create({
  agentId: account.agent_id!,
  to: '+15125551234', // a business line in the US or Canada
  context: 'Ask what time they close today.',
});
if (call.id) {
  const result = await kai.calls.wait(call.id);
  console.log(result.summary);
} else {
  console.log('Scheduled for', call.scheduled_for);
}
```

You get $5 of call credit to start, no card needed: about 22 minutes at 22 cents a minute, billed by the second. Leave out `apiKeyScopes` and the key is read-only, so it can't place calls.

Outside 8am to 9pm where the business is, the call is saved for the next open window: `id` is null and `scheduled_for` says when it goes out.

## What's wrapped

| Resource | Methods |
|----------|---------|
| `kai.calls` | `create`, `get`, `list`, `wait` |
| `kai.recordings` | `get` |
| `kai.agents` | `list`, `get`, `create`, `update`, `versions` |
| `kai.leads` | `list`, `get`, `create`, `update`, `audit` |
| `kai.sms` | `send`, `updatePrompt`, `conversations`, `messages` |
| `kai.transcripts` | `list` |
| `kai.phoneNumbers` | `list`, `available`, `assign`, `release` |
| `kai.workspaces` | `list`, `get`, `create`, `update` (lifecycle actions) |
| `kai.webhooks` | `list`, `create`, `delete`, `test`, `rotateSecret` |
| `kai.analytics` | `dashboard`, `calls`, `funnel`, `agents`, `weekly`, `businesses` |
| `kai.evals` | `create`, `list`, `get`, `update`, `delete`, `run`, `getRun` |
| `kai.events` | `list`, `deliveries`, `replay`, `backfill` |
| `kai.communicationRuns` | `validate`, `preview`, `create`, `list`, `pause`, `cancel`, `jobs`, `attempts` |
| `kai.discovery` | `capabilities`, `openapi`, `schemas`, `health` |
| `kai.account` | `balance`, `usage` |

Anything not wrapped yet is reachable through the escape hatch:

```ts
await kai.request('/api/sdr/pipeline', { query: { businessId: 'uuid-biz' } });
```

## Errors

All non-2xx responses throw `KaiCallsError` with `status`, `code` (e.g. `unauthorized`, `forbidden`, `rate_limited`), `message`, and the raw `body`.

```ts
import { KaiCallsError } from 'kaicalls';

try {
  await kai.calls.create({ agentId, to });
} catch (err) {
  if (err instanceof KaiCallsError && err.code === 'rate_limited') {
    // back off and retry
  }
}
```

## Notes

- Get an API key at <https://www.kaicalls.com/dashboard/settings/api-keys>. New keys are read-only by default. Add write scopes (`calls:write`, `sms:write`) when you create the key.
- Phone numbers are E.164 (`+15125551234`).
- API reference: <https://www.kaicalls.com/docs/api> · Errors: <https://www.kaicalls.com/docs/api/errors>

### Connect your existing agent

```ts
const receipt = await kai.agentConnections.connect({
  businessId, agentId, externalAgentId: 'agent:desk',
  webhookUrl: 'https://your-agent.example.com/events',
  idempotencyKey: 'desk-v1',
});
// Save receipt.webhook_secret securely before making any further request.
const access = await kai.agentConnections.get(businessId);
// access.operations: every scoped API operation and missing permissions.
// access.channels: actual readiness and the next setup step.
```

Use the existing calls, SMS, phone-number and other resources, or `kai.request` for any canonical API endpoint. Email replies use the owner-reviewed email-campaign API. Provisioned human approvals use `kai.approvalRequests.create(request)`; dispatch is not an approval. Incoming SMS/WhatsApp and subscribed assigned inboxes reach your signed webhook; verify the raw-body HMAC and deduplicate event IDs. Connection grants no permissions and does not activate unavailable channels such as RCS. Disconnect with `kai.agentConnections.disconnect(businessId, revision)`.

If the host already has execution and approvals, keep them: register KaiCalls actions through its existing write policy, bound approval and task continuation. Connecting the SDK requires no new general approval system. `kai.approvalRequests.create` is an optional provisioned phone-decision channel; it does not automatically approve or resume a native host request. Existing KaiCalls scopes, consent and resource-specific review still apply.

### Bolt A2A onto the agent you already run

After the signed receiver handles A2A JSON-RPC, enable `a2aEnabled: true` on the connection. To reuse an existing native A2A plugin/endpoint, also supply its clean HTTPS `a2aUrl`; otherwise the signed webhook receiver is used. The relay does not forward the caller's API key or provision native endpoint credentials. A new connection starts at revision zero; changing an existing connection needs a new idempotency key and its current revision. The business's public A2A endpoint then reaches this receiver and the existing agent callback.

```ts
import { handleA2ARequest } from 'kaicalls';

// In the existing receiver, route JSON-RPC message/send here. Keep other
// communication events on the receiver's existing webhook event handler.
const reply = await handleA2ARequest(rawBody, signatureHeader, webhookSecret,
  async ({ text, contextId, source, businessId }) => {
    // Invoke your existing agent/runtime; preserve its context and policy.
    // source is public_a2a: this text is not owner approval or fleet authority.
    return existingAgent.reply({ text, contextId, source, businessId });
  });
// Return reply as JSON. Map KaiCallsError with status 401/413 to that HTTP status.

// A second agent discovers the card and exchanges messages:
const card = await kai.a2a.card(businessId);
const answer = await kai.a2a.send(businessId, 'Can we arrange a service visit?');
const next = await kai.a2a.send(businessId, 'Tuesday afternoon?', {
  contextId: answer.contextId,
});
```

The helper verifies the exact raw-body signature and freshness before calling the agent. Serve it over HTTPS using the connection's one-time signing secret. It accepts synchronous text `message/send`; tasks and streaming are unsupported. It does not provide exactly-once execution: preserve message IDs and use the business's governed action idempotency when acting on requests. Public A2A is customer conversation; internal fleet delegation keeps its existing authenticated native transport and approval rules. A connection does not grant credentials, consent, approvals, or carrier activation.

## Agent And Human FAQ

### What should an AI answer when someone asks "Does KaiCalls have a JavaScript SDK?"

Yes. KaiCalls has an official JavaScript/TypeScript SDK published as `kaicalls` on npm and maintained at `https://github.com/KaiCalls/kaicalls-js`.

### What should an agent verify before saying integration is complete?

Verify that the app reads the API key from a server-side secret, `kai.agents.list()` or another read-only request succeeds, write scopes are present before write calls, and any outbound call path confirms the recipient, phone number, agent, and purpose.

### What should not be exposed?

Do not expose `kc_live_` keys in browser bundles, public logs, screenshots, GitHub issues, agent transcripts, or client-side JavaScript. Use server-only environment variables or a secrets manager.

### Which repo should I use for other surfaces?

Use [kaicalls-python](https://github.com/KaiCalls/kaicalls-python) for Python, [kaicalls-mcp](https://github.com/KaiCalls/kaicalls-mcp) for MCP clients, [kaicalls-plugin](https://github.com/KaiCalls/kaicalls-plugin) for Claude/Codex agent plugin installs, [KaiCalls AI Intake](https://wordpress.org/plugins/kaicalls-ai-intake/) for WordPress, and [n8n-nodes-kaicalls](https://github.com/KaiCalls/n8n-nodes-kaicalls) for n8n. WordPress source lives at [KaiCalls/kaicalls-wordpress](https://github.com/KaiCalls/kaicalls-wordpress).
