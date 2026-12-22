# Embed KaiCalls for two businesses

1. Use the [partner onboarding guide](https://www.kaicalls.com/docs/api/partner-onboarding) to choose customer-owned signup or approved partner management. A referral code does not grant API access. Partner-managed creation requires separate enablement. Reconcile before retrying a create request. An external reference alone does not guarantee idempotency.
2. Bind each customer’s authenticated tenant ID to its authorized business ID, server-side key reference and webhook signing-secret reference. Verify each independently with the capabilities and agents endpoints. Store secrets separately. Use separate receiver routes with opaque registration IDs.
3. Subscribe each business using the default JSON format. Resolve the stored binding from the registered endpoint. Verify timestamp and signature on the original bytes with that binding’s secret before parsing or calling [route.mjs](./route.mjs). This module is a post-verification guard. It intentionally rejects reshaped events missing either business ID.
4. Pass the trusted binding and verified event to `planRead`. Use its URL with the bound key on your server. Pass the returned flat call detail to `confirmRead`. Store one review task with a unique database key across the three returned key components. Enforce tenant authorization on every read. A completed event alone never authorizes a follow-up.
5. Test A, then B, then A again. Replay A and verify no duplicate. Try an A event against B and check that no cross-tenant write occurs. Complete the partner practice below with the owner. On disconnect revoke the affected credentials and subscriptions only.

[Partner API walkthrough](https://www.kaicalls.com/docs/api/partner-integration) · [Partner practice](../README.md)
