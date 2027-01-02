/// <reference types="bun" />
import { expect, it } from 'bun:test';
import {
  baseOf,
  birdsOf,
  daysBeforePublished,
  isStrategy,
  koreaNames,
  tileOf,
} from '@/lib/strategies';

const seen = (score: number, name = 'SPY') => [
  { name, group: 'canary' as const, score },
  { name: 'IEF', group: 'offense' as const, score: 1 },
];
const isFine = (strategy: string, score: number, name?: string) =>
  birdsOf(strategy, seen(score, name))[0].fine;

it('점수 0은 VAA에서만 괜찮다', () => {
  expect(isFine('VAA', 0)).toBe(true);
  expect(isFine('DAA', 0)).toBe(false);
});

it('실업률은 평균보다 높을 때 위험하다', () => {
  expect(isFine('LAA', 0.1, 'UE')).toBe(false);
  expect(isFine('LAA', -0.1, 'UE')).toBe(true);
});

it('카나리아가 없으면 공격 자산으로 판단한다', () => {
  const [, offense] = seen(1);
  expect(birdsOf('GTAA', [offense]).map(({ name }) => name)).toEqual(['IEF']);
});

it('발표 전 날짜만 센다', () => {
  const dates = ['2023-02-27', '2023-02-28', '2023-03-01'];
  expect(daysBeforePublished('HAA', dates)).toBe(2);
  expect(daysBeforePublished('DAA', dates)).toBe(0);
});

it('K- 전략은 원래 전략의 이름표와 발표일을 쓴다', () => {
  expect(koreaNames.map(baseOf).every(isStrategy)).toBe(true);
  expect(isStrategy('K-DAA')).toBe(false);
  expect(tileOf('K-MA200')).toBe('200');
  expect(daysBeforePublished('K-HAA', ['2023-02-28', '2023-03-01'])).toBe(1);
});
