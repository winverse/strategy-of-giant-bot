import { groupsOf } from '#plan/catalog';
import { lookBack } from '#plan/calendar';
import type { Holding, OwnName, Signal, SignalName } from '#plan/plan.types';
import type { Readings } from '#plan/readings';
import { toAllocationView } from '#strategy/allocation/view';
import { averageMonths, momentumMonths } from '#strategy/momentum/month-end';
import {
  aboveAverage,
  momentumScore,
  momentumWeights,
  toOutline,
} from '#strategy/momentum/score';
import type { Strategy } from '#strategy/strategy.types';

type Rule = (read: Readings, date: string) => Signal;

const safe = (name: string, ratio: number): Holding => ({
  name,
  ratio,
  defenseRatio: ratio,
});
const risk = (name: string, ratio: number): Holding => ({
  name,
  ratio,
  defenseRatio: 0,
});

// Best first; the name listed earlier wins a tie
const rank = (names: string[], score: (name: string) => number) =>
  names
    .map((name) => ({ name, score: score(name) }))
    .sort((a, b) => b.score - a.score);

const merge = (holdings: Holding[]) => {
  const sum = new Map<string, Holding>();
  for (const { name, ratio, defenseRatio } of holdings) {
    const had = sum.get(name);
    sum.set(name, {
      name,
      ratio: (had?.ratio ?? 0) + ratio,
      defenseRatio: (had?.defenseRatio ?? 0) + defenseRatio,
    });
  }
  // Rounded once at the end, so three thirds make 100
  return [...sum.values()].map(({ name, ratio, defenseRatio }) => ({
    name,
    ratio: Number(ratio.toFixed(4)),
    defenseRatio: Number(defenseRatio.toFixed(4)),
  }));
};

// VAA, DAA, HAA and GTAA keep the report's own scoring and rules; only the day
// the closes are read on can be any day
const reported =
  (strategy: Strategy): Rule =>
  (read, date) => {
    const months = strategy === 'GTAA' ? averageMonths : momentumMonths;
    const summary = Object.entries(groupsOf[strategy]).map(
      ([group, names]) => ({
        group,
        tickers: names.map((name) => {
          const closes = months.map((n) =>
            read.row(name, n ? lookBack(date, n) : date),
          );
          if (strategy === 'GTAA')
            return { name, outline: [], momentumScore: aboveAverage(closes) };

          const outline = toOutline(closes, momentumWeights[strategy]);
          return { name, outline, momentumScore: momentumScore(outline) };
        }),
      }),
    );
    const { mode, holdings } = toAllocationView(strategy, summary);

    return {
      mode,
      // DAA can hold LQD for both offense and defense
      holdings: merge(holdings),
      scores: summary.flatMap(({ tickers }) =>
        tickers.map((ticker) => ticker.momentumScore),
      ),
    };
  };

// Antonacci: the S&P 500 against T-bills, then the US against the rest, both
// over 12 months
const dualMomentum: Rule = (read, date) => {
  const us = read.change('SPY', date, 12);
  const world = read.change('VEU', date, 12);
  const edge = us - read.change('BIL', date, 12);

  return {
    mode: edge > 0 ? 'offense' : 'defense',
    holdings: [
      edge > 0 ? risk(us >= world ? 'SPY' : 'VEU', 100) : safe('AGG', 100),
    ],
    scores: [edge, us, world, null],
  };
};

// Hanly: the average of 1, 3 and 6 months; the last month picks the shelter
const accelerating: Rule = (read, date) => {
  const { offense = [], defense = [] } = groupsOf.ADM;
  const score = (name: string) =>
    [1, 3, 6].reduce((sum, n) => sum + read.change(name, date, n), 0) / 3;
  const last = (name: string) => read.change(name, date, 1);
  const [best] = rank(offense, score);

  return {
    mode: best.score > 0 ? 'offense' : 'defense',
    holdings: [
      best.score > 0
        ? risk(best.name, 100)
        : safe(rank(defense, last)[0].name, 100),
    ],
    scores: [...offense.map(score), ...defense.map(last)],
  };
};

