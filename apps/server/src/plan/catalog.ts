import type {
  FixedName,
  OwnName,
  PlanName,
  SignalName,
  Watched,
} from '#plan/plan.types';
import { type Ticker, tickersByStrategy } from '#strategy/tickers';

export const signalNames: SignalName[] = [
  'HAA',
  'DAA',
  'VAA',
  'GTAA',
  'GEM',
  'ADM',
  'PAA',
  'BAA-G4',
  'BAA-G12',
  'LAA',
  'MA200',
];
export const fixedNames: FixedName[] = ['AW', 'PP', 'GB', 'BUF', 'SP500'];
export const ownNames: OwnName[] = ['AI-GLIDE'];

type Groups = Partial<Record<'canary' | 'offense' | 'defense', string[]>>;

const risky: Ticker[] = [
  'SPY',
  'QQQ',
  'IWM',
  'VGK',
  'EWJ',
  'VWO',
  'VNQ',
  'DBC',
  'GLD',
  'TLT',
  'HYG',
  'LQD',
];
const boldCanary: Ticker[] = ['SPY', 'VWO', 'VEA', 'BND'];
const boldDefense: Ticker[] = ['TIP', 'DBC', 'BIL', 'IEF', 'TLT', 'LQD', 'BND'];

// Unemployment is watched like a ticker but never bought
export const UNEMPLOYMENT = 'UE';
// So is the downside volatility of a strategy's own basket
export const RISK = 'RISK';

// Percent of AI-Glide's money each one may have
export const glideBudgets: Partial<Record<Ticker, number>> = {
  SPY: 50,
  QQQ: 25,
  GLD: 25,
};

export const groupsOf: Record<SignalName | OwnName, Groups> = {
  HAA: tickersByStrategy.HAA,
  DAA: tickersByStrategy.DAA,
  VAA: tickersByStrategy.VAA,
  GTAA: tickersByStrategy.GTAA,
  GEM: { canary: ['SPY'], offense: ['SPY', 'VEU'], defense: ['AGG'] },
  ADM: { offense: ['SPY', 'SCZ'], defense: ['TLT', 'TIP'] },
  PAA: {
    offense: risky.map((name) => (name === 'DBC' ? 'GSG' : name)),
    defense: ['IEF'],
  },
  'BAA-G4': {
    canary: boldCanary,
    offense: ['QQQ', 'VWO', 'VEA', 'BND'],
    defense: boldDefense,
  },
  'BAA-G12': { canary: boldCanary, offense: risky, defense: boldDefense },
  LAA: {
    canary: [UNEMPLOYMENT, 'SPY'],
    offense: ['IWD', 'GLD', 'IEF', 'QQQ'],
    defense: ['SHY'],
  },
  MA200: { canary: ['SPY'], offense: ['SPY'], defense: ['BIL'] },
  'AI-GLIDE': {
    canary: [RISK],
    offense: Object.keys(glideBudgets),
    defense: ['BIL'],
  },
};

// Percent, put back on the last trading day of each year
export const weightsOf: Record<FixedName | '60/40', [Ticker, number][]> = {
  AW: [
    ['VTI', 30],
    ['TLT', 40],
    ['IEF', 15],
    ['GLD', 7.5],
    ['DBC', 7.5],
  ],
  PP: [
    ['VTI', 25],
    ['TLT', 25],
    ['BIL', 25],
    ['GLD', 25],
  ],
  GB: [
    ['VTI', 20],
    ['IWN', 20],
    ['TLT', 20],
    ['SHY', 20],
    ['GLD', 20],
  ],
  BUF: [
    ['SPY', 90],
    ['SHY', 10],
  ],
  SP500: [['SPY', 100]],
  '60/40': [
    ['SPY', 60],
    ['AGG', 40],
  ],
};

export const isFixed = (name: PlanName): name is FixedName =>
  (fixedNames as string[]).includes(name);

export const watchedOf = (
  name: SignalName | OwnName,
): Omit<Watched, 'score'>[] =>
  (['canary', 'offense', 'defense'] as const).flatMap((group) =>
    (groupsOf[name][group] ?? []).map((ticker) => ({ name: ticker, group })),
  );

export const planTickers = [
  ...new Set([
    ...signalNames.flatMap((name) => watchedOf(name).map((x) => x.name)),
    ...Object.values(weightsOf).flatMap((rows) => rows.map(([name]) => name)),
  ]),
].filter((name) => name !== UNEMPLOYMENT) as Ticker[];
