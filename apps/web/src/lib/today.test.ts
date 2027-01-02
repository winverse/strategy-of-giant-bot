/// <reference types="bun" />
import { expect, it } from 'bun:test';
import type { Plans } from '@/lib/api';
import { callOf, leadsOf, toToday } from '@/lib/today';

const asOf = '2026-12-31';
const all = (name: string) => [{ name, ratio: 100, defenseRatio: 0 }];
const strategy = (
  name: string,
  [monthAgo, before, now]: string[],
  date = asOf,
  next = '2027-01-29',
  kind = 'signal',
) => ({
  name,
  kind,
  next,
  now: { date, holdings: all(now) },
  before: { holdings: all(before) },
  monthAgo: all(monthAgo),
});
const view = (...strategies: object[]) =>
  toToday({ asOf, strategies } as unknown as Plans);

it('한 달 사이 5%p 넘게 바뀌면 사고팔 때, 아니면 그대로 둔다', () => {
  expect([callOf(25, 5), callOf(25, 30), callOf(30, 26)]).toEqual([
    'sell',
    'buy',
    'keep',
  ]);
});

it('1~3년 국채는 단기채로, 리츠는 주식으로 세고 고정 비중 전략은 평균에서 뺀다', () => {
  const { calls, count } = view(
    strategy('HAA', ['VNQ', 'VNQ', 'SHY']),
    strategy('DAA', ['BIL', 'BIL', 'BIL']),
    strategy('PP', ['GLD', 'GLD', 'GLD'], asOf, '2027-12-31', 'fixed'),
  );
  expect(count).toBe(2);
  expect(calls.map(({ group, before, now }) => [group, before, now])).toEqual([
    ['stock', 50, 0],
    ['bond', 0, 0],
    ['short', 50, 100],
    ['goods', 0, 0],
  ]);
  expect(leadsOf(calls)).toEqual({ sell: 'stock', buy: 'short' });
});

it('마지막 종가에 신호가 나온 전략만 할 일이 되고, 같은 일은 한 줄로 묶는다', () => {
  const { tasks, next } = view(
    strategy('HAA', ['SPY', 'SPY', 'BIL']),
    strategy('VAA', ['QQQ', 'QQQ', 'SHY']),
    strategy('GEM', ['SPY', 'VEU', 'SPY']),
    strategy('ADM', ['SPY', 'TLT', 'TLT']),
    strategy('PAA', ['SPY', 'SPY', 'IEF'], '2026-12-23', '2027-01-08'),
    strategy('PP', ['GLD', 'GLD', 'GLD'], asOf, '2027-12-31', 'fixed'),
  );
  expect(tasks).toEqual([
    { kind: 'swap', from: 'stock', to: 'short', names: ['HAA', 'VAA'] },
    { kind: 'inside', names: ['GEM'] },
    { kind: 'same', names: ['ADM'] },
    { kind: 'even', names: ['PP'] },
  ]);
  expect(next).toEqual({ date: '2027-01-08', names: ['PAA'] });
});

it('매일 확인하는 전략은 바뀐 날만 할 일이 되고, 다음 신호 날짜에는 넣지 않는다', () => {
  const daily = (before: string, now: string) =>
    view(
      strategy('HAA', ['SPY', 'SPY', 'SPY'], '2026-12-23', '2027-01-08'),
      strategy('CANARY', [before, before, now], asOf, '2027-01-04', 'daily'),
    );

  expect(daily('SPY', 'SPY').tasks).toEqual([]);
  expect(daily('SPY', 'BIL').tasks).toEqual([
    {
      kind: 'swap',
      from: 'stock',
      to: 'short',
      on: '2027-01-04',
      names: ['CANARY'],
    },
  ]);
  expect(daily('SPY', 'BIL').next).toEqual({
    date: '2027-01-08',
    names: ['HAA'],
  });
});
