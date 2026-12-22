# Get one call through

Choose one destination and work in a test business. Use fictional details, an authorized number and an approved recipient. Check downstream automations before any write. Store private evidence inside your own workspace.

| Goal | Open | Proof |
|---|---|---|
| Read a recent call without code | [n8n](./n8n/README.md) | The test call time and ID suffix match |
| Send a lead into a CRM | [HubSpot](./hubspot/README.md) | Contact and activity in the intended portal |
| Work in a client sub-account | [HighLevel](./gohighlevel/README.md) | Contact and summary in the intended location |
| Capture a website request | [WordPress](./wordpress/README.md) | A staging submission reaches the right business |
| Let a coding agent inspect a call | [Claude Code](./claude-code/README.md) | Authenticated read in the right account |
| Route calls for multiple customers | [SaaS](./saas/README.md) | Each workspace sees only its own records |

Run `node --test check.test.mjs` from this folder with Node 20 or later. This checks the local workflow transformation and tenant guard without contacting any provider. The instructions above require separate live verification.

## Partner practice assessment

Use these exercises to prepare for a customer handoff. This self-assessment grants no official certification or partner privileges. Record each result as demonstrated, pending or blocked with the date, reviewer and a private evidence reference. A missing result stays pending.

1. **Scope** — Draw the authorized route. Identify the current provider, who can restore it, and which actions may send messages or incur costs.
2. **Setup** — Show the business, agent, assigned line and correct workspace in a read-only check. Explain why a successful connector login cannot prove the phone rings.
3. **Test** — Call from a second phone. Ask for twenty chairs and correct it to twelve. Verify the final quantity at the intended destination. Check the actual recipient and restore any temporary settings.
4. **Failure drill** — Demonstrate an unanswered handoff and the fallback. Repeat an event safely. Show why a mismatched business cannot read another tenant’s record.
5. **Repeat independently** — Have the owner run a fresh test and locate the result without your help. Demonstrate rollback on a test route and retest it.

Only claim the tested scope. Review any blocked items before cutover. For customer onboarding options see the [partner guide](https://www.kaicalls.com/docs/api/partner-onboarding).
