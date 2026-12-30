import type { Watched } from '@/lib/api';

export const MIX = '60/40';

// Who made it, and when
const makers: Record<string, string> = {
  HAA: 'Keller & Keuning · 2023',
  DAA: 'Keller & Keuning · 2018',
  VAA: 'Keller & Keuning · 2017',
  GTAA: 'Meb Faber · 2007',
  GEM: 'Gary Antonacci · 2014',
  ADM: 'Steve Hanly · 2018',
  PAA: 'Keller & Keuning · 2016',
  'BAA-G4': 'Wouter Keller · 2022',
  'BAA-G12': 'Wouter Keller · 2022',
  LAA: 'Wouter Keller · 2019',
  AW: 'Ray Dalio',
  PP: 'Harry Browne',
  GB: 'Portfolio Charts',
  BUF: 'Warren Buffett',
};
export const makerOf = (name: string): string | undefined => makers[name];

export const strategyNames = [
  ...['HAA', 'DAA', 'VAA', 'GTAA', 'GEM', 'ADM', 'PAA', 'BAA-G4', 'BAA-G12'],
  ...['LAA', 'MA200', 'AW', 'PP', 'GB', 'BUF'],
];
export const isStrategy = (name: string) => strategyNames.includes(name);

// Published inside the chart's span: the line before that was worked out later
const published: Record<string, string> = {
  HAA: '2023-03-01',
  'BAA-G4': '2022-08-01',
  'BAA-G12': '2022-08-01',
};
export const daysBeforePublished = (name: string, dates: string[]) => {
  const day = published[name];
  return day
    ? Math.max(
        0,
        dates.findIndex((date) => date >= day),
      )
    : 0;
};

const tiles: Record<string, string> = {
  'BAA-G4': 'G4',
  'BAA-G12': 'G12',
  MA200: '200',
  BUF: '9:1',
  [MIX]: '6:4',
};
export const tileOf = (name: string) => tiles[name] ?? name;

export const UNEMPLOYMENT = 'UE';

// What a strategy decides by: its canaries, or without any its offensive ETFs
export const birdsOf = (strategy: string, watched: Watched[]) => {
  const group = watched.some((x) => x.group === 'canary')
    ? 'canary'
    : 'offense';
  return watched
    .filter((x) => x.group === group)
    .map((x) => {
      const score = x.score ?? 0;
      const fine =
        x.name === UNEMPLOYMENT
          ? score <= 0
          : strategy === 'VAA'
            ? score >= 0
            : score > 0;
      return { ...x, score, fine };
    });
};

export type Measure =
  | 'jobs'
  | 'avg10'
  | 'avg13'
  | 'avg200'
  | 'bill'
  | 'ret12'
  | 'ret1'
  | 'ret136'
  | 'score';

// What a strategy's number for an ETF stands for
export const measureOf = (
  strategy: string,
  { name, group }: Pick<Watched, 'name' | 'group'>,
): Measure => {
  if (name === UNEMPLOYMENT) return 'jobs';
  if (strategy === 'GTAA') return 'avg10';
  if (strategy === 'PAA') return 'avg13';
  if (strategy === 'GEM') return group === 'canary' ? 'bill' : 'ret12';
  if (strategy === 'ADM') return group === 'defense' ? 'ret1' : 'ret136';
  if (strategy === 'LAA' || strategy === 'MA200') return 'avg200';
  if (strategy.startsWith('BAA') && group !== 'canary') return 'avg13';
  return 'score';
};

export const defenseOf = (holdings: { defenseRatio: number }[]) =>
  Math.round(holdings.reduce((sum, x) => sum + x.defenseRatio, 0));
