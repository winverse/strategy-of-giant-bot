# Design

Every screen follows this file.

## Overview

One person opens this app to compare four monthly ETF strategies and has not chosen one yet. Every screen answers one question with a chart, the way a brokerage screen does. Words only name things: a strategy, a date, a figure. No sentence explains what the chart shows.

Two forms, both from Korean brokerage apps. The home screen compares: four strategies and the 60/40 mix from one day the reader moves. A strategy screen reads like a stock in the Toss app: one big figure, one line across the whole width without axes, its highest and lowest named at the point, and the periods underneath.

Screens, in the order the questions come up:

1. Home: which strategy did better? (built)
2. A strategy: was it like that every year? (built, `/strategy/HAA`)
3. A month: why did it choose that? (planned)
4. This month: what does each strategy hold now? (built, `/month`)
5. A ticker: how did it move, and when did each strategy hold it? (built, `/ticker/SPY`)

Backtests and timing signals come after these. Do not add empty tabs or "coming soon" for them.

## Colors

Named by use. Values live in `src/app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| `panel` | `#ffffff` | the page |
| `page` | `#f2f4f6` | a picked period; on the home, the time before HAA was published |
| `ink` | `#191f28` | text, the leading strategy |
| `sub` | `#6b7684` | secondary text, the other strategies |
| `line` | `#e5e8eb` | dividers |
| `axis` | `#b0b8c1` | zero lines |
| `early` | `#8b95a1` | results from before publication; the 60/40 mix's drop and recovery (its line is `axis`) |
| `up-mark`, `up-text` | `#f04452`, `#d22030` | a gain: shapes, figures |
| `down-mark`, `down-text` | `#3182f6`, `#1b64da` | a loss: shapes, figures |
| `start` | `#006557` | the chosen start month, and nothing else |

- A strategy never gets a colour. Its name, its place and its line style (HAA solid, DAA dashed, VAA dotted, GTAA short dashes) identify it.
- 60/40 is a reference, not a strategy: a wide pale line behind the others, listed with them but not a link, and never in first place.
- Red is up and blue is down in Korea. Keep both for price changes, always with a sign. The greys, red and blue are the published Toss Design System palette.

## Typography

Pretendard, five sizes at most: 32 bold for a strategy's return, 24 bold for the title, 18 for figures, 16 for everything else, 14 for axes and notes. Nothing below 14. Show what matters by weight and colour before size.

## Layout

- One column, 640px at most, 20px side padding, spacing in multiples of 4.
- Charts are 288px high: a 52px row for each strategy and for 60/40. The plot is on the left and an 88px column on the right holds names and figures beside the marks they describe.
- Text sits outside the stretched SVG, so it keeps its size at every width.

## Shapes

Flat. Sections are divided by one hairline. No cards, shadows or gradients. Only the slider's thumb is round.

## Components

- `ChoiceGroup` with `variant="tab"`: what to compare. 44px high.
- `Slider` (Base UI): the start month. A 44px target around a 22px dot, one month per arrow key, 12 per Page key.
- Strategy name: an underlined link, at least 44px high with its figure.
- `Line` in `src/components/PriceLine.tsx`: 260px high and as wide as the screen, 2px line in the colour of the period's result, dotted line at its start. Moving a finger sideways, the mouse or arrow keys read a day; the big figure and the dates it covers follow. Escape stops. Grey before publication.
- `TickerChart`: `Line` with the price as traded, and under it one 10px track per strategy on the same days: `ink` while it held the ticker, `page` while it did not. The guide runs through all of them. Strategies that never compare the ticker are left out.
- Compare: under a strategy's periods, the other strategies and 60/40, 64px high with their line samples. Pressing one draws it from the same start, on the same scale, and shows its return; any number at once. The strategy itself keeps the coloured line, and its highest and lowest labels step aside.
- Periods: 5일, 1개월, 6개월, 올해, 1년, 5년, 최대, the order of Google Finance without its single day; 5년 first. 44px high, the picked one on `page`. Year bars underneath pick a year the same way. Filled when finished, hollow while it runs, grey before publication.
- Holdings bar: 48px high, one segment per holding with its ticker inside. Offense is filled `ink`, defense is hollow with a `sub` edge; the key sits once beside the month, and shares are written only when a strategy holds both.
- `LineSample`, `strokeOf`, `spreadLabels`, `turns` in `src/components/marks.tsx`: how a strategy is drawn. Labels carry the line sample, so there is no separate legend.
- `Screen`, `Loading`, `Footnote` in `src/components/screen.tsx`: the frame every new screen uses.

## Do's and Don'ts

- Do show it before saying it: a comparison is lines on one plot, an unfinished year is a hollow bar. If a chart needs a sentence, change the chart.
- Do keep visible text to names, dates, figures and the one-line footnote. Give screen readers the same facts in `aria-label` or `sr-only`.
- Do count strategies only from the month after HAA was published. Earlier months stay visible in grey.
- Do leave out the first year of the window in yearly results; the prices do not cover all of it.
- Do write 「N일째」 when a strategy is still below its peak.
- Do end each screen with `Footnote`: the date, 「모의 계산, 비용 미반영」 where returns are simulated, and the Equibles credit.
- Don't rank with a strategy missing; show the error instead.
- Don't add tables of competing numbers, stat cards, pill badges, decorative icons, entrance animations, or text that explains how to use the screen.

## Example

`src/components/StrategyCompare.tsx` is the example screen. Match it when building the next one.

## Checks

At 320, 360, 390 and 1280px: no sideways scroll, no overlapping labels, text at least 14px, contrast at least 4.5:1, targets at least 44px, all of it usable by keyboard. Compare the figures with `GET /api/v1/assets/portfolio`.

## Known Gaps

- No costs or taxes yet.
- Five years of data. A strategy's rank can change with a longer history.
