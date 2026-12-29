// Shapes of the GET /api/v1/assets endpoints (apps/server)
export type Strategy = 'VAA' | 'DAA' | 'HAA';
export type Mode = 'offense' | 'defense' | 'mixed';

export type Canary = {
  name: string;
  description?: string;
  momentumScore: number;
  favorable: boolean;
};

export type Holding = {
  name: string;
  description?: string;
  ratio: number;
  // The part of ratio held as defense; the rest is offense
  defenseRatio: number;
};

export type Allocation = {
  strategy: Strategy;
  baseDate: string | null;
  mode: Mode;
  canary: Canary[];
  holdings: Holding[];
};

export type Outline = {
  from: string;
  to: string;
  rateOfReturn: number;
  adjustedReturn: number;
};

export type ScoredTicker = {
  name: string;
  description?: string;
  outline: Outline[];
  momentumScore: number;
};

export type ScoreGroup = { group: string; tickers: ScoredTicker[] };

// GET /assets/history: the allocation at each of the last 24 month-ends
export type AllocationMonth = Omit<Allocation, 'strategy'> & {
  scores: { name: string; group: string; momentumScore: number }[];
};

export type History = { strategy: Strategy; months: AllocationMonth[] };

// GET /assets/performance: returns from the latest daily close (not the
// month-end closes the scores use), and a weekly total-return series
export type TrailingReturn = { from: string; rateOfReturn: number };

export type PricePoint = { date: string; index: number; drawdown: number };

export type TickerPerformance = {
  name: string;
  description?: string;
  // close is raw (as traded); change is that close against the row before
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
  series: PricePoint[];
  maxDrawdown: { date: string; drawdown: number };
  scoreDates: string[];
};

export type Performance = { strategy: Strategy; tickers: TickerPerformance[] };

// GET /assets/portfolio: a simulated portfolio that buys each month-end's
// allocation at that close and holds it to the next month-end
export type PortfolioPoint = { date: string; value: number };

export type Portfolio = {
  strategy: Strategy;
  asOf: string | null;
  start: string | null;
  trailing: {
    week: TrailingReturn | null;
    month: TrailingReturn | null;
    year: TrailingReturn | null;
    threeYears: TrailingReturn | null;
    // null when the prices do not reach back far enough
    fiveYears: TrailingReturn | null;
  };
  // Daily value from the 5-year window's start (or the first month-end
  // bought), 100 there; the page re-indexes it per period
  series: PortfolioPoint[];
  // The month-end in force at the series start, then each rebalance
  rebalances: {
    date: string;
    mode: Mode;
    holdings: { name: string; ratio: number }[];
    changed: boolean;
  }[];
};

// GET /assets/candles: raw (unadjusted) OHLC bars
export type Interval = 'day' | 'week' | 'month';

export type Candle = {
  time: string;
  from: string;
  to: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number | null;
  inProgress: boolean;
};

export type Candles = {
  ticker: string;
  description?: string;
  interval: Interval;
  price: 'raw';
  candles: Candle[];
};

export type StrategyData = {
  allocation: Allocation;
  scores: ScoreGroup[];
  history: History;
  performance: Performance;
  portfolio: Portfolio;
};

export type Result<T> = { ok: true; data: T } | { ok: false; message: string };

export const strategies: Strategy[] = ['VAA', 'DAA', 'HAA'];

// Read at request time on the Next server, so the browser never calls the API
const baseUrl = () =>
  (process.env.GIANTS_API_URL ?? 'http://localhost:5002').replace(/\/+$/, '');

// The first call of a day fetches live prices (1-3 s per strategy)
const timeoutMs = 30_000;

const getJson = async <T>(path: string): Promise<Result<T>> => {
  try {
    const response = await fetch(`${baseUrl()}/api/v1${path}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `서버가 오류로 답했어요 (${response.status}). 잠시 뒤 다시 열어 주세요.`,
      };
    }

    return { ok: true, data: (await response.json()) as T };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError';

    return {
      ok: false,
      message: timedOut
        ? '서버가 시간 안에 답하지 않았어요. 잠시 뒤 다시 열어 주세요.'
        : '서버에 연결하지 못했어요. 서버가 켜져 있는지 확인해 주세요.',
    };
  }
};

const merge = <T extends Record<string, unknown>>(
  results: {
    [K in keyof T]: Result<T[K]>;
  },
): Result<T> => {
  const data: Partial<T> = {};
  for (const key of Object.keys(results) as (keyof T)[]) {
    const result = results[key];
    if (!result.ok) return result;
    data[key] = result.data;
  }
  return { ok: true, data: data as T };
};

export const getAllocation = (strategy: Strategy) =>
  getJson<Allocation>(`/assets/allocations?strategy=${strategy}`);
export const getScores = (strategy: Strategy) =>
  getJson<ScoreGroup[]>(`/assets?strategy=${strategy}`);
export const getHistory = (strategy: Strategy) =>
  getJson<History>(`/assets/history?strategy=${strategy}`);
export const getPerformance = (strategy: Strategy) =>
  getJson<Performance>(`/assets/performance?strategy=${strategy}`);
export const getPortfolio = (strategy: Strategy) =>
  getJson<Portfolio>(`/assets/portfolio?strategy=${strategy}`);
export const getCandles = (ticker: string, interval: Interval) =>
  getJson<Candles>(
    `/assets/candles?ticker=${encodeURIComponent(ticker)}&interval=${interval}`,
  );

// Everything the strategy page draws
export const getStrategyData = async (
  strategy: Strategy,
): Promise<Result<StrategyData>> => {
  const [allocation, scores, history, performance, portfolio] =
    await Promise.all([
      getAllocation(strategy),
      getScores(strategy),
      getHistory(strategy),
      getPerformance(strategy),
      getPortfolio(strategy),
    ]);

  return merge<StrategyData>({
    allocation,
    scores,
    history,
    performance,
    portfolio,
  });
};

export type Overview = {
  allocation: Allocation;
  scores: ScoreGroup[];
  performance: Performance;
  portfolio: Portfolio;
};

// What the home and ticker screens need from one strategy
export const getOverview = async (
  strategy: Strategy,
): Promise<Result<Overview>> => {
  const [allocation, scores, performance, portfolio] = await Promise.all([
    getAllocation(strategy),
    getScores(strategy),
    getPerformance(strategy),
    getPortfolio(strategy),
  ]);

  return merge<Overview>({ allocation, scores, performance, portfolio });
};

export const isStrategy = (value: string): value is Strategy =>
  (strategies as string[]).includes(value);
