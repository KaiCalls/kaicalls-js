# Find a real inbound call in n8n

1. In a private test instance import [check.json](./check.json) from file. It uses built-in nodes, runs manually and never writes to KaiCalls.
2. Create a single-business key with `calls:read`. Open **Read recent calls** and choose a Header Auth credential with name `Authorization` and value `Bearer YOUR_KEY`. Store the real value only in the credential manager. Inspect the fixed target before connecting.
3. Place an authorized fictional inbound test call. End it and note the time and ID in Call History. Run the workflow manually. Compare the time and last six ID characters with the final node. A suffix is a visual aid only. Use the complete ID for storage or deduplication.
4. No match? Check the business, permissions and whether five newer calls displaced the test. Manual execution exposes raw call data at the HTTP node. Restrict access and check your instance’s retention settings.

For continuous polling, install [n8n-nodes-kaicalls](https://github.com/KaiCalls/n8n-nodes-kaicalls) under Settings → Community Nodes if supported. The KaiCalls API credential also checks agents, so grant `agents:read` on this test credential. Connect **Call Completed** to a private destination and confirm one new call there before activating a schedule. For periodic reconciliation use the [official Sheets example](https://github.com/KaiCalls/n8n-nodes-kaicalls/tree/main/examples/call-log).
