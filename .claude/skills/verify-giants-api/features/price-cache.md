# Price cache

The first request of the day for a ticker fetches about 88 months of daily prices from Equibles, in pages of up to 500 rows (four requests per ticker). It stores them in Postgres as a `Tickers` row with the ticker and today's date, and every later request that day finds that row and reuses the stored prices instead of calling Equibles again. The lookup is by ticker and date; the table has no unique constraint on them. A row for today that does not reach back the full window (stored before the window grew) is fetched again once and replaced.

The server asks for all 25 tickers as soon as it starts (for `/plans`), so the cache fills without a request.

## Sub-features

- `cache-fill` stores one `Tickers` row per newly fetched ticker, dated today.
- `cache-hit` serves repeat requests the same day from Postgres, adding no rows and returning in milliseconds.
- `cache-shared` reuses tickers that strategies share (VAA and DAA: SPY, VWO, LQD, SHY, IEF; HAA also reuses SPY, IWM, VEA, VWO, VNQ, IEF, TLT) across strategies.

## How to get to it (user POV)

- Any scores or report request (`GET /api/v1/assets…?strategy=…`) fills or reuses the cache.
- Starting the server fills it for every ticker. A new close, looked for every half hour, replaces the rows.

## Driving it with verify-giants-api

Preconditions:

- `$S/quota.sh` exits 0 (this recipe spends about 101 Equibles requests).
- A fresh instance from `$S/launch.sh`, and `$S/doctor.sh` exits 0.
- `S=.claude/skills/verify-giants-api/scripts` in the shell.

- **Fill.** Run `$S/capture.sh http cache-1-plans GET '/api/v1/plans'`. It waits for the load that began at startup (up to about 25 s) and returns `200`.
- **Rows written.** Run `$S/capture.sh db cache-2-after`. It reports `25 cached rows`, one a ticker. Each has today's `date` as `yy-MM-dd`, about 1,590 `price_rows`, and a `newest` date of the last closed trading day.
- **Hit.** Run `$S/capture.sh http cache-3-vaa GET '/api/v1/assets/reports?strategy=VAA'`. Status is `200` and the time is under 1 s.
- **No new rows.** Run `$S/capture.sh db cache-4-after-repeat`. It still reports `25 cached rows`.
- **Proof.** Keep both `db` snapshots and the status files.

## Gotchas

- Lookups of the same ticker that are in flight share one fetch (`PriceService`), covered by `src/price/price.service.spec.ts`.
- The cache key is the server's local date formatted `yy-MM-dd` (for example `26-11-10`), not ISO. A run that crosses local midnight re-fetches everything.
- The stored `raw` array is newest-first, as Equibles returns it. `newest` in the snapshot is `raw[1]`.
- A fresh instance always starts empty, so every launch spends about 101 requests out of 10,000 a day (100 on the Free plan). Don't loop launches.
- With the quota spent, an uncached request returns `500` with `"message": "Equibles <TICKER>: Request failed with status code 429"` in about 1 s (a 429 is not retried) and caches nothing. Already cached tickers keep working. Run `$S/quota.sh` to see the remaining count and the reset time.
