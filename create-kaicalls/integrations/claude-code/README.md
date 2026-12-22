# Connect Claude Code to the correct business

Choose one path in your local terminal. An installed client still needs authentication.

**Direct hosted MCP**

```sh
claude mcp add --transport http kaicalls https://www.kaicalls.com/api/mcp
```

Open Claude Code and run `/mcp`. Select KaiCalls and authenticate in the browser.

**Plugin with packaged commands**

```sh
claude plugin marketplace add KaiCalls/kaicalls-plugin
claude plugin install kaicalls@kaicalls
```

Restart the session and run `/kaicalls:connect`. Verify the hosted endpoint above. Select the authorized test business. Never paste keys or sign-in codes into chat.

**Read-only test prompt**

> Use only read-only KaiCalls tools. Verify the selected test business against the agent name I provide. If there is ambiguity, stop. Return only the matching agent name and the time and last six ID characters of the most recent inbound test call. Leave out caller details. Do not contact anyone, change settings, register tools or create records.

Compare the response with the same business in Call History. If the account has no calls, first check the agent and report the call check as pending. If the account is wrong, reconnect. An MCP connection does not assign a number.

[Assistant setup](https://www.kaicalls.com/help/ai-assistant) · [Plugin source](https://github.com/KaiCalls/kaicalls-plugin)
