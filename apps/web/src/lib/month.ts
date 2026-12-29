import type { Allocation, Strategy } from '@/lib/api';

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

// A no-break space keeps the two words on one line
const stances = ['공격', '일부\u00a0방어', '방어'] as const;

// From what is held, not from mode: HAA's mode is mixed even when all four
// picks gave their share to defense
const stanceOf = (allocation: Pick<Allocation, 'holdings'>) => {
  const sides = sideShares(toParts(allocation)).map(({ side }) => side);
  return sides.length > 1
    ? stances[1]
    : sides[0] === 'defense'
      ? stances[2]
      : stances[0];
};

export const monthHeadline = (
  allocations: Pick<Allocation, 'strategy' | 'holdings'>[],
) => {
  const groups = stances.flatMap((stance) => {
    const names = allocations
      .filter((allocation) => stanceOf(allocation) === stance)
      .map(({ strategy }) => strategy);
    return names.length > 0 ? [{ stance, names }] : [];
  });

  return groups.length === 1
    ? `세 전략 모두 ${groups[0].stance}입니다`
    : `${groups
        .map(({ stance, names }) => `${names.join('·')}는 ${stance}`)
        .join(', ')}입니다`;
};

// Why the month's rule chose this side, from the assets it checks
export const monthReason = (allocation: Allocation) => {
  const { strategy, mode, canary } = allocation;
  const names = (favorable: boolean) =>
    canary
      .filter((each) => each.favorable === favorable)
      .map(({ name }) => name);
  const reasons: Record<Strategy, () => string> = {
    VAA: () =>
      mode === 'offense'
        ? `확인한 ${canary.length}종목이 모두 0점 이상이라 점수가 가장 높은 종목을 듭니다`
        : names(true).length === 0
          ? `확인한 ${canary.length}종목이 모두 0점 아래라서 방어합니다`
          : `확인한 ${canary.length}종목 중 ${names(false).join('·')}가 0점 아래라서 방어합니다`,
    DAA: () =>
      mode === 'offense'
        ? `${names(true).join('·')}가 모두 0점을 넘어 여섯 종목에 나눕니다`
        : mode === 'mixed'
          ? `${names(true).join('·')}만 0점을 넘어 절반은 방어합니다`
          : `${names(false).join('·')}가 모두 0점 이하라서 방어합니다`,
    HAA: () =>
      mode === 'defense'
        ? 'TIP이 0점 이하라서 방어합니다'
        : mode === 'mixed'
          ? stanceOf(allocation) === '방어'
            ? 'TIP이 0점을 넘었지만, 상위 네 종목이 모두 0점 이하라서 방어합니다'
            : 'TIP이 0점을 넘었지만, 상위 네 종목 중 0점 이하인 몫은 방어합니다'
          : 'TIP이 0점을 넘어 점수가 높은 네 종목에 나눕니다',
  };

  return reasons[strategy]();
};

// "2026-11-30" -> 12: the month whose last close decides again
export const nextMonth = (baseDate: string) =>
  (Number(baseDate.slice(5, 7)) % 12) + 1;
