import type { Allocation } from '@/lib/api';

export type Side = 'offense' | 'defense';
export type Part = {
  name: string;
  description?: string;
  ratio: number;
  side: Side;
};

export const sideLabel: Record<Side, string> = {
  offense: '공격',
  defense: '방어',
};

// Offense first, so the bar and its label read in the same order. A ticker held
// for both reasons becomes two parts.
export const toParts = ({ holdings }: Pick<Allocation, 'holdings'>): Part[] => {
  const part = (side: Side) =>
    holdings.flatMap(({ name, description, ratio, defenseRatio }) => {
      const held = side === 'defense' ? defenseRatio : ratio - defenseRatio;
      return held > 0 ? [{ name, description, ratio: held, side }] : [];
    });

  return [...part('offense'), ...part('defense')];
};

// Percent on each side that holds something. Six 16.67% picks are 100.
export const sideShares = (parts: Part[]) =>
  (['offense', 'defense'] as const).flatMap((side) => {
    const held = parts.filter((part) => part.side === side);
    const sum = held.reduce((total, { ratio }) => total + ratio, 0);
    return held.length > 0 ? [{ side, ratio: Math.round(sum) }] : [];
  });

// "2026-11-30" -> 12: the month the holdings are for
export const nextMonth = (baseDate: string) =>
  (Number(baseDate.slice(5, 7)) % 12) + 1;
