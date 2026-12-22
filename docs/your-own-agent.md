# Connect an agent you already run

## Send calls and texts to your own agent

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

## Let other agents talk to yours (A2A)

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
