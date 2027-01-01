import type { Holding, Signal } from '#plan/plan.types';

// Out of stocks when more than `out` percent of the signal strategies' money is
// in defense, back in below `back`; between the two it stays where it was. The
// gap halves the trades a single line would make. Chosen after seeing the past
export const limits = { out: 55, back: 45 };
// Stays in stocks when out, so a wrong exit still catches part of a rebound
export const kept = 10;

const holding = (name: string, ratio: number, defenseRatio = 0): Holding => ({
  name,
  ratio,
  defenseRatio,
});

// One signal for each close, from the share in defense at each
export const crossingOf = (shares: number[]): Signal[] => {
  // The crossing before the first day is not known, so the nearer side stands in
  let isOut = shares[0] > (limits.out + limits.back) / 2;
  return shares.map((share) => {
    if (share > limits.out) isOut = true;
    else if (share < limits.back) isOut = false;

    return {
      mode: isOut ? 'defense' : 'offense',
      holdings: isOut
        ? [holding('BIL', 100 - kept, 100 - kept), holding('SPY', kept)]
        : [holding('SPY', 100)],
      scores: [share, null, null],
    };
  });
};
