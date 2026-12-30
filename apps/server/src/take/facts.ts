import type { Gauge, PlanName, Plans } from '#plan/plan.types';

const sign = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '');
const signed = (value: number, digits: number, unit = '') => {
  const shown = Number(value.toFixed(digits));
  return `${sign(shown)}${Math.abs(shown).toFixed(digits)}${unit}`;
};

const names: Partial<Record<PlanName, string>> = {
  MA200: '200-day average',
  AW: 'All Weather',
  PP: 'Permanent Portfolio',
  GB: 'Golden Butterfly',
  BUF: 'Buffett 90/10',
};
const nameOf = (name: PlanName) => names[name] ?? name;

const gaugeNames: Record<Gauge['id'], string> = {
  jobs: 'US unemployment, against its 12-month average',
  spy: 'S&P 500 (SPY), against its 200-day average',
  edge: 'S&P 500 less T-bills, 1-year return gap in points',
  TIP: 'TIPS (TIP) score',
  BND: 'US bonds (BND) score',
  VWO: 'Emerging markets (VWO) score',
};
const gaugeValue = (id: Gauge['id'], value: number) => {
  if (id === 'jobs') return `${value.toFixed(1)}%`;
  if (id === 'spy') return `$${value.toFixed(2)}`;
  return signed(value, 2);
};

// The figures the home and canary screens show, so a line can only repeat what
// a reader sees
export const factsOf = (plans: Plans, gauges: Gauge[]) => {
  const { asOf, dates, strategies, benchmark } = plans;
  const since = `${Number(asOf.slice(0, 4)) - 5}${asOf.slice(4)}`;
  const from = Math.max(
    0,
    dates.findLastIndex((date) => date <= since),
  );
  const total = (line: number[]) =>
    (line[line.length - 1] / line[from] - 1) * 100;
  const signals = strategies.filter(({ kind }) => kind === 'signal');
  const defense =
    signals
      .flatMap(({ now }) => now.holdings)
      .reduce((sum, { defenseRatio }) => sum + defenseRatio, 0) /
    signals.length;

  return {
    pricesUpTo: asOf,
    defense: {
      averageShareOfMoneyInDefensiveAssets: `${Math.round(defense)}%`,
      meaning: `Average over the ${signals.length} signal strategies of the share of each portfolio now in defensive assets. It is not a share of the number of strategies.`,
    },
    marketSignals: gauges.map(({ id, isRisky, usedBy, rows }) => {
      const [date, value, threshold] = rows[rows.length - 1];
      return {
        name: gaugeNames[id],
        date: id === 'jobs' ? date.slice(0, 7) : date,
        value: gaugeValue(id, value),
        threshold:
          id === 'jobs' || id === 'spy' ? gaugeValue(id, threshold) : '0',
        state: isRisky ? 'risk' : 'fine',
        usedBy: usedBy.map(nameOf),
      };
    }),
    fiveYearRankingRebalancedAtMonthEnd: strategies
      .map(({ name, rankLine }) => ({ name, value: total(rankLine) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
      .map(({ name, value }, i) => ({
        rank: i + 1,
        strategy: nameOf(name),
        totalReturn: signed(value, 1, '%'),
      })),
    benchmark6040: signed(total(benchmark), 1, '%'),
  };
};
export type Facts = ReturnType<typeof factsOf>;
