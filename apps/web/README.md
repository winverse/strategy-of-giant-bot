# web

The Stratitan site: Next.js 16 (App Router, React Compiler) with Tailwind CSS 4
and Base UI, in Korean (`/ko`) and English (`/en`). Light theme only.
[DESIGN.md](DESIGN.md) holds the design rules; read it before changing a screen.

| Path | Screen |
| --- | --- |
| `/` | home: prices, the top 3 strategies, canary, ranking |
| `/screener` | all 16 strategies and 60/40, ranked |
| `/strategies/[name]` | one strategy like a stock: chart, holdings, returns by rebalancing day, years, rules |
| `/holdings` | what every strategy holds now and held before |
| `/canary` | how much of the money the strategies moved to safety, and the figures they decide by |
| `/stocks`, `/stocks/[ticker]` | the ETFs; candles with indicators |
| `/watchlist` | each reader's hearts |
| `/privacy` | the privacy policy |

- `src/proxy.ts` sends a path without a language to the reader's one. The
  language, the rebalancing plan and the gain and loss colours are cookies
  (`src/lib/settings.ts`, `src/lib/actions.ts`).
- Pages fetch `GET /api/v1/plans`, `/gauges`, `/quotes` and `/assets/candles` on
  the Next server (no CORS, the browser never calls the API) and `src/lib/views.ts`
  keeps only what the screen draws. Everything a reader changes on a screen is
  worked out in the browser (`src/lib/series.ts`), except the plan, which the
  server simulates.
- All text is in `src/lib/words.ts`, each in both languages.
- Candles use TradingView Lightweight Charts 5.4.0 (Apache-2.0, its logo on
  the chart is the attribution). Data credit: "Data by Equibles" beside prices.

`GIANTS_API_URL` sets the API origin (default `http://localhost:5002`, the
server's dev port). Put it in `apps/web/.env.local` when the server runs elsewhere.

```sh
bun run dev        # from the repo root: turbo runs this with the server
bun run --filter web dev
bun run --filter web test
```
