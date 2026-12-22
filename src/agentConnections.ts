import { HttpClient } from './client.js';

export interface AgentConnection {
  id: string;
  business_id: string;
  agent_id: string;
  external_agent_id: string;
  status: 'active' | 'disconnected';
  revision: number;
  external_reply_timeout_seconds: number | null;
  a2a_enabled: boolean;
  a2a_url: string | null;
}

export interface ConnectionReceipt {
  connection: AgentConnection;
  replayed: boolean;
  /** Present once on a new connect/replacement. Store securely before proceeding. */
  webhook_secret?: string;
  original_revision?: number;
}

export interface ConnectionDiscovery {
  connection: AgentConnection | null;
  operations: Array<{
    method: string;
    path: string;
    required_scopes: unknown;
    credential_authorized: boolean;
    missing_scopes: string[];
  }>;
  channels: Array<{
    channel: string;
    state: string;
    canSend: boolean;
    canReceive: boolean;
    nextStep: unknown;
  }>;
  endpoints: Record<string, string>;
  protocols: Record<string, unknown>;
  [key: string]: unknown;
}

/** The existing client binds any agent runtime without choosing its model/framework. */
export class AgentConnectionsResource {
  constructor(private readonly http: HttpClient) {}

  connect(params: {
    businessId: string;
    agentId: string;
    externalAgentId: string;
    webhookUrl: string;
    idempotencyKey: string;
    expectedRevision?: number;
    externalReplyTimeoutSeconds?: number | null;
    a2aEnabled?: boolean;
    /** Existing native A2A endpoint; omit to use the signed webhook receiver. */
    a2aUrl?: string;
  }): Promise<ConnectionReceipt> {
    return this.http.request('/api/v1/agent-connections', {
      method: 'POST',
      headers: { 'Idempotency-Key': params.idempotencyKey },
      body: {
        business_id: params.businessId,
        agent_id: params.agentId,
        external_agent_id: params.externalAgentId,
        webhook_url: params.webhookUrl,
        expected_revision: params.expectedRevision ?? 0,
        external_reply_timeout_seconds: params.externalReplyTimeoutSeconds ?? null,
        ...(params.a2aEnabled !== undefined ? { a2a_enabled: params.a2aEnabled } : {}),
        ...(params.a2aUrl !== undefined ? { a2a_url: params.a2aUrl } : {}),
      },
    });
  }

  /** Read complete API access, readiness, endpoints and missing permissions. */
  get(businessId: string): Promise<ConnectionDiscovery> {
    return this.http.request('/api/v1/agent-connections', { query: { business_id: businessId } });
  }

  disconnect(businessId: string, expectedRevision: number): Promise<ConnectionReceipt> {
    return this.http.request('/api/v1/agent-connections', {
      method: 'DELETE', body: { business_id: businessId, expected_revision: expectedRevision },
    });
  }
}

export interface ApprovalRequest {
  source: string;
  source_request_id: string;
  source_intent_id?: string;
  message_id?: string;
  responds_to_hash?: string;
  principal_id: string;
  channel: { type: 'voice' | 'voice_then_sms' | 'sms_then_voice' | 'sms'; address: string };
  summary: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  required_factors?: string[];
  expires_at: string;
  callback_url: string;
  callback_secret_id?: string;
}

export class ApprovalRequestsResource {
  constructor(private readonly http: HttpClient) {}
  /** Restricted approvals:write. Dispatch is not an approval; await signed evidence. */
  create(request: ApprovalRequest): Promise<{ status: 'dispatched'; source: string; source_request_id: string; vapi_call_id: string }> {
    return this.http.request('/api/v1/approval-requests', { method: 'POST', body: request });
  }
}
