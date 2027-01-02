import { describe, expect, it } from 'bun:test';
import { allocateHAA } from '#strategy/allocation/haa';
import { summaryOf } from '#test/fixtures/summary';

// IEF is in both groups, so it carries one score in both
const toSummary = (tip: number, offense: Record<string, number>, bil: number) =>
  summaryOf({
    canary: { TIP: tip },
    offense,
    defense: { BIL: bil, IEF: offense.IEF },
  });

const offense = {
  SPY: 10,
  IWM: 6,
  VEA: 0,
  VWO: -1,
  VNQ: -2,
  DBC: -3,
  IEF: -4,
  TLT: -5,
};

const totalOf = (allocations: { ratio: number }[]) =>
  allocations.reduce((sum, { ratio }) => sum + ratio, 0);

describe('allocateHAA', () => {
  it('카나리아가 0 이하면 BIL과 IEF 중 점수가 높은 쪽에 전부 넣는다', () => {
    expect(allocateHAA(toSummary(-2.5, offense, 0.3)).allocations).toEqual([
      { name: 'BIL', ratio: 100 },
    ]);
    expect(
      allocateHAA(toSummary(-2.5, { ...offense, IEF: 4 }, 0.3)).allocations,
    ).toEqual([{ name: 'IEF', ratio: 100 }]);
  });

  it('카나리아 점수가 정확히 0이면 방어 모드다', () => {
    const haa = allocateHAA(toSummary(0, offense, 0.3));

    expect(haa.isDefensive).toBe(true);
    expect(haa.offenseTickers).toEqual([]);
    expect(haa.allocations).toEqual([{ name: 'BIL', ratio: 100 }]);
  });

  it('카나리아가 플러스면 공격 자산 상위 4개를 25%씩 사고, 점수가 0 이하인 종목의 몫은 안전 자산으로 보낸다', () => {
    const haa = allocateHAA(toSummary(1.2, offense, 0.3));

    expect(haa.offenseTickers).toEqual(['SPY', 'IWM', 'VEA', 'VWO']);
    expect(haa.replacedCount).toBe(2);
    expect(haa.allocations).toEqual([
      { name: 'SPY', ratio: 25 },
      { name: 'IWM', ratio: 25 },
      { name: 'BIL', ratio: 50 },
    ]);
    expect(totalOf(haa.allocations)).toBe(100);
  });

  it('상위 4개가 모두 플러스면 안전 자산은 사지 않는다', () => {
    const haa = allocateHAA(
      toSummary(
        1.2,
        { SPY: 9, IWM: 8, VEA: 7, VWO: 6, VNQ: 5, DBC: 4, IEF: 3, TLT: 2 },
        20,
      ),
    );

    expect(haa.allocations).toEqual([
      { name: 'SPY', ratio: 25 },
      { name: 'IWM', ratio: 25 },
      { name: 'VEA', ratio: 25 },
      { name: 'VWO', ratio: 25 },
    ]);
  });

  it('IEF가 공격 자산 상위 4개이면서 안전 자산으로도 뽑히면 한 줄로 합친다', () => {
    const haa = allocateHAA(
      toSummary(
        1.2,
        { SPY: 9, IWM: 8, VEA: -1, VWO: -2, VNQ: -3, DBC: -4, IEF: 7, TLT: -5 },
        0.3,
      ),
    );

    expect(haa.offenseTickers).toEqual(['SPY', 'IWM', 'IEF', 'VEA']);
    expect(haa.allocations).toEqual([
      { name: 'SPY', ratio: 25 },
      { name: 'IWM', ratio: 25 },
      { name: 'IEF', ratio: 50 },
    ]);
  });

  it('동점이면 목록에서 앞선 종목을 고른다 (공격 자산, 안전 자산 BIL 우선)', () => {
    const haa = allocateHAA(
      toSummary(
        1,
        { SPY: 5, IWM: 5, VEA: 5, VWO: 5, VNQ: 5, DBC: 5, IEF: 5, TLT: 5 },
        5,
      ),
    );

    expect(haa.offenseTickers).toEqual(['SPY', 'IWM', 'VEA', 'VWO']);
    expect(haa.cashTicker.name).toBe('BIL');
  });
});
