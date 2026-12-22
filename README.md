<p align="center">
  <a href="https://www.kaicalls.com/docs/api?utm_source=npm&utm_medium=readme">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/hero-dark.webp">
      <img src="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/hero-light.webp" alt="KaiCalls. Give your code a phone. Kai calls the business, asks your question, and your app gets the answer back. npm install kaicalls" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/kaicalls"><img src="https://img.shields.io/npm/v/kaicalls?style=flat-square&color=2563EB&label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-111827?style=flat-square" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/types-included-111827?style=flat-square" alt="TypeScript types included">
  <img src="https://img.shields.io/badge/node-%E2%89%A518-111827?style=flat-square" alt="Node 18 or newer">
  <img src="https://img.shields.io/badge/license-MIT-111827?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <b><a href="https://www.kaicalls.com/docs/api/quickstart?utm_source=npm&utm_medium=readme">Quickstart</a></b> ·
  <b><a href="https://www.kaicalls.com/docs/api?utm_source=npm&utm_medium=readme">API docs</a></b> ·
  <b><a href="https://www.kaicalls.com/dashboard/settings/api-keys?utm_source=npm&utm_medium=readme">Get a key</a></b> ·
  <b><a href="https://github.com/KaiCalls/kaicalls-js">GitHub</a></b>
</p>

Your app can write, search and book. Now it can call. Tell Kai who to phone and what to ask. He makes the call, talks to whoever picks up, and hands you a written summary and a recording.

Kai can answer a business's phone line too. That needs a phone number, and the [API docs](https://www.kaicalls.com/docs/api?utm_source=npm&utm_medium=readme) show how to add one.

## See it work

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/demo-dark.webp">
    <img src="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/demo-light.webp" alt="Two calls to the SDK: kai.calls.create asks a Toyota dealer the price of a synthetic oil change for a 2021 RAV4, and kai.calls.wait returns the answer after 81 seconds on the line: $89.95 plus tax, appointments recommended, same-day available." width="88%">
  </picture>
</p>

<p align="center"><sub>The answer is from a real call Kai made to a Toyota dealer.</sub></p>

## Make your first call

```bash
npm install kaicalls
```

You start with **$5 of call credit and no card**. That's about 22 minutes at 22 cents a minute, billed by the second. When it runs out, add $10 at a time. There's no monthly plan to buy.

Save this as `first-call.mjs` and run `node first-call.mjs`. It creates your account, emails you a code, and places a call.

```js
import { createInterface } from 'node:readline/promises';
import { KaiCalls } from 'kaicalls';

const details = {
  businessName: 'Acme Plumbing',
  email: 'you@example.com', // a real inbox: your code goes here
  apiKeyScopes: ['calls:write', 'calls:read', 'agents:read'],
};

// 1. Kai emails you a six-digit code.
const { challenge_id } = await KaiCalls.signup(details);

// 2. Send the code back and get your key. It's shown once, so save it.
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const account = await KaiCalls.signup({
  ...details,
  otpCode: await terminal.question('Code from your email: '),
  challengeId: challenge_id,
});
terminal.close();
console.log('Save these:', account.api_key, account.agent_id);

// 3. Kai makes the call.
const kai = new KaiCalls({ apiKey: account.api_key });
const call = await kai.calls.create({
  agentId: account.agent_id,
  to: '+15125551234', // a business in the US or Canada
  context: 'Ask what time they close today.',
});

if (call.id) {
  const { summary } = await kai.calls.wait(call.id);
  console.log(summary); // empty if nobody picked up
} else {
  console.log('Scheduled for', call.scheduled_for);
}
```

Kai calls businesses from 8am to 9pm their time. Run this at night and the call is saved for the next open window: `call.id` is null and `scheduled_for` tells you when it goes out. A call with no `context` isn't saved. It's refused with the code `blocked`.

Already have an account? [Create a key](https://www.kaicalls.com/dashboard/settings/api-keys?utm_source=npm&utm_medium=readme) and start at step 3.

## What you can build

**An agent that phones businesses.** Check stock, get a quote, ask about an order, find who's open.

```ts
// Needs calls:write
const call = await kai.calls.create({
  agentId,
  to: '+15125551234',
  context: 'Ask if they have a 50-gallon gas water heater in stock, and the price.',
  webhookUrl: 'https://your-app.com/kaicalls', // hear back without waiting
});
```

**An app that knows when a call ends.** Kai posts to your server, and every request is signed.

```ts
// Needs webhooks:write
const hook = await kai.webhooks.create({
  webhookUrl: 'https://your-app.com/kaicalls',
  events: ['call.completed', 'call.failed', 'lead.created'],
});
// hook.webhook_secret is shown once. Save it to check signatures.
```

**A dashboard of what people said.** Read calls, transcripts, recordings and leads.

```ts
const { transcripts } = await kai.transcripts.list({ days: 7 }); // needs calls:read
const { leads } = await kai.leads.list({ limit: 20 }); // needs leads:read
```

## Start from a template

```bash
npm create kaicalls@latest
```

You get a working Express, Next.js or FastAPI project that hears about every call Kai finishes. [See the starter](https://www.npmjs.com/package/create-kaicalls).

## Everything in the box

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
| `kai.agentConnections` | `connect`, `get`, `disconnect` |
| `kai.a2a` | `card`, `send` |
| `kai.discovery` | `capabilities`, `openapi`, `schemas`, `health` |
| `kai.account` | `balance`, `usage` |

Need an endpoint that isn't here? Call it directly:

```ts
await kai.request('/api/v1/voices');
```

## Keys and scopes

- **Keep keys on your server.** Never put a `kc_live_` key in a browser bundle, a log or a public repo.
- **Ask for the scopes you need.** The list you pass at signup is the whole list. Leave it out and the key can't place calls.
- **Texting takes more setup.** Texts need a phone number that's registered with the carriers, which costs extra. Calls work right away.
- **Phone numbers use E.164**, like `+15125551234`.

## Errors

Every error the API returns throws a `KaiCallsError` with `status`, `code`, `message` and the raw `body`.

```ts
import { KaiCallsError } from 'kaicalls';

try {
  await kai.calls.create({ agentId, to, context });
} catch (err) {
  if (err instanceof KaiCallsError && err.code === 'blocked') {
    console.log(err.message); // why Kai can't place this call
  }
}
```

[All error codes](https://www.kaicalls.com/docs/api/errors?utm_source=npm&utm_medium=readme)

## Already have an agent?

Send KaiCalls texts and events to it, or let other agents talk to it over A2A: [connect your own agent](https://github.com/KaiCalls/kaicalls-js/blob/main/docs/your-own-agent.md).

## Not writing JavaScript?

| You use | Get |
|---|---|
| Claude, ChatGPT, Cursor or another MCP client | [kaicalls-mcp](https://github.com/KaiCalls/kaicalls-mcp) |
| Python | [`pip install kaicalls`](https://pypi.org/project/kaicalls/) |
| n8n | [n8n-nodes-kaicalls](https://github.com/KaiCalls/n8n-nodes-kaicalls) |
| WordPress | [KaiCalls AI Intake](https://wordpress.org/plugins/kaicalls-ai-intake/) |

Questions? Email [support@kaicalls.com](mailto:support@kaicalls.com).
