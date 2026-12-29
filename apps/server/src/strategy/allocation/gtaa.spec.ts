import { describe, expect, it } from 'bun:test';
import { allocateGTAA } from '#strategy/allocation/gtaa';
import { summaryOf } from '#test/fixtures/summary';

const allocationsOf = (offense: Record<string, number>) =>
  allocateGTAA(summaryOf({ offense, defense: { BIL: 0.4 } })).allocations;

describe('allocateGTAA', () => {
  it('10개월 평균보다 높은 자산만 20%씩 사고, 나머지 몫은 BIL로 보낸다', () => {
    expect(
      allocationsOf({ SPY: 5, VEA: -1, IEF: 0.01, VNQ: -3, DBC: 2 }),
    ).toEqual([
      { name: 'SPY', ratio: 20 },
      { name: 'IEF', ratio: 20 },
      { name: 'DBC', ratio: 20 },
      { name: 'BIL', ratio: 40 },
    ]);
  });

  it('평균과 정확히 같으면(0) 사지 않는다', () => {
    expect(allocationsOf({ SPY: 0, VEA: 1, IEF: 1, VNQ: 1, DBC: 1 })).toEqual([
      { name: 'VEA', ratio: 20 },
      { name: 'IEF', ratio: 20 },
      { name: 'VNQ', ratio: 20 },
      { name: 'DBC', ratio: 20 },
      { name: 'BIL', ratio: 20 },
    ]);
  });

  it('모두 높으면 BIL을 사지 않고, 모두 낮으면 BIL만 산다', () => {
    expect(
      allocationsOf({ SPY: 1, VEA: 1, IEF: 1, VNQ: 1, DBC: 1 }).map(
        ({ name }) => name,
      ),
    ).toEqual(['SPY', 'VEA', 'IEF', 'VNQ', 'DBC']);
    expect(
      allocationsOf({ SPY: -1, VEA: -1, IEF: -1, VNQ: -1, DBC: -1 }),
    ).toEqual([{ name: 'BIL', ratio: 100 }]);
  });
});
