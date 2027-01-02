# Plan: Stratitan, the public site

Written 2026-12-30. The owner approved this plan and the boards in `docs/design/` on 2026-12-30, so the real app follows them now.

- **Decided**: said by the owner.
- **Proposed**: chosen here, usually because Toss Securities does it that way. Say so if one is wrong.

## What it is

Toss Securities, with strategies in the place of stocks. Fifteen ETF strategies are listed, ranked and charted the way a brokerage lists stocks; the ETFs are inside each strategy.

**Decided**

- The name is Stratitan (strategy + titan), written in English on the Korean screens too. The logo is a block S with one square on its shoulder: `docs/design/logo.svg`, and `logo-small.svg` at 16 px.
- Follow Toss Securities closely. Red is the main colour.
- Home lists strategies. A strategy opens like a stock. Its ETFs open from there.
- More strategies, the widely known ones included, shown as a ranking. Home shows the top 3; the rest are on the strategies page.
- PC, tablet and mobile.
- Korean and English, chosen by the reader. English has to read well on its own: Equibles, who provides the data, will be shown the site.
- Widely used chart tools only (Bollinger Bands and the like).
- Order: plan, design system, plan flow and design flow, approval, code, Dockerfiles. Deployment comes later, with Pulumi.
- Charts before text.

**Left out**

- Orders, order book, feed, community, news: this site gives no trading.
- Any sign-in other than Google. Apple can be added later.
- Live prices: there is one close a day.
- Drawing tools, Fibonacci, Ichimoku, stochastics and the other hundred indicators.
- Dark mode: later. The tokens are named by use so it can be added.

## Who comes, and for what

| Reader | Question | Screen |
| --- | --- | --- |
| Someone choosing a strategy | Which one did better, and how far did it fall? | Home |
| Someone about to buy | Is this a time to be careful? | Canary |
| Someone following one | What do I hold now? | Holdings, Strategy |
| Someone doubting one | Was it like that every year? When did it switch? | Strategy |
| Someone looking at an ETF | How did it move, and who holds it? | ETF |
| Equibles | What did they build with our data? | Any, in English |

## Screens

| Path | Screen | Toss Securities counterpart |
| --- | --- | --- |
| `/` | Home: price strip, chart and ranking of the top 3 | Home, live chart |
| `/screener` | Strategies: the whole ranking, by period, order and kind | `/screener` |
| `/holdings` | Holdings: the previous ones beside the current ones, the 1-month return, and the asset mix of the last 12 months | My investments |
| `/canary` | Canary: whether now is a time to be careful, how such days went before, and why | none |
| `/strategies/{name}`, `/history`, `/rules` | Strategy: chart, holdings, monthly holdings, rules | `/stocks/{code}/order` and its tabs |
| `/stocks` | ETFs: all 25, by kind | Stock screener |
| `/stocks/{ticker}` | ETF: candles, indicators, which strategies hold it | `/stocks/{code}/order` |
| `/watchlist` | The signed-in reader's own watchlist (mobile tab) | Watchlist |
| over any screen | Search, settings (language, colours of up and down) | Search, settings |

**Strategies.** Eleven trade on a signal and follow the rebalancing plan below. Four hold fixed weights, reset on the last trading day of each year. Only S&P 500 holds SPY and never trades: the plainest thing to hold any strategy against. 60/40 is the reference and has no rank.

| Name | What it does | Made by |
| --- | --- | --- |
| HAA | TIP decides; top 4 of 8 by 13612U, each below 0 goes to BIL or IEF | Keller & Keuning 2023 |
| DAA | BND and VWO decide; top 6 of 12 | Keller & Keuning 2018 |
| VAA | All four offensive ETFs decide; top 1 | Keller & Keuning 2017 |
| GTAA | Five ETFs, each against its 10-month average | Meb Faber 2007 |
| GEM | SPY against BIL over 12 months, then the better of SPY and VEU; else AGG | Antonacci 2014 |
| ADM | Average of 1, 3 and 6 months, SPY or SCZ; both at or below 0, the better month of TLT and TIP | Steve Hanly 2018 |
| PAA | Twelve ETFs against their 12-month averages (13 prices); a sixth to IEF for each at or below, the rest in the top 6 (PAA2) | Keller & Keuning 2016 |
| BAA-G4, BAA-G12 | SPY, VWO, VEA and BND by 13612W decide; top 1 of 4 or top 6 of 12 by price over the average of 13 prices; else the top 3 of 7 safe ETFs, any below BIL replaced by BIL | Keller 2022 |
| LAA | IWD, GLD, IEF and QQQ, 25% each; QQQ becomes SHY when unemployment is above its 12-month average and SPY below its 200-day average | Keller 2019 |
| 200-day average | SPY above its 200-day average, else BIL | common rule |
| All Weather | VTI 30, TLT 40, IEF 15, GLD 7.5, DBC 7.5 | Ray Dalio |
| Permanent Portfolio | VTI, TLT, BIL, GLD, 25 each | Harry Browne |
| Golden Butterfly | VTI, IWN, TLT, SHY, GLD, 20 each | Portfolio Charts |
| Buffett 90/10 | SPY 90, SHY 10 | Warren Buffett |
| Only S&P 500 | SPY 100, never traded | John C. Bogle, 1976 |
| AI-Glide | SPY, QQQ and GLD by trend, less when losses grow, the rest in BIL | our own, designed by AI models |

