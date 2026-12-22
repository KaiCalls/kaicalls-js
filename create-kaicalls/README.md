<p align="center">
  <a href="https://www.kaicalls.com/developers?utm_source=npm&utm_medium=create">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/create-hero-dark.webp">
      <img src="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/create-hero-light.webp" alt="KaiCalls. Start your phone app. One command makes a working project that hears about every call Kai handles. npm create kaicalls" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/create-kaicalls"><img src="https://img.shields.io/npm/v/create-kaicalls?style=flat-square&color=2563EB&label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A520.18-111827?style=flat-square" alt="Node 20.18 or newer">
  <img src="https://img.shields.io/badge/dependencies-0-111827?style=flat-square" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/license-MIT-111827?style=flat-square" alt="MIT license">
</p>

Kai answers and makes phone calls. This gives you the project on the other end: a small server that gets a signed message each time a call finishes, checks it's real, and saves it once.

## Start

```bash
npm create kaicalls@latest
```

Pick a goal and a framework. You get a `kaicalls-starter` folder, and a test with made-up calls runs right away. You don't need an account for this part, and no phone rings.

Your own code isn't touched. The new folder has to be empty.

## Prefer to click?

```bash
npx create-kaicalls@latest --wizard
```

This prints a local address. Open it for a setup guide that runs only on your computer.

<p align="center"><img src="https://raw.githubusercontent.com/KaiCalls/kaicalls-js/main/assets/create-guide.webp" alt="The setup guide. Pick what Kai should do, choose a backend, build the starter and check each step." width="92%"></p>

## Pick your framework

| Framework | Command |
|---|---|
| Express | `npx create-kaicalls@latest my-app --template express --yes` |
| Next.js and Supabase | `npx create-kaicalls@latest my-app --template nextjs --yes` |
| FastAPI (needs Python 3.10+) | `npx create-kaicalls@latest my-app --template fastapi --yes` |

Add `--goal` to get setup notes for your job: `receptionist`, `leads`, `booking`, `outbound`, `agent`, `saas` or `agency`.

## What's in the folder

- **A receiver** that checks each message's signature and ignores repeats.
- **`SETUP.md`**, with a prompt you can paste into Claude Code, Codex or Cursor to fit it into your app.
- **`integrations/`**, with examples for n8n, HubSpot, GoHighLevel, WordPress and Claude Code.

Test it again any time with `npx create-kaicalls@latest --test my-app`.

## Connect a real phone line

1. [Get an API key](https://www.kaicalls.com/dashboard/settings/api-keys?utm_source=npm&utm_medium=create). Give it `agents:read` and `webhooks:write`.
2. Set `KAICALLS_API_KEY` in your terminal, then run `npx create-kaicalls@latest --check`. It only reads.
3. Put your server on an HTTPS address and [subscribe it to `call.completed`](https://www.kaicalls.com/docs/api?utm_source=npm&utm_medium=create).
4. Call your line from another phone and look for that call in your app.

The starter never buys numbers, places calls, sends texts or deploys anything.

## Want to place calls from code?

Use [`npm install kaicalls`](https://www.npmjs.com/package/kaicalls) for JavaScript or [`pip install kaicalls`](https://pypi.org/project/kaicalls/) for Python.

Questions? Email [support@kaicalls.com](mailto:support@kaicalls.com). The code is MIT licensed. The KaiCalls name and artwork belong to KaiCalls. Font licenses are in `wizard/`.
