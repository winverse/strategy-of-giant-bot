# Design

The home and month screens follow this file. The strategy and ticker screens still have the older look (grey page, rounded white panels) and move over one at a time.

## Overview

One person opens this app to compare three monthly ETF strategies and has not chosen one yet. Every screen answers one question in one sentence; the chart below is the proof, and details wait behind a tap.

The form comes from the relative-return chart of a Korean brokerage terminal: every line starts from the same day, and the reader moves that day. The start month is the idea that holds the home screen together.

Screens, in the order the questions come up:

1. Home: which strategy did better? (built)
2. A strategy: was it like that every year? (planned)
3. A month: why did it choose that? (planned)
4. This month: what does each strategy hold now? (built, `/month`)

Backtests and timing signals come after these. Do not add empty tabs or "coming soon" for them.

## Colors

Named by use. Values live in `src/app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| `panel` | `#ffffff` | the page |
| `page` | `#f2f3f6` | the time before HAA was published |
| `ink` | `#1a2029` | text, the leading strategy |
| `sub` | `#5d646f` | secondary text, the other strategies |
| `line` | `#e3e5e8` | dividers |
| `start` | `#006557` | the chosen start month, and nothing else |

- A strategy never gets a colour. Its name, its place and its line style (HAA solid, DAA dashed, VAA dotted) identify it.
- Red is up and blue is down in Korea. Keep both for price changes, always with a sign.

## Typography

Pretendard, five sizes at most: 24 bold for the answer, 18 for figures, 16 for everything else, 14 for axes and notes. Nothing below 14. Show what matters by weight and colour before size.

## Layout

- One column, 640px at most, 20px side padding, spacing in multiples of 4.
- Charts are 208px high. The plot is on the left and an 88px column on the right holds names and figures beside the marks they describe.
- Text sits outside the stretched SVG, so it keeps its size at every width.

## Shapes

Flat. Sections are divided by one hairline. No cards, shadows or gradients. Only the slider's thumb is round.

## Components

- `ChoiceGroup` with `variant="tab"`: what to compare. 44px high.
- `Slider` (Base UI): the start month. A 44px target around a 22px dot, one month per arrow key, 12 per Page key.
- Strategy name: an underlined link, at least 44px high with its figure.

- Holdings bar: 16px high, one segment per holding. Offense is filled `ink`, defense is hollow with a `sub` edge; the label repeats the same mark.
- `Screen`, `Loading`, `Credit` in `src/components/screen.tsx`: the frame every new screen uses.

## Do's and Don'ts

- Do write the headline as a plain answer that matches the ranking below it. Below a 2 point gap (30 days for recovery) say 「조금」; on a tie name both.
- Do count strategies only from the month after HAA was published. Earlier months stay visible in grey.
- Do write 「N일째」 when a strategy is still below its peak.
- Do say that costs are not counted (「비용을 넣지 않은」; 「비용을 뺀」 reads as already deducted) and credit Equibles.
- Don't rank with a strategy missing; show the error instead.
- Don't add tables of competing numbers, stat cards, pill badges, decorative icons, entrance animations, or text that explains how to use the screen.

## Example

`src/components/StrategyCompare.tsx` is the example screen. Match it when building the next one.

## Checks

At 320, 360, 390 and 1280px: no sideways scroll, no overlapping labels, text at least 14px, contrast at least 4.5:1, targets at least 44px, all of it usable by keyboard. Compare the figures with `GET /api/v1/assets/portfolio`.

## Known Gaps

- No market benchmark, costs or taxes yet.
- Five years of data. A strategy's rank can change with a longer history.
