import { sum, twoDecimalPoint } from '#common/utils/number';
import type { RawHistoricalPrice } from '#price/price.types';
import {
  averageMonths,
  momentumMonths,
  pickMonthEndPrices,
} from '#strategy/momentum/month-end';
import type {
  QuarterlyOutline,
  Strategy,
  TickerSummary,
} from '#strategy/strategy.types';

// 13612W: returns over 1, 3, 6 and 12 months, weighted 12, 4, 2 and 1
const weights13612W = [12, 4, 2, 1];

// 13612U: the same returns, averaged without weights (each counts a quarter)
const weights13612U = [0.25, 0.25, 0.25, 0.25];

// VAA and DAA use 13612W; HAA uses 13612U; GTAA compares with an average instead
export const momentumWeights: Record<Exclude<Strategy, 'GTAA'>, number[]> = {
  VAA: weights13612W,
  DAA: weights13612W,
  HAA: weights13612U,
};

// Compare the base month-end (first) with each earlier month-end
export const toOutline = (
  [base, ...earlier]: RawHistoricalPrice[],
  weights = weights13612W,
): QuarterlyOutline[] =>
  earlier.map((price, index) => {
    // Adjusted close includes dividends (total return)
    const rateOfReturn = (base.adjustedClose / price.adjustedClose) * 100 - 100;

    return {
      from: price.date,
      to: base.date,
      rateOfReturn: twoDecimalPoint(rateOfReturn),
      // Weight the unrounded return, so rounding is not multiplied by 12
      adjustedReturn: twoDecimalPoint(rateOfReturn * weights[index]),
    };
  });

export const momentumScore = (outline: QuarterlyOutline[]) =>
  twoDecimalPoint(
    outline.map(({ adjustedReturn }) => adjustedReturn).reduce(sum, 0),
  );

export const scoreTicker = (
  name: string,
  prices: RawHistoricalPrice[],
  today: Date,
  weights = weights13612W,
): TickerSummary => {
  const outline = toOutline(pickMonthEndPrices(prices, today), weights);

  return { name, outline, momentumScore: momentumScore(outline) };
};

// Percent the first close is above (or below) the simple average of them all.
// Two decimals would call a hair above the average 0 and sell it; six only
// drop the noise of the division (and the sign of -0)
export const aboveAverage = (closes: RawHistoricalPrice[]) => {
  const average =
    closes.map(({ adjustedClose }) => adjustedClose).reduce(sum, 0) /
    closes.length;

  return (
    Number(((closes[0].adjustedClose / average) * 100 - 100).toFixed(6)) || 0
  );
};

// Percent the base month-end close is above (or below) the simple average of
// the 10 month-end closes up to and including it
export const scoreTrend = (
  name: string,
  prices: RawHistoricalPrice[],
  today: Date,
): TickerSummary => {
  const closes = pickMonthEndPrices(prices, today, averageMonths);
  const [base] = closes;
  const score = aboveAverage(closes);

  return {
    name,
    outline: [
      {
        from: closes[closes.length - 1].date,
        to: base.date,
        rateOfReturn: twoDecimalPoint(score),
        adjustedReturn: twoDecimalPoint(score),
      },
    ],
    momentumScore: score,
  };
};

export const scoreFor = (
  strategy: Strategy,
  name: string,
  prices: RawHistoricalPrice[],
  today: Date,
) =>
  strategy === 'GTAA'
    ? scoreTrend(name, prices, today)
    : scoreTicker(name, prices, today, momentumWeights[strategy]);

// How many months before the base month-end each close a score reads is
export const scoreMonths = (strategy: Strategy) =>
  strategy === 'GTAA' ? averageMonths : momentumMonths;
