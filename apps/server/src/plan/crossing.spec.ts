import { expect, it } from 'bun:test';
import { crossingOf } from '#plan/crossing';
import { createSimulator, nextCloses } from '#plan/simulate';

it('55%를 넘으면 주식을 10%만 남기고, 45% 아래로 내려와야 다시 산다', () => {
  const stocks = crossingOf([50, 55, 55.1, 50, 45, 44.9, 50]).map(
    ({ holdings }) => holdings.find(({ name }) => name === 'SPY')?.ratio,
  );

  expect(stocks).toEqual([100, 100, 10, 10, 10, 100, 100]);
});

it('첫날 전의 신호는 모르므로 가까운 쪽에서 시작한다', () => {
  expect(crossingOf([51])[0].mode).toBe('defense');
  expect(crossingOf([50])[0].mode).toBe('offense');
});

it('빠졌을 때 단기채 몫만 방어로 센다', () => {
  const [{ mode, holdings, scores }] = crossingOf([80]);

  expect(mode).toBe('defense');
  expect(holdings).toEqual([
    { name: 'BIL', ratio: 90, defenseRatio: 90 },
    { name: 'SPY', ratio: 10, defenseRatio: 0 },
  ]);
  expect(scores).toEqual([80, null, null]);
});

it('신호가 나온 다음 거래일 종가에 사고판다', () => {
  const days = ['05', '06', '07', '08', '09', '12', '13', '14'].map(
    (day) => `2026-01-${day}`,
  );
  const closes = {
    SPY: days.map((_, i) => 100 * 1.1 ** i),
    BIL: days.map(() => 100),
  };
  const signals = crossingOf([0, 0, 80, 80, 80, 0, 0, 0]);
  const { line } = createSimulator(
    { days, start: 0, closes, fills: nextCloses(closes) },
    (_, day) => signals[day].holdings,
  ).run('CANARY', 'd');

  // 7일 신호는 8일 종가에 팔리므로 8일까지 주식으로 오르고, 12일 신호는 13일에 산다
  expect(line.map((value) => Number(value.toFixed(2)))).toEqual([
    100, 110, 121, 133.1, 134.43, 135.78, 137.13, 150.85,
  ]);
});
