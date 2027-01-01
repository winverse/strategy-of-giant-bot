import 'server-only';

// Shapes of the /api/v1 endpoints (apps/server/src/plan/plan.types.ts)
export type Every = 'month' | 'week' | 'day';
export type On = 'best' | number;
export type Mode = 'offense' | 'defense' | 'mixed' | 'hold';
export type Holding = {
  name: string;
  ratio: number;
  defenseRatio: number;
  // The US ETFs it stands for, when it is listed in Korea
  from?: Holding[];
};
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
  kind: 'signal' | 'fixed' | 'daily';
  plan: string;
  rankPlan: string;
  line: number[];
  rankLine: number[];
  movesPerYear: number;
  next: string;
  now: PlanRecord;
  previous: PlanRecord | null;
  before: PlanRecord | null;
  monthAgo: Holding[];
  ranked: PlanRecord;
  months: PlanMonth[];
  finals: Record<string, number>;
  peers?: { name: string; line: number[] }[];
  // Korea only: ETFs listed late, and the ones used until then
  joins?: { name: string; before: string; date: string }[];
};
export type Plans = {
  every: Every;
  on: On;
  asOf: string;
  dates: string[];
  benchmark: number[];
  stepAside: number[];
  strategies: PlanView[];
};
// The same strategies bought with ETFs listed in Korea, in won
export type KoreaPlans = Omit<Plans, 'stepAside'> & { pricesTo: string };
export type Gauge = {
  id: 'jobs' | 'spy' | 'edge' | 'TIP' | 'BND' | 'VWO';
  usedBy: string[];
  risky: 'above' | 'below';
  isRisky: boolean;
  since: string | null;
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

export type Trade = { name: string; isWhole: boolean };
// A well-known investor's last quarterly report
export type Investor = {
  id: string;
  quarterEnd: string;
  net: number;
  bought: Trade | null;
  sold: Trade | null;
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
// null while the API has no key for the prices in Korea
export const getKoreaPlans = async ({ every, on }: { every: Every; on: On }) =>
  (
    await getJson<{ plans: KoreaPlans | null }>(
      `/plans/korea?every=${every}&on=${on}`,
    )
  ).plans;
// For screens that stand without them
export const findKoreaPlans = (plan: { every: Every; on: On }) =>
  getKoreaPlans(plan).catch((error) => {
    console.error('No plans in Korea', error);
    return null;
  });
export const getGauges = () => getJson<Gauge[]>('/gauges');
export const getQuotes = () => getJson<Quote[]>('/quotes');
// Home stands without them
export const getTakes = () =>
  getJson<Takes>('/takes').catch((error): Takes => {
    console.error('No AI takes', error);
    return { date: '', takes: [] };
  });
export const getInvestors = () =>
  getJson<Investor[]>('/investors').catch((error): Investor[] => {
    console.error('No investors', error);
    return [];
  });
export const getCandles = async (ticker: string) =>
  (
    await getJson<{ candles: Candle[] }>(
      `/assets/candles?ticker=${encodeURIComponent(ticker)}&interval=day`,
    )
  ).candles;
