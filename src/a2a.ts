import { HttpClient, KaiCallsError } from './client.js';

export interface A2AMessage {
  kind: 'message';
  role: 'agent';
  messageId: string;
  parts: Array<{ kind: 'text'; text: string }>;
  contextId?: string;
}

export interface IncomingA2AMessage {
  text: string;
  contextId: string | null;
  messageId: string;
  /** Public conversation is not business-owner or fleet authority. */
  source: 'public_a2a';
  businessId: string;
  connectionId: string;
  connectionRevision: number;
}

export type A2AHandler = (message: IncomingA2AMessage) =>
  string | { text: string; contextId?: string } |
  Promise<string | { text: string; contextId?: string }>;

type RpcId = string | number | null;
export type A2ARpcReply = { jsonrpc: '2.0'; id: RpcId; result: A2AMessage } |
  { jsonrpc: '2.0'; id: RpcId; error: { code: number; message: string } };

const utf8 = new TextEncoder();
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const boundedText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && utf8.encode(value).length <= max;
const connectionUuid = (value: unknown): value is string => typeof value === 'string'
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function runtimeCrypto(): Promise<Crypto> {
  if (globalThis.crypto?.subtle) return globalThis.crypto;
  // Node 18 may not expose global WebCrypto. Variable import avoids requiring
  // Node types or bundling a platform dependency into browser/worker clients.
  const moduleName = 'node:crypto';
  const native = await import(moduleName);
  return native.webcrypto as Crypto;
}

