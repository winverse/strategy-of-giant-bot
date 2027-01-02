import { findGroup } from '#strategy/allocation/select';
import type { MomentumScoreSummary } from '#strategy/strategy.types';

// Every offense asset has its own fifth of the portfolio, whatever the others do
export const allocateGTAA = (summary: MomentumScoreSummary[]) => {
  const offense = findGroup(summary, 'offense');
  const [cashTicker] = findGroup(summary, 'defense');
  const offenseRatio = 100 / offense.length;

  // On or below its 10-month average (0 or less), an asset's fifth is cash
  const keptTickers = offense.filter((ticker) => ticker.momentumScore > 0);
  const replacedCount = offense.length - keptTickers.length;
  const cashRatio = offenseRatio * replacedCount;

  return {
    keptTickers: keptTickers.map(({ name }) => name),
    replacedCount,
    cashTicker,
    allocations: [
      ...keptTickers.map(({ name }) => ({ name, ratio: offenseRatio })),
      ...(cashRatio > 0 ? [{ name: cashTicker.name, ratio: cashRatio }] : []),
    ],
  };
};

export type GTAAAllocation = ReturnType<typeof allocateGTAA>;
