import 'server-only';

// Shapes of the /api/v1 endpoints (apps/server/src/plan/plan.types.ts)
export type Every = 'month' | 'week' | 'day';
export type On = 'best' | number;
export type Mode = 'offense' | 'defense' | 'mixed' | 'hold';
export type Holding = { name: string; ratio: number; defenseRatio: number };
export type Watched = {
  name: string;
  group: 'canary' | 'offense' | 'defense' | 'hold';
  score: number | null;
};
export type PlanRecord = {
  date: string;
  mode: Mode;
  holdings: Holding[];
  watched: Watched[];
};
export type PlanMonth = PlanRecord & {
  month: string;
  from: number;
  to: number;
};
export type PlanView = {
  name: string;
  kind: 'signal' | 'fixed';
  plan: string;
  rankPlan: string;
  line: number[];
  rankLine: number[];
  movesPerYear: number;
  next: string;
  now: PlanRecord;
  previous: PlanRecord | null;
  ranked: PlanRecord;
  months: PlanMonth[];
  finals: Record<string, number>;
};
export type Plans = {
  every: Every;
  on: On;
  asOf: string;
  dates: string[];
  benchmark: number[];
  strategies: PlanView[];
};
export type Gauge = {
  id: 'jobs' | 'spy' | 'edge' | 'TIP' | 'BND' | 'VWO';
  usedBy: string[];
  risky: 'above' | 'below';
  isRisky: boolean;
  rows: [string, number, number][];
};
export type Quote = {
  name: string;
  date: string;
  price: number;
  change: number;
  recent: number[];
};
export type Candle = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type Takes = {
  date: string;
  takes: { author: string; ko: string; en: string }[];
};

// Read at request time on the Next server; the browser never calls the API
const baseUrl = () =>
  (process.env.GIANTS_API_URL ?? 'http://localhost:5002').replace(/\/+$/, '');

// The first call after the server starts fetches every price (about 25 s)
const timeoutMs = 60_000;

export const callApi = (path: string, init?: RequestInit) =>
  fetch(`${baseUrl()}/api/v1${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });

const getJson = async <T>(path: string): Promise<T> => {
  const response = await callApi(path);
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);

  return (await response.json()) as T;
};

export const getPlans = ({ every, on }: { every: Every; on: On }) =>
  getJson<Plans>(`/plans?every=${every}&on=${on}`);
export const getGauges = () => getJson<Gauge[]>('/gauges');
export const getQuotes = () => getJson<Quote[]>('/quotes');
// Home stands without them
export const getTakes = () =>
  getJson<Takes>('/takes').catch((error): Takes => {
    console.error('No AI takes', error);
    return { date: '', takes: [] };
  });
export const getCandles = async (ticker: string) =>
  (
    await getJson<{ candles: Candle[] }>(
      `/assets/candles?ticker=${encodeURIComponent(ticker)}&interval=day`,
    )
  ).candles;
