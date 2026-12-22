# KaiCalls + Next.js + Supabase

## Try it locally

Run `node demo.mjs`. It signs fictional call IDs and checks duplicate, modified, expired and wrong-business deliveries using an in-memory store. Expect one review after a retry and two after a distinct call. The exercise uses no network and does not verify a live phone, endpoint or Supabase account.

## Wire an authorized test business

1. Use the [KaiCalls guide](https://www.kaicalls.com/docs/api/partner-integration) to verify an assigned test number and agent. Keep server credentials private. Exclude .env files and local receipts from source control.
2. Use Node 20.18 or newer. Run `npm install`. Review `inbox.sql` and apply it once to a separate Supabase test project. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (legacy service_role JWT) on the server. Keep that privileged key out of client code. Run `npm run dev`. The local URL is http://127.0.0.1:3000/api/kaicalls/webhook. Expose only this POST route through an approved HTTPS endpoint. Never expose the development server directly.
3. Register the HTTPS URL for just `call.completed` in the default JSON format using webhooks:write. Set KAICALLS_BUSINESS_ID to the matching business and KAICALLS_WEBHOOK_SECRET to the signing secret shown at registration. Set variables through the server environment and restart before dialing. An API key is a separate credential.
4. Call the authorized line with fictional details. Inspect public.kai_inbox in the Supabase SQL editor. The unique key guards concurrent deliveries. This API-only starter has no home page. Match the ID to the same call in KaiCalls. Each record is a review pointer only. Check its outcome and transcript before creating any customer task. This starter never calls or messages anyone.

## Diagnose a delivery

201 means saved, 200 means already present, 204 ignores another event. For 401 check the original body bytes, signing secret and five-minute clock window. For 403 check the business. For 400 check data.call_id and the event format. Limit bodies to 1 MiB. For 503 check environment and storage. Do not log credentials or full payloads.

Before deployment, isolate tenants, configure HTTPS and request limits, restrict database access, plan retention, monitor retries and verify persistence on restart.
