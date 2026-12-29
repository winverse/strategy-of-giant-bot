export type Strategy = 'VAA' | 'DAA' | 'HAA' | 'GTAA';

// Return from one month-end close to the base month-end close. GTAA has a single
// one: the base close against the average of the 10 month-ends up to it
export type QuarterlyOutline = {
  from: string;
  to: string;
  rateOfReturn: number;
  // rateOfReturn times its momentum weight (see momentum/score.ts)
  adjustedReturn: number;
};

export type TickerSummary = {
  name: string;
  // Korean description, added by StrategyService for the HTTP response
  description?: string;
  outline: QuarterlyOutline[];
  momentumScore: number;
};

export type MomentumScoreSummary = {
  group: string;
  tickers: TickerSummary[];
};

// What the dashboard shows for one strategy (GET /assets/allocations)
export type AllocationMode = 'offense' | 'defense' | 'mixed';

export type CanaryView = {
  name: string;
  description?: string;
  momentumScore: number;
  // true when this ticker lets the strategy stay on offense
  favorable: boolean;
};

export type HoldingView = {
  name: string;
  description?: string;
  ratio: number;
  // The part of ratio the defense side put there; the rest is offense
  defenseRatio: number;
};

export type AllocationView = {
  strategy: Strategy;
  baseDate: string | null;
  mode: AllocationMode;
  canary: CanaryView[];
  holdings: HoldingView[];
};

// One past month of GET /assets/history: the allocation the rules gave at that
// month-end, and every ticker's score then
export type ScoreAt = {
  name: string;
  group: string;
  momentumScore: number;
};

export type AllocationMonth = Omit<AllocationView, 'strategy'> & {
  scores: ScoreAt[];
};

export type AllocationHistory = {
  strategy: Strategy;
  // Oldest first; a month whose 12-month look-back is not in the prices is left out
  months: AllocationMonth[];
};

// GET /assets/performance: recent returns from the latest daily close, which
// differ from the month-end returns the scores use
export type TrailingReturn = {
  // The close compared with: the last trading day on or before the target
  from: string;
  rateOfReturn: number;
};

export type PricePoint = {
  date: string;
  // Total return (adjusted close), 100 at the window's first close
  index: number;
  // Percent below the highest adjusted close so far in the window (0 or less)
  drawdown: number;
};

export type TickerPerformance = {
  name: string;
  description?: string;
  // close is raw (as traded); change is the raw close against the row before
  latest: {
    date: string;
    adjustedClose: number;
    close: number;
    change: number | null;
  };
  trailing: {
    week: TrailingReturn;
    month: TrailingReturn;
    sixMonths: TrailingReturn;
  };
  // Weekly closes plus every month-end and the latest close
  series: PricePoint[];
  maxDrawdown: { date: string; drawdown: number };
  // The month-end closes the current momentum score compares, base first
  scoreDates: string[];
};

export type StrategyPerformance = {
  strategy: Strategy;
  tickers: TickerPerformance[];
};

// GET /assets/candles: raw (unadjusted) OHLC bars of one ticker
export type CandleInterval = 'day' | 'week' | 'month';

export type Candle = {
  // First calendar day of the bar: the day, the week's Monday or the 1st of the month
  time: string;
  // First and last trading days inside the bar
  from: string;
  to: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  // Percent change of the close from the previous bar's close (raw prices)
  change: number | null;
  // The bar's period (day, week or month) has not ended yet
  inProgress: boolean;
};

export type TickerCandles = {
  ticker: string;
  description?: string;
  interval: CandleInterval;
  // OHLC as traded, not adjusted for dividends or splits
  price: 'raw';
  candles: Candle[];
};

// GET /assets/portfolio: a simulated portfolio that follows the strategy
export type PortfolioPoint = { date: string; value: number };

export type PortfolioRebalance = {
  date: string;
  mode: AllocationMode;
  holdings: { name: string; ratio: number }[];
  // Holdings differ from the month-end before
  changed: boolean;
};

export type StrategyPortfolio = {
  strategy: Strategy;
  // Latest close in the series
  asOf: string | null;
  // First month-end bought (the simulation starts there at 100)
  start: string | null;
  trailing: {
    week: TrailingReturn | null;
    month: TrailingReturn | null;
    year: TrailingReturn | null;
    threeYears: TrailingReturn | null;
    // null when the prices do not reach back far enough ("데이터 부족")
    fiveYears: TrailingReturn | null;
  };
  // Daily value from the close before five whole years (or the first month-end
  // bought, when the prices are shorter), 100 at its first close
  series: PortfolioPoint[];
  // The month-end in force at the series start, then every month-end inside
  // it (each one a rebalance)
  rebalances: PortfolioRebalance[];
};

// GET /assets/benchmark: a fixed stock and bond mix to compare strategies with
export type Benchmark = {
  name: '60/40';
  asOf: string | null;
  // Same days and meaning as StrategyPortfolio's series
  series: PortfolioPoint[];
};
