import type { AllocationMode } from '#strategy/strategy.types';

export type Every = 'month' | 'week' | 'day';

export type SignalName =
  | 'HAA'
  | 'DAA'
  | 'VAA'
  | 'GTAA'
  | 'GEM'
  | 'ADM'
  | 'PAA'
  | 'BAA-G4'
  | 'BAA-G12'
  | 'LAA'
  | 'MA200';
export type FixedName = 'AW' | 'PP' | 'GB' | 'BUF' | 'SP500';
// Made here, so it does not count among the published ones
export type OwnName = 'AI-GLIDE';
export type PlanName = SignalName | FixedName | OwnName;
// The same rules, bought with ETFs listed in Korea
export type KoreaName =
  'K-HAA' | 'K-GTAA' | 'K-MA200' | 'K-AW' | 'K-PP' | 'K-BUF';

export type Holding = {
  name: string;
  // Percent of the portfolio
  ratio: number;
  // The part of ratio that is there for defense
  defenseRatio: number;
  // The US ETFs it stands for, when it is listed in Korea
  from?: Holding[];
};

// What a strategy decides by, in the order of its groups
export type Watched = {
  name: string;
  group: 'canary' | 'offense' | 'defense' | 'hold';
  // null when the rules give this ETF no score of its own
  score: number | null;
};

export type Signal = {
  mode: AllocationMode;
  holdings: Holding[];
  scores: (number | null)[];
};

// A signal on the day it was read and traded
export type PlanRecord = {
  date: string;
  mode: AllocationMode | 'hold';
  holdings: Holding[];
  watched: Watched[];
};

export type PlanMonth = PlanRecord & {
  month: string;
  // First and last index in `dates` of the month's returns
  from: number;
  to: number;
};

export type PlanView = {
  name: PlanName;
  // 'own' is ours, left out of what the 'signal' ones say together
  kind: 'signal' | 'fixed' | 'own';
  // Rebalancing day in force, and the one ranks use; 'never' for one holding
  plan: string;
  rankPlan: string;
  // Value by day, 100 at the first of `dates`
  line: number[];
  rankLine: number[];
  // Times a year the holdings change
  movesPerYear: number;
  // Bought and sold in a year, in percent of the portfolio
  tradedPerYear: number;
  next: string;
  now: PlanRecord;
  // The last different holdings before `now`
  previous: PlanRecord | null;
  // The signal just before `now`, the same holdings or not
  before: PlanRecord | null;
  // What it held on this day last month
  monthAgo: Holding[];
  // What it holds on the ranks' day
  ranked: PlanRecord;
  // The last 24 months, oldest first, as held at each one's end
  months: PlanMonth[];
  // Final value for every day of the month (or week) one could pick
  finals: Record<string, number>;
  // A line to hold our own against: a fixed mix of what it held on average
  peers?: { name: string; line: number[] }[];
};

export type Plans = {
  every: Every;
  on: 'best' | number;
  asOf: string;
  dates: string[];
  benchmark: number[];
  // Percent of the signal strategies in defense after each day's close
  stepAside: number[];
  strategies: PlanView[];
};

// An ETF listed in Korea after the lines start, and the one used until then
export type Join = { name: string; before: string; date: string };

// In won, distributions included, valued at the last close in Korea by each day.
// `now` is the latest signal, which may not have traded yet
export type KoreaPlans = Omit<Plans, 'stepAside' | 'strategies'> & {
  // The last close in Korea
  pricesTo: string;
  strategies: (Omit<PlanView, 'name'> & { name: KoreaName; joins: Join[] })[];
};

export type Gauge = {
  id: 'jobs' | 'spy' | 'edge' | 'TIP' | 'BND' | 'VWO';
  usedBy: SignalName[];
  // Which side of the threshold is the risky one
  risky: 'above' | 'below';
  isRisky: boolean;
  // First day on this side of the threshold; null when it never changed
  since: string | null;
  // Date, value and threshold
  rows: [string, number, number][];
};

export type TickerQuote = {
  name: string;
  date: string;
  // Closes as traded
  price: number;
  change: number;
  recent: number[];
};
