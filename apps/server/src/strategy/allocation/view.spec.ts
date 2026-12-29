import { describe, expect, it } from 'bun:test';
import { toAllocationView } from '#strategy/allocation/view';
import { summaryOf } from '#test/fixtures/summary';

const totalOf = (holdings: { ratio: number }[]) =>
  holdings.reduce((sum, { ratio }) => sum + ratio, 0);

describe('toAllocationView VAA', () => {
  const offense = { SPY: 18.2, VEA: 5.3, VWO: 1.2, AGG: 25.7 };
  const defense = { SHY: 16.8, IEF: 31.9, LQD: -21.9 };

  it('공격 점수가 모두 0 이상이면 점수가 가장 높은 공격 종목 하나에 100%', () => {
    const view = toAllocationView('VAA', summaryOf({ offense, defense }));

    expect(view.mode).toBe('offense');
    expect(view.baseDate).toBe('2026-10-30');
    expect(view.holdings).toEqual([
      {
        name: 'AGG',
        description: '미국 혼합 채권',
        ratio: 100,
        defenseRatio: 0,
      },
    ]);
    expect(view.canary.map(({ name, favorable }) => [name, favorable])).toEqual(
      [
        ['SPY', true],
        ['VEA', true],
        ['VWO', true],
        ['AGG', true],
      ],
    );
  });

  it('공격 점수 하나라도 Minus면 방어 모드이고, 그 종목만 favorable이 false다', () => {
    const view = toAllocationView(
      'VAA',
      summaryOf({ offense: { ...offense, VEA: -5.3 }, defense }),
    );

    expect(view.mode).toBe('defense');
    expect(view.holdings.map(({ name }) => name)).toEqual(['IEF']);
    expect(
      view.canary.filter(({ favorable }) => !favorable).map(({ name }) => name),
    ).toEqual(['VEA']);
  });

  it('점수가 정확히 0인 공격 종목은 Minus가 아니다', () => {
    const view = toAllocationView(
      'VAA',
      summaryOf({ offense: { ...offense, VEA: 0 }, defense }),
    );

    expect(view.mode).toBe('offense');
  });
});

describe('toAllocationView DAA', () => {
  const offense = { SPY: 18.2, GSG: 185.9, TLT: 61, VNQ: 48.5, GLD: 3, HYG: 2 };
  const defense = { SHY: 16.8, IEF: 31.9 };

  it('카나리아가 둘 다 Plus면 공격 모드, 6개 종목 비중은 리포트 글과 같다', () => {
    const view = toAllocationView(
      'DAA',
      summaryOf({ canary: { BND: 1, VWO: 2 }, offense, defense }),
    );

    expect(view.mode).toBe('offense');
    expect(view.holdings.map(({ ratio }) => ratio)).toEqual(
      Array(6).fill(16.67),
    );
    expect(totalOf(view.holdings)).toBeCloseTo(100, 1);
    expect(view.canary.every(({ favorable }) => favorable)).toBe(true);
  });

  it('카나리아 하나만 Plus면 혼합 모드, 공격 50%와 방어 50%', () => {
    const view = toAllocationView(
      'DAA',
      summaryOf({ canary: { BND: 27.6, VWO: -106 }, offense, defense }),
    );

    expect(view.mode).toBe('mixed');
    expect(view.holdings.map(({ name, ratio }) => [name, ratio])).toEqual([
      ['GSG', 16.67],
      ['TLT', 16.67],
      ['VNQ', 16.67],
      ['IEF', 50],
    ]);
    expect(view.canary.map(({ favorable }) => favorable)).toEqual([
      true,
      false,
    ]);
    expect(view.holdings.map(({ defenseRatio }) => defenseRatio)).toEqual([
      0, 0, 0, 50,
    ]);
  });

  it('같은 종목이 공격과 방어에 모두 뽑히면 방어 몫은 뒤의 것에만 붙는다', () => {
    const view = toAllocationView(
      'DAA',
      summaryOf({
        canary: { BND: 1, VWO: -1 },
        offense: { ...offense, LQD: 99 },
        defense: { ...defense, LQD: 99 },
      }),
    );

    expect(
      view.holdings
        .filter(({ name }) => name === 'LQD')
        .map(({ ratio, defenseRatio }) => [ratio, defenseRatio]),
    ).toEqual([
      [16.67, 0],
      [50, 50],
    ]);
  });

  it('카나리아가 둘 다 0 이하면 방어 모드, 방어 종목 하나에 100%', () => {
    const view = toAllocationView(
      'DAA',
      summaryOf({ canary: { BND: 0, VWO: -1 }, offense, defense }),
    );

    expect(view.mode).toBe('defense');
    expect(view.holdings).toEqual([
      {
        name: 'IEF',
        description: '미국 중기(7~10년) 채권',
        ratio: 50 + 50,
        defenseRatio: 100,
      },
    ]);
  });
});

