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