- The server has all of them (`apps/server/src/plan/`), with the same results as the prototype's `scripts/design/build-plans.ts` on every day and plan (2026-12-30). A second program written apart gave the same holdings on all 1,545 days (10,815 of 10,815, 2026-12-30).
- Rules were read from descriptions of the papers (CXO Advisory, Allocate Smartly, Index Swing Trader), not from the papers. EEM, IYR, EFA and AGG in some of them are VWO, VNQ, VEA and BND here.
- LAA also needs US unemployment. Equibles serves it (`GET /v1/economic/series/UNRATE/observations`), the same figures as FRED in all 102 months from June 2018; It counts from the 10th of the next month; October 2025 is blank and is skipped.
- Five ETFs are new to the Equibles requests: VTI, VEU, SCZ, IWD and IWN.
- **Decided: ranks use the last day of the month for every signal-based strategy**, on home and on the strategies page, unless the reader picks a day. The best past day stays the default everywhere else. Each one's own best day would mix in the luck of the day and change the order a lot. A strategy's own page therefore shows another return than its rank, and the ranking says why in one line. A weekly plan ranks on Fridays.
- Left out: the magic formula, F-score and other stock-picking rules, which need company accounts and not ETF prices.

**Rebalancing plan**, one setting for every screen: monthly on a day (1 to 30 or the last day), weekly on a weekday, or daily. The default is monthly on each strategy's best day.

- A day that is not a trading day moves to the trading day before. The signal and the trade both use that day's close, as the server does now at month-ends. Scores look back to the same day 1, 3, 6 and 12 months earlier (GTAA: 10 months in a row); the last trading day of a month looks back to month-ends, so "last day" gives exactly the server's results today.
- Best day: the highest final value over the whole data (six years), picked with hindsight. The screens say so. Checked on 2026-12-30: the best day of 2021-2023 ranked 14th to 20th of 31 days in 2024-2026, so the default flatters the past and promises nothing. The published rules of all four strategies rebalance at month-end.
- The strategy screen shows one bar a day; pressing a bar changes every chart. It also shows how often the holdings change in a year, and about what the fees come to at 0.1% of each purchase and sale, because costs are left out of the returns and daily plans trade most.
- The Discord report still follows month-ends. Changing it is a separate decision.
- The server works it out: `GET /api/v1/plans?every=month|week|day&on=best|<day>`.

**Sign-in** is Google only, and only the watchlist needs it; every other screen is open. Each reader sees their own list, on any device.