// Keller and Keuning, PAA2: a sixth goes to IEF for each of the 12 at or below
// its average
const protective: Rule = (read, date) => {
  const { offense = [] } = groupsOf.PAA;
  const score = (name: string) => read.overYear(name, date);
  const good = rank(offense, score).filter((x) => x.score > 0);
  const sheltered = Math.min(1, (offense.length - good.length) / 6) * 100;
  const top = sheltered < 100 ? good.slice(0, 6) : [];

  return {
    mode: sheltered === 100 ? 'defense' : sheltered > 0 ? 'mixed' : 'offense',
    holdings: merge([
      ...top.map(({ name }) => risk(name, (100 - sheltered) / top.length)),
      ...(sheltered > 0 ? [safe('IEF', sheltered)] : []),
    ]),
    scores: [...offense.map(score), null],
  };
};

// Keller: any canary at or below 0 sends everything to the best three shelters,
// each one behind T-bills replaced by them
const bold =
  (strategy: 'BAA-G4' | 'BAA-G12', count: number): Rule =>
  (read, date) => {
    const { canary = [], offense = [], defense = [] } = groupsOf[strategy];
    const birds = canary.map(
      (name) =>
        12 * read.change(name, date, 1) +
        4 * read.change(name, date, 3) +
        2 * read.change(name, date, 6) +
        read.change(name, date, 12),
    );
    const score = (name: string) => read.overYear(name, date);
    const floor = score('BIL');
    const attack = birds.every((value) => value > 0);

    return {
      mode: attack ? 'offense' : 'defense',
      holdings: merge(
        attack
          ? rank(offense, score)
              .slice(0, count)
              .map(({ name }) => risk(name, 100 / count))
          : rank(defense, score)
              .slice(0, 3)
              .map((x) => safe(x.score < floor ? 'BIL' : x.name, 100 / 3)),
      ),
      scores: [...birds, ...offense.map(score), ...defense.map(score)],
    };
  };

// Keller: only a quarter moves, and only when jobs and the market both weaken
const lethargic: Rule = (read, date) => {
  const jobs = read.overJobs(date);
  const market = read.over200('SPY', date);
  const out = jobs > 0 && market < 0;

  return {
    mode: out ? 'mixed' : 'offense',
    holdings: [
      ...['IWD', 'GLD', 'IEF'].map((name) => risk(name, 25)),
      out ? safe('SHY', 25) : risk('QQQ', 25),
    ],
    scores: [jobs, market, null, null, null, null, null],
  };
};

const movingAverage: Rule = (read, date) => {
  const over = read.over200('SPY', date);

  return {
    mode: over > 0 ? 'offense' : 'defense',
    holdings: [over > 0 ? risk('SPY', 100) : safe('BIL', 100)],
    scores: [over, null, null],
  };
};

// Ours. Half of each budget stays; the other half follows how many of the last
// 1 to 12 months the ETF beat T-bills over. All of it shrinks once the basket's
// downside volatility is over the limit. Whole percents, to be easy to follow
const glideBudgets = { SPY: 50, QQQ: 25, GLD: 25 };
const glideLimit = 12;
const glide: Rule = (read, date) => {
  const wins = (name: string) =>
    Array.from({ length: 12 }, (_, i) => i + 1).filter(
      (months) =>
        read.change(name, date, months) > read.change('BIL', date, months),
    ).length;
  const downside = read.downside(glideBudgets, date, 60);
  const scale = downside > glideLimit ? glideLimit / downside : 1;
  const bought = Object.entries(glideBudgets).map(([name, budget]) => {
    const won = wins(name);
    return {
      won,
      ...risk(name, Math.round(budget * scale * (0.5 + won / 24))),
    };
  });
  const rest = 100 - bought.reduce((sum, { ratio }) => sum + ratio, 0);

  return {
    mode: rest > 0 ? 'mixed' : 'offense',
    holdings: merge([...bought, ...(rest > 0 ? [safe('BIL', rest)] : [])]),
    scores: [downside, ...bought.map(({ won }) => won), null],
  };
};

export const rules: Record<SignalName | OwnName, Rule> = {
  HAA: reported('HAA'),
  DAA: reported('DAA'),
  VAA: reported('VAA'),
  GTAA: reported('GTAA'),
  GEM: dualMomentum,
  ADM: accelerating,
  PAA: protective,
  'BAA-G4': bold('BAA-G4', 1),
  'BAA-G12': bold('BAA-G12', 6),
  LAA: lethargic,
  MA200: movingAverage,
  'AI-GLIDE': glide,
};
