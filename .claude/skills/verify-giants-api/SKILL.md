---
name: verify-giants-api
description: Launch an isolated instance of the giants-strategy-bot API (apps/server, NestJS on Bun with Postgres and live Equibles prices), drive its HTTP endpoints the way the strategy report is produced, and capture proof. Use to confirm that a change to the server (strategy reports, momentum scores, price fetching or caching, config, routing) works in the running app, not just in unit tests.
---

# Verify the giants-strategy-bot API

The user-facing product is the **strategy report**: the server computes VAA/DAA/HAA/GTAA momentum scores from Equibles month-end prices and writes "what to buy" text. The HTTP API in `apps/server` is the surface you drive. `GET /api/v1/assets/reports` returns that text. The second product is the site, `apps/web`, which reads `GET /api/v1/plans`, `/gauges`, `/quotes` and `/assets/candles` on the Next server side; this skill drives the API, not the page. To see the pages, run the web app with `GIANTS_API_URL=http://127.0.0.1:5099`.

All commands run from the repo root. Helpers live in `.claude/skills/verify-giants-api/scripts/` (below, `S=.claude/skills/verify-giants-api/scripts`).

## Launch

```sh
S=.claude/skills/verify-giants-api/scripts
$S/quota.sh           # Equibles requests left today; exit 1 below 110 (a full pass)
$S/launch.sh          # optional: VERIFY_API_PORT=5099 VERIFY_PG_PORT=55432 (defaults)
```

Run `quota.sh` first. It spends one request and stops you before a pass the daily quota can't finish (see Isolation and cost).

From an empty state this:

1. Runs `initdb` for a throwaway Postgres in `.verify/giants-api/run/pgdata` on `127.0.0.1:$VERIFY_PG_PORT`, with trust auth for user `verify` and database `giants_verify`.
2. Runs `bunx prisma db update --no-advance-ref --no-interactive` into it. That is the whole schema: the `Tickers` and `Takes` tables, no seed data. The database is new and empty, so no change loses data. If Prisma 8 asks for a `--delete` consent, the target is not the throwaway database: stop.
3. Starts the real server, `bun src/main.ts` from `apps/server`, with `NODE_ENV=development` on `$VERIFY_API_PORT`.
4. Waits until the log says `Server is Running` and HTTP answers. That takes about 5 s.

It prints `launch: ready at http://127.0.0.1:5099 (evidence -> <dir>)` and records ports, PIDs and the evidence dir in `.verify/giants-api/run/state.env`. It refuses if an instance already exists or a port is taken.

**Why the preload.** `src/config/configuration.ts` loads `#env/development` (the `imports` map in `apps/server/package.json` resolves it to `config/development.ts`) unless `NODE_ENV` is `production` or `test`. The checkout's `config/development.ts` has empty database values, and the server's Joi config check rejects them, so `bun run start:dev` cannot start. `scripts/config-preload.ts` (a `bun --preload` plugin) changes only what Bun loads for that file. It keeps the developer's values, including the Equibles key, and points `database` at the throwaway Postgres. The file on disk is never written, and no product code changes. The plugin matches the resolved file path, so it works through the `#env/*` alias. If launch dies with `config-preload: expected exactly one "export const config ="`, the config file changed shape. Update the preload. If it dies with `config validate failed`, the preload did not apply: check that `configuration.ts` still loads `config/development.ts` for `NODE_ENV=development`.

Requirements: the Postgres.app tools (`initdb`, `pg_ctl`, `createdb`, `psql`, `pg_isready`) on `PATH`, plus `bun`, `jq`, `curl` and `lsof`. The Prisma contract is committed (`apps/server/src/database/contract/`; `bun run prisma:generate` rewrites it after a schema change), and `apps/server/config/development.ts` must hold a working `financeApiKey`.

## Doctor

```sh
$S/doctor.sh
```

This is read-only and exits 0 only if all of these hold:

- the recorded server PID runs this repo's `src/main.ts` and owns the API port
- our Postgres PID is ready on its port
- the `Tickers` table answers (it prints the cached row count)
- `GET /api/v1/assets?strategy=doctor` returns `400 BAD_REQUEST` (no Equibles call)
- `server.log` has no startup or unhandled errors

Run it first, and again whenever anything looks off. Never drive an instance that `doctor.sh` does not vouch for, such as a developer's `start:dev` on port 5002.

## Drive

Drive over HTTP with `capture.sh`, which saves the request, status and timing, headers, and the body (`.json`, or `.txt` for the plain-text report) to the evidence dir:

```sh
$S/capture.sh http <label> GET '/api/v1/assets/reports?strategy=VAA'   # report text
$S/capture.sh http <label> GET '/api/v1/assets?strategy=DAA'           # momentum scores JSON
$S/capture.sh db   <label>                                             # Tickers cache snapshot
$S/check-report.sh VAA <scores-label> <report-label>                   # report vs README rules
```

