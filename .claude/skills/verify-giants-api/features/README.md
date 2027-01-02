# giants-strategy-bot verification map

This directory is the maintained source for verifying the user-facing behavior of the giants-strategy-bot API. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Run `.claude/skills/verify-giants-api/scripts/quota.sh` and require exit 0: at least 110 daily Equibles requests are left.
- Launch with `.claude/skills/verify-giants-api/scripts/launch.sh` and require `launch: ready`.
- Run `.claude/skills/verify-giants-api/scripts/doctor.sh` and require exit 0.
- A fresh instance has an empty `Tickers` cache and fills it for all 25 tickers right after it starts, in about 25 s.
- Never drive an instance that was not started by this verification run (for example a developer's `start:dev` on port 5002).

## Driving conventions

- Run everything from the repo root, with `S=.claude/skills/verify-giants-api/scripts`.
- Drive HTTP only through `$S/capture.sh http <label> <METHOD> <path>`, so every request leaves proof.
- Strategy values are `VAA`, `DAA`, `HAA` and `GTAA` (case-insensitive).
- Label captures `<feature>-<step>-<what>` so the evidence dir reads in order.
- Take a `$S/capture.sh db <label>` snapshot before and after any step that should touch the cache.

## Proof and skip reporting

- Report proof is the report text, the scores JSON from the same instance, and `$S/check-report.sh` output with exit 0.
- Cache proof is a before and an after `db` snapshot, plus the response time of the repeat.
- Record which entry point (route and strategy) each artifact came from. The label does this.
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections, in this order:

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with verify-giants-api` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

## Features

- [Strategy report](./strategy-report.md) covers the VAA, DAA, HAA and GTAA "what to buy" text, checked against the README rules.
- [Momentum scores](./momentum-scores.md) covers the per-ticker score JSON for each strategy group and its input validation.
- [Allocations](./allocations.md) covers the per-strategy allocation JSON (mode, canary, holdings) that the web dashboard draws, checked against the report.
- [Plans](./plans.md) covers the 15 strategies on any rebalancing day, the market gauges and the quotes that the site draws.
- [Price cache](./price-cache.md) covers the once-per-day Equibles fetch stored in Postgres and reused by later requests.
