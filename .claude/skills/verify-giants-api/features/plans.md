# Plans

The site shows 15 strategies like stocks. The server works out each one's signals, holdings and simulated line for a rebalancing plan: monthly on a day, weekly on a weekday, or daily.

## Sub-features

- `plans-best`: without a query, monthly on each strategy's best past day.
- `plans-day`: a chosen day (`every=month&on=15`, `every=week&on=3`) or `every=day`.
- `plans-validation`: a day that does not exist is refused.
- `gauges`: the six figures the strategies decide by, over 24 months.
- `quotes`: the last close, the day's change and 125 closes of 25 ETFs.

## How to get to it (user POV)

- Every screen of `apps/web`; the plan is picked from the "Rebalancing" button or a bar on a strategy's screen.
- `GET /api/v1/plans`, `GET /api/v1/gauges`, `GET /api/v1/quotes`.

## Driving it with verify-giants-api

Preconditions: `quota.sh` and `doctor.sh` exit 0.

- Open the site: `$S/capture.sh http plans-best GET '/api/v1/plans'` returns 200 with 15 strategies, `asOf` the last closed trading day, and in each strategy `finals[plan]` the largest of `finals`.
- Pick the last day of the month: `$S/capture.sh http plans-last GET '/api/v1/plans?every=month&on=31'`. The holdings of VAA, DAA, HAA and GTAA at the end of a finished month match the report of that month.
- Pick a day that does not exist: `$S/capture.sh http plans-bad GET '/api/v1/plans?every=week&on=6'` returns 400.
- Open the canary: `$S/capture.sh http gauges GET '/api/v1/gauges'` returns six rows; `isRisky` agrees with the last value and its threshold.
- Open the ETF list: `$S/capture.sh http quotes GET '/api/v1/quotes'` returns 25 rows with 125 closes each.

## Gotchas

- The first answer after a launch waits for the load that began at startup, about 25 s.
- The lines change by a day at each new close, looked for every half hour after 6 pm New York time.
- The best day is picked with hindsight and can change with a new close.
