# Allocations

The allocations route returns this month's "what to buy" decision for one strategy as JSON, so the web dashboard can draw it. It states the same decision as the text report, with the same ratios: the mode (`offense`, `defense` or `mixed`), the canary tickers with their scores, and the holdings with their ratio. It also carries the base month-end date the scores use.

## Sub-features

- `alloc-mode` is `offense` or `defense` for VAA (any offense score below 0 means defense). For DAA it is `offense` with 2 positive canaries, `mixed` with 1, `defense` with 0. For HAA it is `defense` when TIP scores 0 or less, `mixed` when some top-4 offense ticker scores 0 or less and hands its quarter to cash, otherwise `offense`. For GTAA it is `offense` with all 5 tickers above their average, `defense` with none, otherwise `mixed`.
- `alloc-canary` lists each canary with its description, score and `favorable` flag. VAA has no canary group, so its four offense tickers are listed (`favorable` is a score of 0 or more). DAA lists BND and VWO, and HAA lists TIP (`favorable` is a score above 0). GTAA has none, so the list is empty.
- `alloc-holdings` lists the tickers to buy with `ratio` in percent, and `defenseRatio`, the part of it bought as defense (HAA may hold IEF for both reasons). They sum to 100 (a DAA split into six reads 16.67 each, so 100.02).
- `alloc-validation` rejects a missing, repeated or unknown strategy with `400 BAD_REQUEST`.

## How to get to it (user POV)

- Open the web dashboard (`apps/web`), which reads this route on the Next server side.
- Call `GET /api/v1/assets/allocations?strategy=VAA`, `?strategy=DAA`, `?strategy=HAA` or `?strategy=GTAA`. Lowercase values are accepted.

## Driving it with verify-giants-api

Preconditions:

- `$S/quota.sh` exits 0, and an instance from `$S/launch.sh` with `$S/doctor.sh` exiting 0.
- `S=.claude/skills/verify-giants-api/scripts` in the shell.

- **HAA allocation.** Run `$S/capture.sh http alloc-1-haa GET '/api/v1/assets/allocations?strategy=HAA'`. Status is `200`, and `jq -c '{mode, baseDate, holdings}' <evidence>/alloc-1-haa.json` prints the mode, the base date and the holdings.
- **Matches the report.** Run `$S/capture.sh http alloc-2-haa-report GET '/api/v1/assets/reports?strategy=HAA'`. The `종목별 매수 금액 비율:` line lists the same tickers and ratios as `holdings`, and `기준일:` equals `baseDate`.
- **Ratios sum.** Run `jq '[.holdings[].ratio] | add' <evidence>/alloc-1-haa.json`. It prints 100 (DAA: 100.02 when six tickers split the offense share).
- **VAA and DAA.** Repeat with `strategy=VAA` and `strategy=DAA` (labels `alloc-3-vaa`, `alloc-4-daa`). VAA has one holding at 100.
- **Unknown strategy.** Run `$S/capture.sh http alloc-5-bad GET '/api/v1/assets/allocations?strategy=XYZ'`. Status is `400` with `"message": "BAD_REQUEST"`.
- **Proof.** Keep the three allocation JSONs, the matching report texts and `alloc-5-bad.json`.

## Gotchas

- This route calls the same price lookups as the scores route, so a fresh instance fetches live Equibles prices on the first call (see `price-cache.md`).
- The ratios are the report's own, not renormalized. Do not expect an exact 100 for a six-way DAA split.
- `baseDate` is `null` only if no ticker has an outline, which cannot happen after a successful scores call.
- The scores route (`GET /api/v1/assets`) also returns a `description` for each ticker, which the dashboard's score table shows.
