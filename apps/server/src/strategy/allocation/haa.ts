import { findGroup, topByScore } from '#strategy/allocation/select';
import type { MomentumScoreSummary } from '#strategy/strategy.types';

// Offense: the top 4 assets get a quarter of the portfolio each
const offenseCount = 4;
const offenseRatio = 100 / offenseCount;

type Holding = { name: string; ratio: number };

// A ticker bought for two reasons (IEF as offense and as cash) is one holding
const mergeByName = (holdings: Holding[]) =>
  holdings.reduce<Holding[]>((merged, { name, ratio }) => {
    const found = merged.find((holding) => holding.name === name);

    if (found) {
      found.ratio += ratio;
    } else {
      merged.push({ name, ratio });
    }

    return merged;
  }, []);

export const allocateHAA = (summary: MomentumScoreSummary[]) => {
  const [canary] = findGroup(summary, 'canary');
  const offense = findGroup(summary, 'offense');
  const defense = findGroup(summary, 'defense');

  // The canary must score above 0 to allow offense (0 or less: all cash)
  const isDefensive = canary.momentumScore <= 0;

  // Cash: the defense ticker with the higher score
  const [cashTicker] = topByScore(defense, 1);

  const offenseTickers = isDefensive ? [] : topByScore(offense, offenseCount);

  // A top ticker scoring 0 or less hands its quarter to cash
  const keptTickers = offenseTickers.filter(
    (ticker) => ticker.momentumScore > 0,
  );
  const replacedCount = offenseTickers.length - keptTickers.length;

  const allocations = mergeByName([
    ...keptTickers.map(({ name }) => ({ name, ratio: offenseRatio })),
    ...(isDefensive
      ? [{ name: cashTicker.name, ratio: 100 }]
      : replacedCount
        ? [{ name: cashTicker.name, ratio: offenseRatio * replacedCount }]
        : []),
  ]);

  return {
    canary,
    isDefensive,
    cashTicker,
    offenseTickers: offenseTickers.map(({ name }) => name),
    replacedCount,
    allocations,
  };
};

export type HAAAllocation = ReturnType<typeof allocateHAA>;
