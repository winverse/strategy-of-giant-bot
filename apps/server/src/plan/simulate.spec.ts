import { describe, expect, it } from 'bun:test';
import { averageHeld, createSimulator } from '#plan/simulate';

const days = [
  '2026-11-30',
  '2026-12-01',
  '2026-12-02',
  '2026-12-03',
  '2026-12-04',
];
const hold = (name: string) => [{ name, ratio: 100, defenseRatio: 0 }];

it('평균 비중은 들고 있던 날 수로 재고, 아직 수익이 없는 마지막 신호는 뺀다', () => {
  const names = ['SPY', 'GLD', 'BIL'];
  const held = averageHeld([0, 5, 12], { start: 2, end: 12 }, (day) => [
    { name: names[[0, 5, 12].indexOf(day)], ratio: 100, defenseRatio: 0 },
  ]);
  // 시작 전에 고른 것은 사흘, 다음 것은 이레
  expect(held.map(({ name, ratio }) => [name, ratio])).toEqual([
    ['SPY', 30],
    ['GLD', 70],
  ]);
});

describe('createSimulator', () => {
  const simulator = createSimulator(
    {
      days,
      start: 1,
      closes: { A: [50, 100, 110, 110, 121], B: [10, 10, 10, 20, 20] },
    },
    // 12월 2일 신호부터 B로 바뀐다
    (_, day) => hold(day >= 2 ? 'B' : 'A'),
  );

  it('바꾸는 날의 종가까지는 앞 종목, 그다음 날부터 새 종목의 수익률이다', () => {
    const { line, moves, traded, last } = simulator.run('x', 'm2');

    expect(line.map((value) => Math.round(value))).toEqual([
      100, 110, 220, 220,
    ]);
    expect(moves).toBe(1);
    // 모두 팔고 모두 산다
    expect(traded).toBeCloseTo(2, 6);
    expect(days[last]).toBe('2026-12-02');
  });

  it('바꾸는 날이 오지 않았으면 처음 종목을 그대로 든다', () => {
    const { line, moves } = simulator.run('x', 'm30');

    expect(line.at(-1)).toBeCloseTo(121, 6);
    expect(moves).toBe(0);
  });

  it('가장 좋은 날을 고르고, 같으면 더 늦은 날을 고른다', () => {
    expect(simulator.best('x', 'month')).toBe('m2');

    const flat = createSimulator(
      { days, start: 1, closes: { A: [1, 1, 1, 1, 1] } },
      () => hold('A'),
    );
    expect(flat.best('x', 'month')).toBe('m31');
  });
});
