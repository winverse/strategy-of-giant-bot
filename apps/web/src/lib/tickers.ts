import type { ScoreGroup } from '@/lib/api';
import { groupLabel } from '@/lib/labels';

export type TickerInfo = {
  name: string;
  description?: string;
  groups: string[];
};

// Each ticker once, in the strategy's group order (DAA lists VWO and LQD
// twice, HAA lists IEF twice), with every group it belongs to
export const uniqueTickers = (scores: ScoreGroup[]): TickerInfo[] => {
  const byName = new Map<string, TickerInfo>();

  for (const { group, tickers } of scores) {
    for (const { name, description } of tickers) {
      const found = byName.get(name);
      if (found) found.groups.push(group);
      else byName.set(name, { name, description, groups: [group] });
    }
  }

  return [...byName.values()];
};

export const groupsText = (groups: string[]) =>
  groups.map((group) => groupLabel[group] ?? group).join('·');

// A cell's fill by sign: above zero light red with ink, below zero blue with
// white text; the printed number keeps its sign
export const signFill = (value: number) =>
  value > 0
    ? { fill: 'var(--colors-cell-up)', ink: 'var(--colors-ink)' }
    : value < 0
      ? { fill: 'var(--colors-cell-down)', ink: 'var(--colors-panel)' }
      : { fill: 'var(--colors-panel)', ink: 'var(--colors-ink)' };

// Weight held in three steps (34% or less, 67% or less, more)
export const weightFill = (ratio: number) =>
  ratio <= 34
    ? { fill: 'var(--colors-weight1)', ink: 'var(--colors-ink)' }
    : ratio <= 67
      ? { fill: 'var(--colors-weight2)', ink: 'var(--colors-panel)' }
      : { fill: 'var(--colors-weight3)', ink: 'var(--colors-panel)' };