describe('toAllocationView HAA', () => {
  const offense = {
    SPY: 10,
    IWM: 6,
    VEA: 4,
    VWO: 2,
    VNQ: -2,
    DBC: -3,
    IEF: -4,
    TLT: -5,
  };
  const toSummary = (tip: number, scores = offense, bil = 0.3) =>
    summaryOf({
      canary: { TIP: tip },
      offense: scores,
      defense: { BIL: bil, IEF: scores.IEF },
    });

  it('카나리아 TIP이 Plus고 상위 4개가 모두 Plus면 25%씩, 공격 모드', () => {
    const view = toAllocationView('HAA', toSummary(1.5));

    expect(view.mode).toBe('offense');
    expect(view.holdings.map(({ name, ratio }) => [name, ratio])).toEqual([
      ['SPY', 25],
      ['IWM', 25],
      ['VEA', 25],
      ['VWO', 25],
    ]);
    expect(view.canary).toEqual([
      {
        name: 'TIP',
        description: '물가연동 국채(TIPS)',
        momentumScore: 1.5,
        favorable: true,
      },
    ]);
  });

  it('상위 종목 일부가 0 이하면 그 몫이 안전 자산으로 가서 혼합 모드', () => {
    const view = toAllocationView(
      'HAA',
      toSummary(1.5, { ...offense, VEA: 0, VWO: -1 }),
    );

    expect(view.mode).toBe('mixed');
    expect(view.holdings.map(({ name, ratio }) => [name, ratio])).toEqual([
      ['SPY', 25],
      ['IWM', 25],
      ['BIL', 50],
    ]);
    expect(totalOf(view.holdings)).toBe(100);
  });

  it('IEF가 공격과 안전 자산에 함께 뽑히면 합친 비중에서 방어 몫을 따로 알린다', () => {
    const view = toAllocationView(
      'HAA',
      toSummary(1.5, { ...offense, IEF: 5, VEA: -1, VWO: -2 }),
    );

    expect(
      view.holdings.map(({ name, ratio, defenseRatio }) => [
        name,
        ratio,
        defenseRatio,
      ]),
    ).toEqual([
      ['SPY', 25, 0],
      ['IWM', 25, 0],
      ['IEF', 50, 25],
    ]);
  });

  it('카나리아가 0 이하면 방어 모드, 안전 자산 하나에 100%', () => {
    const view = toAllocationView('HAA', toSummary(0));

    expect(view.mode).toBe('defense');
    expect(view.canary[0].favorable).toBe(false);
    expect(view.holdings).toEqual([
      {
        name: 'BIL',
        description: '미국 초단기(1~3개월) 국채',
        ratio: 100,
        defenseRatio: 100,
      },
    ]);
  });
});

describe('toAllocationView GTAA', () => {
  const viewOf = (scores: number[]) => {
    const [SPY, VEA, IEF, VNQ, DBC] = scores;
    return toAllocationView(
      'GTAA',
      summaryOf({
        offense: { SPY, VEA, IEF, VNQ, DBC },
        defense: { BIL: 0.4 },
      }),
    );
  };

  it('일부가 평균 아래면 혼합 모드이고 BIL 몫만 방어다. 카나리아는 없다', () => {
    const view = viewOf([1, -1, 1, 0, 1]);

    expect(view.mode).toBe('mixed');
    expect(view.canary).toEqual([]);
    expect(
      view.holdings.map(({ name, ratio, defenseRatio }) => [
        name,
        ratio,
        defenseRatio,
      ]),
    ).toEqual([
      ['SPY', 20, 0],
      ['IEF', 20, 0],
      ['DBC', 20, 0],
      ['BIL', 40, 40],
    ]);
  });

  it('모두 평균 위면 공격, 모두 아래면 방어 모드다', () => {
    expect(viewOf([1, 1, 1, 1, 1]).mode).toBe('offense');
    expect(viewOf([-1, -1, -1, -1, -1]).mode).toBe('defense');
  });
});
