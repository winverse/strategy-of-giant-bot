/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { Allocation, Mode, Strategy } from '@/lib/api';
import {
  monthHeadline,
  monthReason,
  nextMonth,
  sideShares,
  toParts,
} from '@/lib/month';

type Held = [name: string, ratio: number, defenseRatio: number];

const allocation = (
  strategy: Strategy,
  mode: Mode,
  holdings: Held[],
  canary: [string, boolean][] = [],
): Allocation => ({
  strategy,
  baseDate: '2026-11-30',
  mode,
  holdings: holdings.map(([name, ratio, defenseRatio]) => ({
    name,
    ratio,
    defenseRatio,
  })),
  canary: canary.map(([name, favorable]) => ({
    name,
    favorable,
    momentumScore: 0,
  })),
});

const shares = (each: Allocation) =>
  sideShares(toParts(each)).map(({ side, ratio }) => [side, ratio]);

const defense = (strategy: Strategy) =>
  allocation(strategy, 'defense', [['SHY', 100, 100]]);

describe('공격과 방어 몫', () => {
  it('전부 방어이거나 전부 공격이면 한쪽만 나온다', () => {
    expect(shares(defense('VAA'))).toEqual([['defense', 100]]);

    const six = ['A', 'B', 'C', 'D', 'E', 'F'].map(
      (name): Held => [name, 16.67, 0],
    );
    expect(shares(allocation('DAA', 'offense', six))).toEqual([
      ['offense', 100],
    ]);
  });

  it('양쪽에 담은 종목은 둘로 나누고 방어를 뒤에 둔다', () => {
    const parts = toParts(
      allocation('HAA', 'mixed', [
        ['IEF', 50, 25],
        ['SPY', 25, 0],
        ['VEA', 25, 0],
      ]),
    );

    expect(parts.map(({ name, ratio, side }) => [name, ratio, side])).toEqual([
      ['IEF', 25, 'offense'],
      ['SPY', 25, 'offense'],
      ['VEA', 25, 'offense'],
      ['IEF', 25, 'defense'],
    ]);
    expect(sideShares(parts).map(({ ratio }) => ratio)).toEqual([75, 25]);
  });
});

describe('monthHeadline', () => {
  it('셋이 같으면 한마디로, 다르면 나눠 말한다', () => {
    expect(
      monthHeadline([defense('HAA'), defense('DAA'), defense('VAA')]),
    ).toBe('세 전략 모두 방어입니다');
    expect(
      monthHeadline([
        allocation('HAA', 'offense', [['SPY', 100, 0]]),
        allocation('DAA', 'mixed', [
          ['GSG', 50, 0],
          ['IEF', 50, 50],
        ]),
        defense('VAA'),
      ]),
    ).toBe('HAA는 공격, DAA는 일부\u00a0방어, VAA는 방어입니다');
  });

  it('HAA의 상위 네 종목이 모두 방어로 가면 방어라고 말한다', () => {
    const allCash = allocation('HAA', 'mixed', [['BIL', 100, 100]]);

    expect(monthHeadline([allCash, defense('DAA'), defense('VAA')])).toBe(
      '세 전략 모두 방어입니다',
    );
    expect(monthReason(allCash)).toBe(
      'TIP이 0점을 넘었지만, 상위 네 종목이 모두 0점 이하라서 방어합니다',
    );
  });
});

describe('monthReason', () => {
  it('확인한 종목으로 이유를 말한다', () => {
    expect(
      monthReason(
        allocation(
          'VAA',
          'defense',
          [],
          [
            ['SPY', true],
            ['VEA', false],
            ['VWO', false],
            ['AGG', true],
          ],
        ),
      ),
    ).toBe('확인한 4종목 중 VEA·VWO가 0점 아래라서 방어합니다');
    expect(
      monthReason(
        allocation(
          'DAA',
          'mixed',
          [],
          [
            ['BND', false],
            ['VWO', true],
          ],
        ),
      ),
    ).toBe('VWO만 0점을 넘어 절반은 방어합니다');
    expect(monthReason(allocation('HAA', 'defense', []))).toBe(
      'TIP이 0점 이하라서 방어합니다',
    );
  });
});

describe('nextMonth', () => {
  it('12월 다음은 1월이다', () => {
    expect(nextMonth('2026-11-30')).toBe(12);
    expect(nextMonth('2026-12-31')).toBe(1);
  });
});
