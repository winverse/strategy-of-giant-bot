import type { Holding, Watched } from '@/lib/api';

export const MIX = '60/40';

// The same rules bought with ETFs listed in Korea, shown in Korean only
export const koreaNames = [
  ...['K-HAA', 'K-GTAA', 'K-MA200', 'K-AW', 'K-PP', 'K-BUF'],
];
export const isKorea = (name: string) => koreaNames.includes(name);
// The strategy whose rules it follows
export const baseOf = (name: string) => (isKorea(name) ? name.slice(2) : name);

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
  SP500: 'John C. Bogle · 1976',
  'AI-GLIDE': 'Stratitan · 2027',
};
export const makerOf = (name: string): string | undefined =>
  makers[baseOf(name)];

export const strategyNames = [
  ...['HAA', 'DAA', 'VAA', 'GTAA', 'GEM', 'ADM', 'PAA', 'BAA-G4', 'BAA-G12'],
  ...['LAA', 'MA200', 'AW', 'PP', 'GB', 'BUF', 'SP500', 'AI-GLIDE'],
];
export const isStrategy = (name: string) =>
  strategyNames.includes(baseOf(name));

// Published inside the chart's span: the line before that was worked out later
const published: Record<string, string> = {
  HAA: '2023-03-01',
  'BAA-G4': '2022-08-01',
  'BAA-G12': '2022-08-01',
  'AI-GLIDE': '2027-01-02',
};
export const daysBeforePublished = (name: string, dates: string[]) => {
  const day = published[baseOf(name)];
  if (!day) return 0;
  const first = dates.findIndex((date) => date >= day);
  return first < 0 ? dates.length : first;
};

const tiles: Record<string, string> = {
  'BAA-G4': 'G4',
  'BAA-G12': 'G12',
  MA200: '200',
  BUF: '9:1',
  SP500: '500',
  'AI-GLIDE': 'AI',
  [MIX]: '6:4',
};
export const tileOf = (name: string) => tiles[baseOf(name)] ?? baseOf(name);

export const UNEMPLOYMENT = 'UE';
export const RISK = 'RISK';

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
          : x.name === RISK
            ? score <= 12
            : strategy === 'VAA'
              ? score >= 0
              : score > 0;
      return { ...x, score, fine };
    });
};

export type Measure =
  | 'jobs'
  | 'risk'
  | 'wins'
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
  if (name === RISK) return 'risk';
  if (strategy === 'AI-GLIDE') return 'wins';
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

// The two ways a signal can lead: how much went there, and what it chose from,
// the best first. Offensive ETFs that are the signal themselves are not repeated
export const branchesOf = (
  strategy: string,
  { holdings, watched }: { holdings: Holding[]; watched: Watched[] },
) => {
  const bought = holdings.flatMap((holding) => holding.from ?? [holding]);
  const birds = birdsOf(strategy, watched);
  return (['offense', 'defense'] as const).map((group) => {
    const shareOf = ({ ratio, defenseRatio }: Holding) =>
      group === 'defense' ? defenseRatio : ratio - defenseRatio;
    return {
      group,
      share: bought.reduce((sum, holding) => sum + shareOf(holding), 0),
      options: watched
        .filter((x) => x.group === group && birds[0]?.group !== group)
        .map((x) => ({
          ...x,
          picked: bought.some(
            (holding) => holding.name === x.name && shareOf(holding) > 0.01,
          ),
        }))
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
    };
  });
};
