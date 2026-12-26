# AiAutopsy: guide for agents

## What it is

A developer tool that audits a codebase from one button in VS Code or Cursor: detects the stack, runs tests, scans for
security, dependency, architecture, quality and performance problems, scores the result, applies safe fixes and can open
a GitHub pull request. The scanners are regular-expression rules plus `npm audit`; there is no language-model call in
the code.

## Parts (npm workspaces, TypeScript, Node 20+)

| Package | What it is |
|---|---|
| `packages/shared` | Types and constants used by both others (`src/types.ts`) |
| `packages/api` | Fastify server, default `127.0.0.1:3847` |
| `packages/extension` | VS Code extension: sidebar webview, commands, GitHub sign-in |

The extension is a thin client: it sends the workspace path to the API (`aiAutopsy.apiUrl`) and polls for progress.

## API

| Route | Purpose |
|---|---|
| `GET /health` | Status |
| `POST /audit/start`, `GET /audit/:id/status`, `/report` | Run a full audit |
| `GET /audit/history`, `/history/trends` | Past scores |
| `POST /audit/security`, `GET /audit/security/:id` | Security-only audit |
| `POST /audit/:id/fix/:issueId[/preview]`, `/fix-all-safe` | Fixes |
| `POST /github/user`, `/repos`, `/create-pr` | GitHub |
| `POST /webhook/github` | Clone and audit on push |

## Pipeline

Stages are registered in `pipeline/register-stages.ts`: understanding, stack detection, bugs and testing, test
generation, security, dependencies, architecture, code quality, performance, scoring. Each is a file in `scanners/`.
`testing` runs the audited project's `npm test`; test generation writes files into it.

`services/fix-engine.ts` only auto-fixes the rules in `SAFE_FIX_RULES`. "Fix all" creates branch `ai-audit/fix-<date>`,
edits files, runs tests and commits with `git add -A`. "Create PR" pushes that branch.

Runs live in memory. With `DATABASE_URL` set, reports and history are stored in PostgreSQL (`store/database.ts`);
without it, audit history and reports are JSON files in `audit-runs/` and security reports stay in memory.

## Run

```bash
npm install && npm run build
npm run dev:api          # API
npm run dev:extension    # or F5 in VS Code
npm run test:audit       # against a running API
npm run test:security
```

There is no unit test suite.

## Security limits to know before changing anything

- The API has no authentication and allows any CORS origin. A web page open in the same browser could call it, start an
  audit of a local path (which runs that project's tests) and apply fixes.
- `/webhook/github` does not verify a signature, and `cloneAndAudit` builds shell commands from the payload's branch and
  repository names. Treat it as unsafe to expose.
- The clone URL contains the GitHub token.

Keep the API bound to `127.0.0.1`. Fix these before hosting it anywhere.
