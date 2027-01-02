import { expect, it } from 'bun:test';
import { crossesOf, leadsOf, markedOf, soften } from '@/lib/crosses';

const crosses = (flee: number[]) => crossesOf(leadsOf(flee));

it('50%를 넘거나 밑돈 날만 교차다', () => {
  expect(crosses([40, 55, 60, 45, 45])).toEqual([1, 3]);
});

it('딱 50%인 날은 앞의 쪽이 이어진다', () => {
  expect(crosses([40, 50, 40])).toEqual([]);
  expect(crosses([40, 50, 60])).toEqual([2]);
  expect(leadsOf([40, 50, 50, 60])).toEqual([false, false, false, true]);
});

it('처음부터 한쪽이면 교차가 아니다', () => {
  expect(crosses([50, 80, 90])).toEqual([]);
});

it('모서리를 다듬어도 바뀐 날과 마지막 값은 그대로다', () => {
  const steps = [0, 0, 0, 0, 100, 100, 100, 80];
  const soft = soften(steps, 2);
  expect(soft.at(-1)).toBe(80);
  // 넷째 날과 다섯째 날 사이에서 50%를 넘는다
  expect(soft[3]).toBeLessThan(50);
  expect(soft[4]).toBeGreaterThan(50);
  expect(soften(steps, 0)).toEqual(steps);
});

it('오래 이어진 교차와 마지막 교차에만 점을 찍는다', () => {
  expect(markedOf([10, 12, 300, 1190], 1200)).toEqual([12, 300, 1190]);
});
