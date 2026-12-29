# web

Next.js 16 (App Router, React Compiler, Cache Components) with Panda CSS.
Two screens, light theme only, mobile first. The home screen (`/`) shows this
month's VAA, DAA and HAA allocations with each strategy's simulated return over
1 week, 1 month and 1, 3 and 5 years, and a watchlist of the 20 tickers with
price and daily change. A ticker (`/ticker/[ticker]`) opens a large day, week
or month candlestick chart (raw prices, volume below), its recent returns and
its momentum score in each strategy. A strategy (`/strategy/[strategy]`) holds
the analysis: the simulated value curve (1, 3 or 5 years, rebalances dotted),
this month's scores, canary scores, monthly allocation and score grids, recent
returns and per-ticker total return with drawdown. Every chart opens large with
zoom, pan and reset. Up is red and down is blue, always with a sign and a
second cue (hollow up candles, position).

It reads `GET /api/v1/assets/allocations`, `GET /api/v1/assets`,
`GET /api/v1/assets/history`, `GET /api/v1/assets/performance`,
`GET /api/v1/assets/portfolio` and `GET /api/v1/assets/candles` on the Next
server side (no CORS, the browser never calls the API). Charts use TradingView
Lightweight Charts 5.2.1 (Apache-2.0, attribution in the page footer). Data
credit: Equibles (https://equibles.com).

`GIANTS_API_URL` sets the API origin (default `http://localhost:5002`, the
server's dev port). Put it in `apps/web/.env.local` when the server runs elsewhere.

```sh
bun run dev        # from the repo root: turbo runs this with the server
bun run --filter web dev
```

`panda codegen` writes `styled-system/` (gitignored) before `dev`, `build`
and `typecheck`. Import styles from `styled-system/css`.
