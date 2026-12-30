# Design

The design system is [`docs/design/system.html`](../../docs/design/system.html) and
the approved screens are the prototype, `docs/design/app.html`. The reasons are in
[`docs/plan.md`](../../docs/plan.md). This file says how the app carries them.

## Where things are

- `src/app/tokens.css`: colours, type sizes, radii. The same values as
  `docs/design/tokens.css`; change both.
- `src/app/app.css`: the classes of every part, in Tailwind's `components` layer.
- `src/components/`: `parts.tsx` (tile, names, holdings, small line, percent),
  `Choice.tsx` (one of a few, or several), `Plot.tsx` (lines over days),
  `Candles.tsx`, `Sheets.tsx` (search, settings, plan), `Shell.tsx` (frame).
- `src/components/screens/`: one file a screen.

## Rules

- Follow Toss Securities where nothing else is decided: white panels on grey, one
  big figure, a chart, few words. A strategy stands where a stock would.
- Show it before saying it. Text names strategies, dates and figures. No sentence
  explains what a chart shows.
- The brand red marks the brand and the current tab, never a price. Gains and
  losses follow the reader's setting (`data-updown`) and always carry a sign.
- Lines are coloured by place (`--line-1` to `--line-4`), 60/40 is grey and dashed,
  and each is named at its end. Four lines at most.
- Panels in a row start and end on the same lines. A chart takes the height its
  neighbours leave over instead of leaving a hole.
- Grey shading marks the time before a strategy was published.
- Every screen with a return says it is simulated without costs; every screen
  credits Equibles.
- No button for something that does not work yet.
- Korean and English texts are both reviewed before they ship.

## Checks

At 1440, 820, 390 and 320 px in both languages: no sideways scroll, nothing cut
off, contrast at least 4.5:1, targets at least 44 px, everything reachable by
keyboard. Compare the figures with `GET /api/v1/plans`.
