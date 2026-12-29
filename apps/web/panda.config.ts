import { defineConfig } from '@pandacss/dev';

// A Korean brokerage-app look: white panels on a soft grey page, big bold
// figures, list rows. Light only (the owner reads it in the morning, and a
// light ground leaves the widest lightness range for the fills below).
//
// Up is red and down is blue (the Korean convention). Every red/blue pair used
// side by side differs by more than 0.20 OKLCH lightness, every number carries
// its + or − sign, an up candle is hollow and a down candle filled, and no
// state is told by hue alone.
// Checked with the dataviz palette validator (see the dashboard report).
export default defineConfig({
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda'],
  preflight: true,
  include: ['./src/**/*.{js,jsx,ts,tsx}'],
  exclude: [],
  globalCss: {
    ':root': { colorScheme: 'light' },
    body: {
      bg: 'page',
      color: 'ink',
      fontFamily: 'body',
      lineHeight: '1.5',
      wordBreak: 'keep-all',
      WebkitFontSmoothing: 'antialiased',
      fontFeatureSettings: '"tnum"',
    },
    'h1, h2, h3': { textWrap: 'balance' },
    'th, td': { padding: '0', fontWeight: 'inherit', textAlign: 'inherit' },
    '::selection': { bg: 'cellUp', color: 'ink' },
    ':focus-visible': {
      outline: '2px solid',
      outlineColor: 'ink',
      outlineOffset: '2px',
    },
    'a, button': { cursor: 'pointer' },
    '@media (prefers-reduced-motion: reduce)': {
      '*': {
        transitionDuration: '0s !important',
        animationDuration: '0s !important',
      },
    },
  },
  theme: {
    extend: {
      tokens: {
        fonts: {
          body: {
            value:
              "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
          },
        },
        radii: {
          panel: { value: '20px' },
          row: { value: '14px' },
        },
        colors: {
          // Grounds
          page: { value: 'oklch(0.965 0.004 260)' }, // #f2f3f6
          panel: { value: '#ffffff' },
          panelSoft: { value: 'oklch(0.975 0.003 260)' }, // pressed row, segment track
          line: { value: 'oklch(0.92 0.005 260)' }, // #e3e5e8
          axis: { value: 'oklch(0.78 0.006 260)' },
          // Ink
          ink: { value: 'oklch(0.24 0.02 260)' }, // #1a2029, 16.5:1
          sub: { value: 'oklch(0.50 0.02 260)' }, // #5d646f, 6.0:1
          // Up / down text (4.5:1 or more on white; L 0.57 vs 0.36)
          upText: { value: 'oklch(0.57 0.21 25)' }, // #d72630, 5.0:1
          downText: { value: 'oklch(0.36 0.16 262)' }, // #03328f, 11.3:1
          // Up / down marks: candles, bars (L 0.66 vs 0.44)
          upMark: { value: 'oklch(0.66 0.20 25)' }, // #f4514f
          downMark: { value: 'oklch(0.44 0.17 262)' }, // #1649ae
          // Heat cells: above zero light red with ink, below zero blue with
          // white text (L 0.78 vs 0.50; white to cellUp 0.22)
          cellUp: { value: 'oklch(0.78 0.10 25)' }, // #f19e97
          cellDown: { value: 'oklch(0.50 0.14 262)' }, // #345fb2
          // Weight held: one neutral, three steps 0.22 apart, empty is white
          weight1: { value: 'oklch(0.78 0.005 260)' }, // #b5b7bb
          weight2: { value: 'oklch(0.56 0.008 260)' }, // #727579
          weight3: { value: 'oklch(0.33 0.012 260)' }, // #32363c
          volume: { value: 'oklch(0.82 0.008 260)' }, // #c1c4c9
        },
      },
    },
  },
  outdir: 'styled-system',
});