- Pressing a heart while signed out opens the sign-in sheet, and that item is saved right after signing in. The watchlist screen shows the Google button until then. Nothing is kept in the browser.
- Tables: `Users` (id, Google's account id unique, email, name), `WatchItems` (user, strategy or ETF name, added at; one row per user and name; deleted with the user) and `Sessions` (user, hashed token, expires at after 30 days).
- Built in `apps/server/src/user` and `apps/web/src/app/auth`: the authorization code flow with PKCE. The web server keeps the state and the verifier in a ten-minute cookie, and asks the API for everything else.
- The server takes the user from the session cookie only (HttpOnly, Secure, SameSite=Lax), never from the request, so no one can read or change another reader's list. Names are checked against the known strategies and ETFs.
- The account sheet has sign out and delete account (which deletes the list and the sessions).
- Before launch: a Google OAuth client for the real address (the current one accepts only `http://localhost:3000` and test users), and the privacy policy page (`/privacy`, built) finished with a contact address (`CONTACT_EMAIL`), the date it takes effect and where the site is hosted.

Addresses carry no language, as on Toss Securities: each page answers in the browser's language, Korean for Korean and English for every other. `/ko/...` and `/en/...` also work, for links and search engines, and keep that language afterwards. The choice can be changed in settings only, and is remembered.

### Home

- **Price strip**: SPY, QQQ, VEA, TLT and GLD with a small line and the day's change.
- **Chart**: the top 3 strategies and 60/40 from one day.
- **Ranking** under it: the same three rows and 60/40, with rank, strategy, return, small line, max drawdown and holdings now. The period (1M, 6M, YTD, 1Y, 5Y, Max) and the order (return, smallest drawdown) change which three are shown. A button leads to the strategies page.
- **Beside the chart** (PC, home only): the canary of the four highest signal-based strategies and the four ETFs held most. The two columns start and end on the same lines, and the ranking under them takes the full width. Other screens use the full width; repeating the list beside the same holdings left holes.
- The day of the prices and the rebalancing plan stand above everything.

### Strategies

- The whole ranking, 18 rows, with the same period and order as home, and a filter: all, signal-based, fixed mix. 60/40 stands at its place without a rank, so one sees who beat it.
- On a phone the tabs are home, strategies, holdings, canary and watchlist; the ETF list opens from the end of the price strip on home.

### Canary

- **Decided**: a tab that says whether now is a time to be careful, from the percent of all strategies in defense, with the canaries each strategy uses.
- **Proposed**: the percent is the mean of each strategy's defense share at its latest rebalance (`defenseRatio` of its holdings), each of the eleven signal-based strategies counting the same. LAA moves a quarter at most. A half switch in DAA counts as half.
- HAA watches TIP; DAA watches BND and VWO; VAA's four offensive ETFs are its canaries. GTAA, PAA and ADM have none, so the ETFs they choose from are shown. LAA also watches US unemployment.
- **Decided**: chart the figures the strategies decide by, and only those. Six small charts over 24 months, each with its threshold and the risky side filled: US unemployment against its 12-month average (LAA), SPY against its 200-day average (LAA, 200-day), the 1-year return of SPY less BIL (GEM), and the scores of TIP (HAA), BND (DAA, BAA) and VWO (DAA, VAA, BAA). VIX, rates and inflation stay out until a strategy uses them.
- These charts show the latest close; the list of strategies under them shows the values on each one's rebalancing day, so the two can differ. A line on the panel says so.
- **Decided**: the screen says how careful to be, not when to trade. Trading at each 50% crossing earned less than holding SPY, and the crossings often turned back within days, so the two lines and the list of crossings are gone.
- From 40% in defense it is a time to be careful. Past 40%, more defense did not mean more risk, so there is one line and not a scale. The 40% was picked on 2021–2026; careful days were also followed by falls about twice as often in 2008–2020, and on each of the seven rebalancing days tried.
- It opens with the verdict beside two bars: the share of days after which SPY closed over 7% lower within three months, on careful days and on the others. They are worked out from the closes each time, for the rebalancing day picked. They are records, not odds for today, so neither bar is marked as now.
- Under it, SPY with the careful days shaded, over the one line of the share in defense; then the reader's own strategies with their next signal day, or the nearest three when none is on the watchlist. Home's canary card shows the same verdict.
- Careful wears the colour of a fall, which changes with the language. The screen says it is not investment advice.

### AI-Glide (our own strategy)

- **Decided**: strategies designed by AI models carry the prefix `AI-`. The first one replaces our canary strategy, which read the signals of eleven others, needed a memory of its last state and traded a day later than the rest.
- Budgets: SPY 50, QQQ 25, GLD 25. Half of each always stays. The other half follows how many of the last 1 to 12 months the ETF beat T-bills over. When the basket's downside volatility over 60 trading days is above 12% a year, all three shrink by the same ratio. The rest is in BIL, and weights are whole percents.
- It is a plain function of one day's closes, so it rebalances on any day like the others. It is not one of the published signal strategies, so it stays out of the canary's average and of home's top 3.
- How it was made: Claude, GPT, Grok and Gemini each sent two rules without seeing the others', then one more each after all results were shared. The tests were fixed first, on 2001-2007 and 2008-2026 over all 31 monthly days: median drawdown within 25% and the worst day within 30%, more than a SPY/BIL mix as volatile in each of three periods, the same drawdown limit when a parameter moves by about a fifth, and, added before the second round, the same rule on ETFs of other countries. None of the first eight passed; of the last four only this one did.
- What it does not do: it earned no more than its own average mix held still, and less than SPY; it cut the deepest fall by about a third. After Korean tax it trailed SPY. In the final vote GPT was for it, Grok and Gemini against publishing it for that reason. The page says all of this but the vote, and opens with Only S&P 500 and the average mix beside it.
- Gold before November 2004 was stood in for by T-bills, and other ETFs not yet listed by Treasury yields and country funds.

### Strategy

- Name, return over the period, one line of facts: yearly average, deepest fall, volatility, months up.
- **Chart**: line, compare with up to three others or 60/40, fall from the peak underneath.
- **Current holdings**: the right column on PC, where Toss has the order form. Each holding opens its ETF.
- **By year**, **Monthly holdings** and **Rules** (what it watches, buys and hides in, as a diagram).

### ETF

- Day, week and month candles with volume.
- Indicators: moving averages (5, 20, 60, 120), Bollinger Bands (20, 2), RSI (14), MACD (12, 26, 9), and the 10-month average, which GTAA decides by.
- The 10-month average is worked out on dividend-adjusted month-end closes, so it is drawn on adjusted prices only. The prototype leaves it out.
- The five strategies holding most of it now, and the months each one held it.

## Languages

- Every text, number, date, ETF name, chart label, page title and error exists in both. Nothing falls back silently: a missing text fails the build.
- Korean copy is checked by agy and GPT before it ships. English too.
- Korean starts with gains red and losses blue, English with gains green and losses red, always with a sign. A setting changes it, remembered for each language on its own.
- The brand is a darker red than a gain, and never colours a price.

## Data

- ETF charts: TradingView's Lightweight Charts (Apache 2.0). Its licence asks for the notice and a link to tradingview.com on the page; the library's own logo on the chart is the link, and the notice is in the code and the README.
- Equibles credit: a small "Data by Equibles" link beside the prices on every screen that shows them. Its text has to stay; a logo alone does not meet the condition we were given.
- TradingView's library only draws. The candles are Equibles prices, and the moving averages, Bollinger Bands, RSI and MACD are worked out in our own code. Equibles also serves them (`GET /v1/stocks/{ticker}/technicals`, 66 indicators, up to 10 a request); it has no price chart to place on a site, only earnings call widgets. Checked on 2026-12-30.
- Strategies with a K- name are bought with ETFs listed in Korea and shown in Korean only, in a list of their own (`/screener?market=kr`), so returns in won and in dollars are never ranked together. Signals still come from the US ETFs; each trade uses the next close in Korea. Each ETF is the one that holds the same thing at the lowest full cost (fees, other expenses and trading), weighed with how easily it trades. Four were listed after 2020, so an older ETF's moves stand in until their first day, and the strategy page names both with the date. Only strategies whose every ETF has a counterpart are made: HAA, GTAA, MA200, AW, PP and BUF. DBC has none, and its share stays in dollar cash.
- Prices in Korea: the Financial Services Commission's open data, a business day late. Distributions are put back from each day's base price.
- Prices: Equibles, credited on every screen. Dividend-adjusted closes on the rebalancing days decide the strategies; candles show prices as traded.
- Returns are simulated and leave out costs and taxes. Every screen with a return says so in one line.
- Volatility, yearly average and months up are new; they come from the daily series the server already returns.

## Consent

Equibles' terms (section 6, read 2026-12-30) let Free and Plus show stock prices, or figures worked out from them, to end users only with their written consent; Pro may. Given on 2026-12-31: prices at least 15 minutes old, with a visible, linked "Data by Equibles" beside them. So the site shows closes only, and prices still stay out of this public repository.

## Shipping

1. Done: `Dockerfile` for `apps/server` and `apps/web`, and `compose.yaml`, which runs both with Postgres. Values come from environment variables (`.env.example`).
2. Pulumi, domain and hosting: later.

## Open

1. A trademark search for Stratitan in Korea and the US, before the site opens.
2. Whether English should start with green for up.
3. Consent from Equibles, above.

## Boards

`docs/design/`: `plan.html` (plan flow), `system.html` (design system), `flow.html` (design flow), `app.html` (the prototype they open). Values are in `tokens.css`, texts in `words.js`.

```sh
node scripts/design/build-data.mjs <reports run> <candles run>  # data.js from two verify-giants-api runs
bun scripts/design/build-plans.ts <rows.jsonl> <last date> <unemployment.csv>  # plans.js
node scripts/design/shots.mjs                                   # pictures for the plan flow
scripts/design/deploy.sh                                        # https://giants-strategy-flow.pages.dev
```

## What to do today (first card on home)

- The headline and the table of four assets come from the rules, not from AI: the average weights of the signal-based strategies now against the same day last month. Up 5 points or more reads as adding, down 5 or more as cutting; less is no change. Each row draws the move from last month's weight to now's, and only the moves have colour.
- To do today lists the strategies whose signal came at the last close, grouped by what they do, then the next signal date. With none it says there is nothing to do.
- One AI line says why. Claude writes it, Gemini checks it, and code drops unknown numbers and advice. Tried twice an hour, at most six rounds a day, stored in the `Takes` table. A line about an older close is not shown.
- The models get only our own calculated figures. Claude uses `claude-opus-5-6`; Gemini uses Flash, then Flash-Lite when Flash does not answer (Pro has no free quota). Prototype: `scripts/design/ai-note.ts`. Readers see stored lines, so traffic does not add cost.
- Keys: `geminiApiKey` and `claudeApiKey` in the local config. When deployed, every secret comes from environment variables, never from the image.
- Before launch: have the wording checked against Korean investment-advice rules, since the card says cut and add.
