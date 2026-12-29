# web

Next.js 16 (App Router, React Compiler, Cache Components) with Tailwind CSS 4
and Base UI.
Light theme only, mobile first. [DESIGN.md](DESIGN.md) holds the design values
and rules; read it before changing a screen.

The home screen (`/`) answers which of VAA, DAA and HAA did better. Drag the
start month and the headline, the chart and the ranking of every start month
follow, for return, deepest drop or longest time below a peak. The numbers are
worked out in `src/lib/compare.ts` from the simulated portfolios. It opens on
March 2023, the first full month after HAA was published.

The month screen (`/month`) shows what each strategy holds now, how much is offense
or defense, and the rule's reason in one sentence (`src/lib/month.ts`).

The other two screens still have the older look and will be replaced. A
strategy (`/strategy/[strategy]`) holds the simulated value curve, this month's
allocation and scores, monthly grids, recent returns and per-ticker total
return. A ticker (`/ticker/[ticker]`) opens a day, week or month candlestick
chart with its recent returns and momentum scores. Their charts open large with
zoom, pan and reset. Up is red and down is blue, always with a sign and a second
cue (hollow up candles, position).

It reads `GET /api/v1/assets/allocations`, `GET /api/v1/assets`,
`GET /api/v1/assets/history`, `GET /api/v1/assets/performance`,
`GET /api/v1/assets/portfolio` and `GET /api/v1/assets/candles` on the Next
server side (no CORS, the browser never calls the API). Charts use TradingView
Lightweight Charts 5.4.0 (Apache-2.0, attribution in the page footer). Data
credit: Equibles (https://equibles.com).

`GIANTS_API_URL` sets the API origin (default `http://localhost:5002`, the
server's dev port). Put it in `apps/web/.env.local` when the server runs elsewhere.

```sh
bun run dev        # from the repo root: turbo runs this with the server
bun run --filter web dev
bun run --filter web test
```

Styling:

- `src/app/globals.css` holds the theme. Tailwind's own colours, text sizes and
  radii are cleared there, so use only the names it lists.
- `cn()` in `src/lib/utils.ts` joins classes (clsx, tailwind-merge). A new scale
  name in the theme goes there too. Variants use `cva`.
- Interactive parts are Base UI (`@base-ui/react`), which has behaviour and no
  looks: `Button`, `ChoiceGroup` (segments, chips and tabs) and `chart/Sheet` (the
  enlarged chart). Use these before writing a raw `<button>` or `<dialog>`.
