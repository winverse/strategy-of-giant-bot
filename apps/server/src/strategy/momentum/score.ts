import { sum, twoDecimalPoint } from '#common/utils/number';
import type { RawHistoricalPrice } from '#price/price.types';
import { pickMonthEndPrices } from '#strategy/momentum/month-end';
import type {
  QuarterlyOutline,
  Strategy,
  TickerSummary,
} from '#strategy/strategy.types';

// 13612W: returns over 1, 3, 6 and 12 months, weighted 12, 4, 2 and 1
const weights13612W = [12, 4, 2, 1];

// 13612U: the same returns, averaged without weights (each counts a quarter)
const weights13612U = [0.25, 0.25, 0.25, 0.25];

// VAA and DAA use 13612W; HAA uses 13612U
export const momentumWeights: Record<Strategy, number[]> = {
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