Routes are under the global prefix `/api` with URI version `v1`, so `/api/v1/assets…`. Strategy values are `VAA`, `DAA`, `HAA` and `GTAA`, in any case (`vaa` works too). The site's routes take no strategy: `/api/v1/plans?every=month|week|day&on=best|<day>`, `/api/v1/gauges`, `/api/v1/quotes`. `check-report.sh` re-derives the expected picks from the captured scores with jq, following the README rules rather than the app's allocation code (`src/strategy/allocation/`), and checks that the report text states them.

Feature recipes are in [`features/README.md`](features/README.md). A proof that drives one convenient entry point is incomplete when the map lists others.

## Evidence

- Location: `.verify/giants-api/evidence/<UTC stamp>/`, gitignored and created by `launch.sh`. Server, Postgres, Prisma and initdb logs are copied to `logs/` there at cleanup.
- Proof standards:
  - Drive the real HTTP path that produces the report text, not the allocation functions directly. The property test in `verify-allocation-rules` covers the logic alone.
  - Capture the action and the resulting state. Take a cache snapshot before and after, and keep the report text, the scores JSON it came from, and `check-report.sh` output.
  - Verify side effects. The load at startup must add one `Tickers` row per ticker (25), dated today as `yy-MM-dd`, and later requests must add none.
  - Mocks only where a production boundary already isolates the system: here there are none. Equibles is called for real.

## Cleanup

```sh
$S/cleanup.sh
```

This stops the server and Postgres by recorded PID and data dir (never by process name), copies logs into the evidence dir, and deletes `.verify/giants-api/run/`. It prints `evidence kept at <dir>`, and the evidence survives. Run it after every run, including failed launches. Clean up promptly: the server schedules a weekday cron job at 06:00 local time that fetches prices and spends Equibles requests.

## Isolation and cost

- One instance per checkout, since state lives in `.verify/giants-api/run`. A second checkout can run side by side with different `VERIFY_API_PORT` and `VERIFY_PG_PORT`. The developer's own Postgres on 5432 and server on 5002 are never touched.
- Side effects outside `.verify/`:
  - The app's winston logger writes to `apps/server/logs/` (gitignored). The server must run from `apps/server`, because Bun reads `tsconfig.json` from the cwd and without its decorator metadata Nest's dependency injection fails.
  - Bun loads `apps/server/.env` if it exists, but the `PORT` and `DATABASE_URL` set by `launch.sh` win.
- The server loads the prices of all 25 tickers as soon as it starts, for `/plans`. A fresh instance therefore spends about 101 Equibles requests (4 pages a ticker and one for unemployment) and needs about 25 s before `/plans` answers. Later requests the same day hit the cache.
- Equibles allows **10,000 requests per key per day** on Plus (free until about 2027-02-10) and 100 on Free, which one launch would use up. The count resets at 00:00 UTC (09:00 KST) and is shared with the developer's own server. Once it is spent, a 429 is not retried (`isTransientEquiblesError` in `src/price/equibles.client.ts`): the request returns `500` with nothing cached. Stop at the first 429 and report the rest of the pass as blocked until the reset.
- With both AI keys in the config, a running instance writes the day's AI takes at 3 or 33 minutes past the hour (`GET /api/v1/takes`). That spends a few cents of the developer's Claude credit on every fresh instance that lives that long. Its first `prisma db update` also creates the `Takes` table.
- A failed fetch is logged as an `EquiblesError` (ticker, status, message) without the axios request, so `server.log` does not hold the API key (checked 2026-11-10). Older builds dumped the request with its `Authorization: Bearer` header. `cleanup.sh` still masks bearer tokens when it copies logs into the evidence dir, as a safeguard.

## Helpers

| Script | Invocation | Purpose |
| --- | --- | --- |
| `quota.sh` | `$S/quota.sh [needed]` | one Equibles request; print today's remaining quota, exit 1 below `needed` (110) |
| `launch.sh` | `$S/launch.sh` | start Postgres + schema + server, wait for ready |
| `doctor.sh` | `$S/doctor.sh` | read-only health check of the instance |
| `capture.sh` | `$S/capture.sh http <label> <METHOD> <path>` / `$S/capture.sh db <label>` | drive one request or snapshot the cache, saving proof |
| `check-report.sh` | `$S/check-report.sh VAA\|DAA\|HAA\|GTAA <scores-label> <report-label>` | check report text against the README rules |
| `cleanup.sh` | `$S/cleanup.sh` | tear down, keep evidence (bearer tokens masked in copied logs) |
| `config-preload.ts` | used by `launch.sh` | swap in verification config without writing the config file |

Use `/pstack:maintain-verification-skill` to keep this skill and its feature map in step with the app.