function rpcError(id: RpcId, code: number, message: string): A2ARpcReply {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

/**
 * Connect the signed receiver to the agent the business already runs.
 * Pass the EXACT raw request body and X-KaiCalls-Signature header. Authentication
 * failures throw KaiCallsError(401); map them to HTTP 401. Valid requests return
 * a JSON-RPC body. Other webhook events should use the existing event handler.
 * This adapter adds no brain, action permissions, scheduler, or task engine.
 */
export async function handleA2ARequest(
  rawBody: string,
  signature: string,
  secret: string,
  handler: A2AHandler,
): Promise<A2ARpcReply> {
  if (typeof rawBody !== 'string' || utf8.encode(rawBody).length > 65536)
    throw new KaiCallsError(413, 'request_too_large', 'A2A request exceeds 65536 bytes', null);
  const match = typeof signature === 'string' && /^t=(\d{1,12}),v1=([a-fA-F0-9]{64})$/.exec(signature);
  if (typeof secret !== 'string' || !secret || !match || Math.abs(Date.now() / 1000 - Number(match[1])) > 300)
    throw new KaiCallsError(401, 'invalid_signature', 'Invalid or expired A2A signature', null);
  const crypto = await runtimeCrypto();
  const key = await crypto.subtle.importKey('raw', utf8.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, utf8.encode(`${match[1]}.${rawBody}`)));
  let difference = 0;
  for (let i = 0; i < digest.length; i++) difference |= digest[i] ^ parseInt(match[2].slice(i * 2, i * 2 + 2), 16);
  if (difference !== 0)
    throw new KaiCallsError(401, 'invalid_signature', 'Invalid or expired A2A signature', null);

  let body: unknown;
  try { body = JSON.parse(rawBody); }
  catch { return rpcError(null, -32700, 'Invalid JSON payload'); }
  const id = record(body) && (typeof body.id === 'string' || typeof body.id === 'number') ? body.id : null;
  if (!record(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string')
    return rpcError(id, -32600, 'Invalid JSON-RPC request');
  if (body.method !== 'message/send') return rpcError(id, -32601, 'Method not supported');
  const params = record(body.params) ? body.params : null;
  const message = params && record(params.message) ? params.message : null;
  const metadata = params && record(params.metadata) ? params.metadata : null;
  if (!message || message.role !== 'user' || !boundedText(message.messageId, 200)
    || !Array.isArray(message.parts) || !message.parts.length || message.parts.length > 16
    || message.parts.some(part => !record(part) || part.kind !== 'text' || typeof part.text !== 'string')
    || !metadata || metadata.source !== 'public_a2a'
    || !connectionUuid(metadata.business_id) || !connectionUuid(metadata.connection_id)
    || !Number.isSafeInteger(metadata.connection_revision) || Number(metadata.connection_revision) < 1
    || (message.contextId !== undefined && !boundedText(message.contextId, 192)))
    return rpcError(id, -32602, 'Invalid A2A message or connection identity');
  const text = message.parts.map(part => (part as { text: string }).text).join('\n').trim();
  if (!text || text.length > 4000) return rpcError(id, -32602, 'Invalid A2A text');

  try {
    const answer = await handler({
      text, contextId: typeof message.contextId === 'string' ? message.contextId : null,
      messageId: message.messageId, source: 'public_a2a',
      businessId: metadata.business_id, connectionId: metadata.connection_id,
      connectionRevision: Number(metadata.connection_revision),
    });
    const output = typeof answer === 'string' ? { text: answer } : answer;
    if (!record(output) || !boundedText(output.text, 16000)
      || (output.contextId !== undefined && !boundedText(output.contextId, 192)))
      return rpcError(id, -32603, 'Agent response unavailable');
    return { jsonrpc: '2.0', id, result: {
      kind: 'message', role: 'agent', messageId: crypto.randomUUID(),
      parts: [{ kind: 'text', text: output.text }],
      ...(typeof output.contextId === 'string' ? { contextId: output.contextId } : {}),
    } };
  } catch {
    // Runtime errors may contain customer data or credentials. Keep those local.
    return rpcError(id, -32603, 'Agent response unavailable');
  }
}

/** Public agent-to-business conversations; API credentials add no owner authority. */
export class A2AResource {
  constructor(private readonly http: HttpClient) {}

  card(handle: string): Promise<Record<string, unknown>> {
    return this.http.request('/api/a2a', { query: { handle } });
  }

  async send(handle: string, text: string, options: { contextId?: string; messageId?: string } = {}): Promise<A2AMessage> {
    if (!boundedText(handle, 200) || typeof text !== 'string' || !text.trim() || text.length > 4000
      || (options.messageId !== undefined && !boundedText(options.messageId, 200))
      || (options.contextId !== undefined && !boundedText(options.contextId, 512)))
      throw new KaiCallsError(0, 'invalid_request', 'Invalid A2A handle, message or context', null);
    const messageId = options.messageId ?? (await runtimeCrypto()).randomUUID();
    const reply = await this.http.request<A2ARpcReply>('/api/a2a', {
      method: 'POST', query: { handle },
      body: { jsonrpc: '2.0', id: messageId, method: 'message/send', params: { message: {
        kind: 'message', role: 'user', messageId, parts: [{ kind: 'text', text }],
        ...(options.contextId ? { contextId: options.contextId } : {}),
      } } },
    });
    if (!reply || reply.jsonrpc !== '2.0' || reply.id !== messageId)
      throw new KaiCallsError(200, 'invalid_a2a_response', 'Invalid A2A response', reply);
    if ('error' in reply) {
      if (!record(reply.error) || !Number.isInteger(reply.error.code) || typeof reply.error.message !== 'string')
        throw new KaiCallsError(200, 'invalid_a2a_response', 'Invalid A2A response', reply);
      throw new KaiCallsError(200, `a2a_${reply.error.code}`, reply.error.message, reply);
    }
    if (!record(reply.result) || reply.result.kind !== 'message' || reply.result.role !== 'agent'
      || !boundedText(reply.result.messageId, 200) || !Array.isArray(reply.result.parts)
      || !reply.result.parts.length || reply.result.parts.length > 16
      || reply.result.parts.some(part => !record(part) || part.kind !== 'text' || typeof part.text !== 'string')
      || (reply.result.contextId !== undefined && !boundedText(reply.result.contextId, 512)))
      throw new KaiCallsError(200, 'invalid_a2a_response', 'Invalid A2A response', reply);
    return reply.result;
  }
}
