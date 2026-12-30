// Packs a run of the verify-giants-api skill into docs/design/data.js for the
// design boards. usage: node scripts/design/build-data.mjs <reports run> <candles run>
import { readFileSync, writeFileSync } from 'node:fs';

const [reports, candles] = process.argv.slice(2);
if (!candles) throw new Error('usage: build-data.mjs <reports run> <candles run>');
const read = (dir, name) => JSON.parse(readFileSync(`${dir}/${name}.json`, 'utf8'));
const strategies = ['HAA', 'DAA', 'VAA', 'GTAA'];
const START = '2020-12-31';
const CANDLES_FROM = '2023-12-01';

const portfolios = Object.fromEntries(
  strategies.map((s) => [s, read(reports, `${s}-portfolio`)]),
);
const mix = read(reports, 'benchmark');
const dates = portfolios.HAA.series
  .map(({ date }) => date)
  .filter((date) => date >= START);
const valuesOf = (series) => {
  const by = new Map(series.map(({ date, value }) => [date, value]));
  return dates.map((date) => {
    if (!by.has(date)) throw new Error(`no value on ${date}`);
    return Number(by.get(date).toFixed(3));
  });
};
const lines = Object.fromEntries(
  strategies.map((s) => [s, valuesOf(portfolios[s].series)]),
);
lines['60/40'] = valuesOf(mix.series);

const months = Object.fromEntries(
  strategies.map((s) => [
    s,
    read(reports, `${s}-history`).months.map((m) => ({
      date: m.baseDate,
      mode: m.mode,
      canary: m.canary.map((c) => [c.name, c.momentumScore]),
      holdings: m.holdings.map((h) => [h.name, h.ratio, h.defenseRatio]),
      scores: m.scores.map((x) => [x.name, x.group, Number(x.momentumScore.toFixed(2))]),
    })),
  ]),
);
const names = new Set(
  strategies.flatMap((s) => months[s].at(-1).scores.map(([name]) => name)),
);
const tickers = Object.fromEntries(
  [...names].map((name) => [
    name,
    read(candles, `${name}-day`)
      .candles.filter((c) => c.time >= CANDLES_FROM)
      .map((c) => [c.time, c.open, c.high, c.low, c.close, c.volume]),
  ]),
);

writeFileSync(
  new URL('../../docs/design/data.js', import.meta.url),
  `window.DATA=${JSON.stringify({ dates, lines, months, tickers })}`,
);
console.log(dates.length, 'days', names.size, 'ETFs');
