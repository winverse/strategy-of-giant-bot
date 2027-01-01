**English** | [한국어](README.ko.md)

# Motivation

The COVID-19 crash in 2020 and the Russia–Ukraine war in 2022 showed me firsthand how much asset allocation matters. I built this after reading Kang Hwan-guk's book [The Giant's Portfolio (거인의 포트폴리오)](http://www.kyobobook.co.kr/product/detailViewKor.laf?ejkGb=KOR&mallGb=KOR&barcode=9791190977432&orderClick=LEa&Kc=).  
Of the strategies introduced in the book, this project uses [VAA](https://allocatesmartly.com/vigilant-asset-allocation-dr-wouter-keller-jw-keuning/) and [DAA](https://indexswingtrader.blogspot.com/2018/07/announcing-defensive-asset-allocation.html).

## [VAA Strategy](https://allocatesmartly.com/vigilant-asset-allocation-dr-wouter-keller-jw-keuning/)

- Offensive assets: SPY (S&P 500), VEA (developed markets), VWO (emerging markets), AGG (US aggregate bonds)
- Defensive assets: SHY (US short-term Treasuries), IEF (intermediate-term Treasuries), LQD (corporate bonds)
- Buy the one offensive asset with the highest momentum score.
- If any of the four offensive assets has a negative momentum score, switch to defensive assets.
- Among the defensive assets, buy the one with the highest momentum score.

## [DAA Strategy](https://indexswingtrader.blogspot.com/2018/07/announcing-defensive-asset-allocation.html)

- Canary assets: BND (US aggregate bonds), VWO (emerging markets)
- Offensive assets: SPY (S&P 500), IWM (Russell 2000), QQQ (Nasdaq), VGK (Europe), EWJ (Japan), VWO (emerging markets), VNQ (REITs), GSG (commodities), GLD (gold), TLT (US long-term Treasuries), HYG (high-yield bonds), LQD (corporate bonds)
- Defensive assets: SHY (US short-term Treasuries), IEF (US intermediate-term Treasuries), LQD (corporate bonds)
- The canary assets set the offensive allocation, by how many have a positive momentum score (2: 100%, 1: 50%, 0: 0%).
- Split the offensive allocation equally among the top offensive assets by momentum score (100%: top 6, 50%: top 3).
- Put the rest in the defensive asset with the highest momentum score.

## [HAA Strategy](https://indexswingtrader.blogspot.com/2023/02/introducing-hybrid-asset-allocation-haa.html)

Hybrid Asset Allocation (Keller & Keuning, 2023, [also on AllocateSmartly](https://allocatesmartly.com/hybrid-asset-allocation/)) came out after the book, so it is not in it.

- Canary asset: TIP (TIPS, inflation-protected Treasuries)
- Offensive assets: SPY (S&P 500), IWM (Russell 2000), VEA (developed markets), VWO (emerging markets), VNQ (REITs), DBC (commodities), IEF (intermediate-term Treasuries), TLT (long-term Treasuries)
- Defensive (cash) assets: BIL (US 1-3 month T-bills), IEF (intermediate-term Treasuries)
- If the canary's momentum score is 0 or below, put everything in the defensive asset with the higher momentum score.
- Otherwise buy the top 4 offensive assets by momentum score, 25% each.
- A top-4 asset with a momentum score of 0 or below gives its 25% to the defensive asset with the higher momentum score.
- HAA scores momentum as the plain average of the 1, 3, 6 and 12 month returns (13612U), not the weighted score below.

## [GTAA Strategy](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=962461)

Global Tactical Asset Allocation (Faber, 2007), the five-asset version. It is not in the book either.

- Offensive assets: SPY (S&P 500), VEA (developed markets), IEF (intermediate-term Treasuries), VNQ (REITs), DBC (commodities), 20% each
- Cash asset: BIL (US 1-3 month T-bills)
- Keep an asset if its month-end price is above its 10-month average, the simple average of the last 10 month-end prices with the current one included.
- An asset at or below its average gives its 20% to BIL.
- GTAA uses no momentum score. The API and the report give the distance from the 10-month average in percent instead.

## Other strategies on the site

The web app also shows these. Their rules are in `apps/server/src/plan/signals.ts` and `catalog.ts`.

| Strategy | Rule |
| --- | --- |
| Dual Momentum (GEM), Antonacci 2014 | SPY against BIL over 12 months, then the better of SPY and VEU; else AGG |
| Accelerating Dual Momentum (ADM), Hanly 2018 | the better of SPY and SCZ by the average of 1, 3 and 6 months; if both are at or below 0, the better month of TLT and TIP |
| PAA, Keller & Keuning 2016 | a sixth to IEF for each of 12 ETFs at or below the average of its last 13 month-end prices, the rest in the top 6 |
| BAA-G4 and BAA-G12, Keller 2022 | if SPY, VWO, VEA and BND all score above 0, the top 1 of 4 or top 6 of 12; else the top 3 of 7 safe ETFs |
| LAA, Keller 2019 | IWD, GLD, IEF and QQQ, 25% each; QQQ becomes SHY when unemployment is above its 12-month average and SPY below its 200-day average |
| 200-day average | SPY above its 200-day average, else BIL |
| All Weather, Permanent Portfolio, Golden Butterfly, Buffett 90/10 | fixed weights, put back at the end of every year |

On the site any strategy with a signal can be rebalanced monthly on any day, weekly on any weekday, or daily. The report stays on month-ends.

## 60/40

A reference line, not a strategy: SPY 60% and AGG 40%, put back to those weights at the end of every December.

## [Momentum score](https://ycharts.com/glossary/terms/momentum_fractile)

```
(12 * (p0 / p21 – 1)) + (4 * (p0 / p63 – 1)) + (2 * (p0 / p126 – 1)) + (p0 / p252 – 1)
```
> Where p0 = the asset’s price at today’s close, p1 = the asset’s price at the close of the previous trading day and so on. 21, 63, 126 and 252 days correspond to 1, 3, 6 and 12 months.

This project uses month-end, dividend-adjusted closing prices, and rebalances at the end of every month. VAA and DAA use the weighted score above; HAA uses the 13612U average described in its section, and GTAA the 10-month average in its own.

# Stack

## Frontend
 - Next.js 16 (App Router, React Compiler)
 - Tailwind CSS 4, Base UI
 - [TradingView Lightweight Charts™](https://www.tradingview.com/), Copyright (c) 2025 TradingView, Inc.

## Backend
 - NestJS 12 on Fastify 5
 - Prisma 8 (PostgreSQL)

## Data
 - [Equibles](https://equibles.com): stock market data API
- [data.go.kr 15094806](https://www.data.go.kr/data/15094806/openapi.do), Financial Services Commission of Korea: daily prices of ETFs listed in Korea

## Tooling
 - Bun (runtime, package manager, test runner)
 - Turborepo: `apps/server`, `apps/web`
 - TypeScript 7, Biome

# Development

```sh
bun install
bun run dev        # server and web (Turborepo)
bun run test       # server tests
bun run build      # dist/main.js and the Next.js build
bun run check      # Biome
```

The server reads `apps/server/config/development.ts` (gitignored; copy `config/default.ts` and fill it in). Run `bun run prisma:push` in `apps/server` after a change to the tables.

Sign-in needs an OAuth client of the type web application from [Google Cloud](https://console.cloud.google.com/auth/clients), with the redirect URI `<site>/auth/google/callback`. The site is `siteUrl` in the config, `http://localhost:3000` when left out; open it at exactly that address.

# Docker

```sh
cp .env.example .env       # fill it in
docker compose up --build  # Postgres, the tables, the server and the site
```

The site is at `http://localhost:3000`, on this machine only; the server and the database stay inside. `apps/server/Dockerfile` and `apps/web/Dockerfile` also build on their own from the repository root.

With `NODE_ENV=production` the server reads environment variables only (`apps/server/src/config/environment.ts`), and the images hold no keys. The first start spends about 101 Equibles requests.

# Server structure

`apps/server/src` is grouped by domain.

- `strategy/`: momentum scores, VAA/DAA/HAA/GTAA allocation, the simulated returns and the 60/40 reference, the text report, HTTP routes and the schedule
- `plan/`: the 16 strategies of the site on any rebalancing day, their simulated lines, the market gauges and the small quotes (`/plans`, `/gauges`, `/quotes`)
- `take/`: the AI line on home, why the strategies stand where they do; Claude writes it once a day and Gemini checks it (`/takes`). Needs `geminiApiKey` and `claudeApiKey`; without them the site shows none
- `investor/`: what six well-known investors bought and sold, from their quarterly 13F filings on SEC EDGAR (`/investors`). Needs `secUserAgent` (`SEC_USER_AGENT`), a name and email address the SEC asks of every program; without it the site leaves them out
- `user/`: sign-in with Google, sessions and each reader's watchlist (`/sign-in/google/*`, `/session`, `/me`). Needs `googleClientId` and `googleClientSecret`; without them only the watchlist is closed
- `plan/korea.ts`: six of those strategies bought with ETFs listed in Korea, in won (`/plans/korea`; `null` without `PUBLIC_DATA_KEY`). The site shows them in Korean only
- `price/`: Equibles prices and their daily cache, and prices in Korea (`korea.client.ts`, kept in memory)
- `config/`, `database/`, `logger/`, `common/`: code that every domain shares

Rules:

- Inside a domain, subfolders (`allocation/`, `momentum/`, `report/`) hold plain functions only: no dependency injection, database, API calls or current-time reads. Nest files (`*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.client.ts`) sit directly in the domain folder.
- A domain uses another domain only through its service and types.
- Unit tests sit next to the code (`vaa.ts` → `vaa.spec.ts`). HTTP tests and shared fixtures live in `apps/server/test/`. Test descriptions are written in Korean.
- `bun test` runs every test. `bun run test:unit` and `bun run test:e2e` run one kind.

# Milestone
- [X] Fetch data for each ticker
- [X] Organize data for each ticker (outline)
- [X] Calculate momentum scores from the outline
- [X] Build the text report from momentum scores
- [X] Docker
- [ ] Deploy to AWS
- [X] Plan and build the frontend

