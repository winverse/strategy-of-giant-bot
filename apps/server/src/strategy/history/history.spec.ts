import { describe, expect, it } from 'bun:test';
import { eachDayOfInterval, format, isWeekend } from 'date-fns';
import type { RawHistoricalPrice } from '#price/price.types';
import { toAllocationView } from '#strategy/allocation/view';
import { toHistory, toSummary } from '#strategy/history/history';
import type { Strategy } from '#strategy/strategy.types';
import { tickersByStrategy } from '#strategy/tickers';

// 평일만, 최신 날짜가 먼저. 종목마다 주기가 다른 물결이라 달마다 모드가 바뀐다
const wave = (ticker: string, start: Date, end: Date): RawHistoricalPrice[] => {
  const seed = [...ticker].reduce((sum, char) => sum + char.charCodeAt(0), 0);

  return eachDayOfInterval({ start, end })
    .filter((date) => !isWeekend(date))
    .map((date, index) => {
      const adjustedClose =
        100 + index * 0.02 + 12 * Math.sin(index / (20 + (seed % 17)) + seed);
      return {
        date: format(date, 'yyyy-MM-dd'),
        open: adjustedClose,
        high: adjustedClose,
        low: adjustedClose,
        close: adjustedClose,
        adjustedClose,
        volume: 0,
      };
    })
    .reverse();
};

const today = new Date(2026, 11, 3, 6);
const cache = new Map<string, RawHistoricalPrice[]>();
const longPrices = (ticker: string) => {
  const prices =
    cache.get(ticker) ??
    wave(ticker, new Date(2023, 10, 1), new Date(2026, 11, 2));
  cache.set(ticker, prices);
  return prices;
};

const strategies: Strategy[] = ['VAA', 'DAA', 'HAA', 'GTAA'];
const totalOf = (holdings: { ratio: number }[]) =>
  holdings.reduce((sum, { ratio }) => sum + ratio, 0);

describe('toHistory', () => {
  it.each(strategies)(
    '%s: 지난 24개 월말을 오래된 순서로 돌려주고, 마지막 달은 이번 달 배분과 같다',
    (strategy) => {
      const { months } = toHistory(strategy, longPrices, today);
      const { strategy: _, ...current } = toAllocationView(
        strategy,
        toSummary(strategy, longPrices, today),
      );

      expect(months).toHaveLength(24);
      expect(months[0].baseDate).toBe('2024-12-31');
      expect(months.at(-1)?.baseDate).toBe('2026-11-30');
      expect(months.map(({ baseDate }) => baseDate)).toEqual(
        months.map(({ baseDate }) => baseDate).sort(),
      );
      expect(months.at(-1)).toMatchObject(current);
    },
  );

  it.each(strategies)(
    '%s: 달마다 비중 합은 100이다 (DAA 6종목은 100.02)',
    (strategy) => {
      for (const { holdings } of toHistory(strategy, longPrices, today)
        .months) {
        expect(Math.abs(totalOf(holdings) - 100)).toBeLessThan(0.021);
      }
    },
  );

  it('물결 가격이라 24개월 안에 공격과 방어가 모두 나온다', () => {
    const modes = new Set(
      strategies.flatMap((strategy) =>
        toHistory(strategy, longPrices, today).months.map(({ mode }) => mode),
      ),
    );

    expect(modes).toContain('offense');
    expect(modes).toContain('defense');
  });

  it('달마다 그 전략의 모든 종목 점수를 그룹과 함께 담는다', () => {
    const [first] = toHistory('HAA', longPrices, today).months;

    expect(first.scores.map(({ group, name }) => `${group}:${name}`)).toEqual(
      Object.entries(tickersByStrategy.HAA).flatMap(([group, tickers]) =>
        tickers.map((ticker) => `${group}:${ticker}`),
      ),
    );
  });

  it('12개월 전 월말이 가격에 없는 달은 빼고, 가장 오래된 가격으로 대신하지 않는다', () => {
    // 2025-09-01부터라 기준 월말 2026-09-30, 10-31, 11-30만 12개월 전(2025-09~11 말)을 덮는다
    const shortPrices = (ticker: string) =>
      wave(ticker, new Date(2025, 8, 1), new Date(2026, 11, 2));

    const { months } = toHistory('VAA', shortPrices, today);

    expect(months.map(({ baseDate }) => baseDate)).toEqual([
      '2026-09-30',
      '2026-10-30',
      '2026-11-30',
    ]);
  });
});
