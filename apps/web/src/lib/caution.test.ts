import { expect, it } from 'bun:test';
import { AHEAD, fallsAfter, isCareful, soften, spellsOf } from '@/lib/caution';

it('화면에 40%로 보이는 날부터 조심할 때다', () => {
  expect([39.4, 39.5, 40].map(isCareful)).toEqual([false, true, true]);
});

it('이어진 날은 한 구간으로 묶는다', () => {
  expect(spellsOf([0, 40, 80, 10, 50])).toEqual([
    { from: 1, to: 3 },
    { from: 4, to: 5 },
  ]);
  expect(spellsOf([0, 10])).toEqual([]);
});

it('석 달 안에 7% 넘게 빠진 날의 비율을 조심할 때와 평소로 나눈다', () => {
  // 첫날만 조심할 때고, 그 뒤 100에서 92로 빠졌다가 돌아온다
  const closes = [100, 92, ...Array(AHEAD + 2).fill(100)];
  const shares = [80, ...Array(AHEAD + 3).fill(0)];
  // 둘째 날부터는 더 빠지지 않는다
  expect(fallsAfter(shares, closes)).toEqual({ careful: 100, usual: 0 });
});

it('딱 7%는 넘게 빠진 것이 아니다', () => {
  // 108 * 0.93은 소수점 오차로 100.44보다 크다
  for (const [from, to] of [
    [100, 93],
    [108, 100.44],
  ]) {
    const closes = [from, ...Array(AHEAD).fill(to)];
    const shares = closes.map(() => 80);
    expect(fallsAfter(shares, closes).careful).toBe(0);
  }
});

it('뒤에 석 달이 남지 않은 날은 세지 않는다', () => {
  const closes = [...Array(AHEAD).fill(100), 50];
  const shares = closes.map(() => 0);
  expect(fallsAfter(shares, closes)).toEqual({ careful: null, usual: 100 });
  expect(fallsAfter(shares.slice(1), closes.slice(1)).usual).toBeNull();
});

it('모서리를 다듬어도 바뀐 날과 마지막 값은 그대로다', () => {
  const steps = [0, 0, 0, 0, 100, 100, 100, 80];
  const soft = soften(steps, 2);
  expect(soft.at(-1)).toBe(80);
  // 넷째 날과 다섯째 날 사이에서 절반을 넘는다
  expect(soft[3]).toBeLessThan(50);
  expect(soft[4]).toBeGreaterThan(50);
  expect(soften(steps, 0)).toEqual(steps);
});
