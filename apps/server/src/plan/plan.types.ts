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
export type FixedName = 'AW' | 'PP' | 'GB' | 'BUF';
export type PlanName = SignalName | FixedName;

export type Holding = {
  name: string;
  // Percent of the portfolio
  ratio: number;
  // The part of ratio that is there for defense
  defenseRatio: number;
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
  kind: 'signal' | 'fixed';
  // Rebalancing day in force, and the one ranks use
  plan: string;
  rankPlan: string;
  // Value by day, 100 at the first of `dates`
  line: number[];
  rankLine: number[];
  // Times a year the holdings change
  movesPerYear: number;
  next: string;
  now: PlanRecord;
  // The last different holdings before `now`
  previous: PlanRecord | null;
  // What it holds on the ranks' day
  ranked: PlanRecord;
  // The last 24 months, oldest first, as held at each one's end
  months: PlanMonth[];
  // Final value for every day of the month (or week) one could pick
  finals: Record<string, number>;
};

export type Plans = {
  every: Every;
  on: 'best' | number;
  asOf: string;
  dates: string[];
  benchmark: number[];
  strategies: PlanView[];
};

export type Gauge = {
  id: 'jobs' | 'spy' | 'edge' | 'TIP' | 'BND' | 'VWO';
  usedBy: SignalName[];
  // Which side of the threshold is the risky one
  risky: 'above' | 'below';
  isRisky: boolean;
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
