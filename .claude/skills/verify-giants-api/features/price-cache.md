# Price cache

The first request of the day for a ticker fetches about 88 months of daily prices from Equibles, in pages of up to 500 rows (four requests per ticker). It stores them in Postgres as a `Tickers` row with the ticker and today's date, and every later request that day finds that row and reuses the stored prices instead of calling Equibles again. The lookup is by ticker and date; the table has no unique constraint on them. A row for today that does not reach back the full window (stored before the window grew) is fetched again once and replaced.

## Sub-features

- `cache-fill` stores one `Tickers` row per newly fetched ticker, dated today.
- `cache-hit` serves repeat requests the same day from Postgres, adding no rows and returning in milliseconds.
- `cache-shared` reuses tickers that strategies share (VAA and DAA: SPY, VWO, LQD, SHY, IEF; HAA also reuses SPY, IWM, VEA, VWO, VNQ, IEF, TLT) across strategies.

## How to get to it (user POV)

- Any scores or report request (`GET /api/v1/assets…?strategy=…`) fills or reuses the cache.
- The weekday 06:00 cron warms it for both strategies (not drivable here).

## Driving it with verify-giants-api

Preconditions:

- `$S/quota.sh` exits 0 (this recipe spends 80 Equibles requests).
- A fresh instance from `$S/launch.sh`, and `$S/doctor.sh` exits 0 showing `0 cached rows`.
- `S=.claude/skills/verify-giants-api/scripts` in the shell.

- **Empty cache.** Run `$S/capture.sh db cache-0-before`. It reports `0 cached rows`.
- **Fill.** Run `$S/capture.sh http cache-1-vaa GET '/api/v1/assets/reports?strategy=VAA'`. Status is `200`, and `cache-1-vaa.status.txt` shows a time above 1 s.
- **Rows written.** Run `$S/capture.sh db cache-2-after`. It reports `7 cached rows` (AGG, IEF, LQD, SHY, SPY, VEA, VWO). Each has today's `date` as `yy-MM-dd`, about 1,590 `price_rows`, and a `newest` date of the last trading day before today.
- **Hit.** Run `$S/capture.sh http cache-3-repeat GET '/api/v1/assets/reports?strategy=VAA'`. Status is `200`, the time is under 0.1 s, and the body is identical: `diff <evidence>/cache-1-vaa.txt <evidence>/cache-3-repeat.txt` prints nothing.
- **No new rows.** Run `$S/capture.sh db cache-4-after-repeat`. It still reports `7 cached rows`.
- **Shared across strategies.** Run `$S/capture.sh http cache-5-daa GET '/api/v1/assets?strategy=DAA'`, then `$S/capture.sh db cache-6-after-daa`. It reports `17 cached rows`: 10 new DAA tickers, with no second row for the five tickers VAA and DAA share (SPY, VWO, LQD, SHY, IEF).
- **HAA adds three.** Run `$S/capture.sh http cache-7-haa GET '/api/v1/assets?strategy=HAA'`, then `$S/capture.sh db cache-8-after-haa`. It reports `20 cached rows`: 3 new tickers (TIP, BIL, DBC), with no second row for the seven HAA tickers already cached (SPY, IWM, VEA, VWO, VNQ, IEF, TLT). IEF is in HAA's offense and defense groups but is stored once.
- **Proof.** Keep the seven `db` snapshots and the status files showing slow-then-fast timing.

## Gotchas

- Lookups of the same ticker that are in flight share one fetch (`PriceService`), so DAA's double-listed VWO and LQD are fetched and stored once even on an empty cache. `src/price/price.service.spec.ts` covers this; the live recipe runs VAA first, so it does not exercise it.
- The cache key is the server's local date formatted `yy-MM-dd` (for example `26-11-10`), not ISO. A run that crosses local midnight re-fetches everything.
- The stored `raw` array is newest-first, as Equibles returns it. `newest` in the snapshot is `raw[1]`.
- A fresh instance always starts empty, so every verification run spends real Equibles requests (28 for VAA, 40 more for DAA, 12 more for HAA: four pages per ticker) out of 100 per key per day. Don't loop launches.
- With the quota spent, an uncached request returns `500` with `"message": "Equibles <TICKER>: Request failed with status code 429"` in about 1 s (a 429 is not retried) and caches nothing. Already cached tickers keep working, so a pass can still prove the VAA half. Run `$S/quota.sh` to see the remaining count and the reset time.
