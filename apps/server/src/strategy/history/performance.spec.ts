import { describe, expect, it } from 'bun:test';
import { eachDayOfInterval, format, isWeekend } from 'date-fns';
import type { RawHistoricalPrice } from '#price/price.types';
import {
  priceSeries,
  toPerformance,
  trailingReturns,
} from '#strategy/history/performance';

// 미국 휴장일 몇 개(추수감사절, 독립기념일, 메모리얼 데이)를 뺀 평일
const holidays = ['2026-11-26', '2026-07-03', '2026-05-25'];

// 하루에 1씩 오르는 가격, 최신 날짜가 먼저
const pricesUntil = (end: Date, start = new Date(2024, 9, 1)) =>
  eachDayOfInterval({ start, end })
    .map((date) => format(date, 'yyyy-MM-dd'))
    .filter((date) => !isWeekend(new Date(`${date}T12:00:00`)))
    .filter((date) => !holidays.includes(date))
    .map(
      (date, index): RawHistoricalPrice => ({
        date,
        open: 0,
        high: 0,
        low: 0,
        close: 0,
        adjustedClose: 100 + index,
        volume: 0,
      }),
    )
    .reverse();

const closeOn = (prices: RawHistoricalPrice[], date: string) =>
  prices.find((price) => price.date === date)?.adjustedClose ?? Number.NaN;

const pct = (to: number, from: number) =>
  Number(((to / from) * 100 - 100).toFixed(2));

describe('trailingReturns', () => {
  it('최근 종가에서 7일, 1개월, 6개월 전(달력 기준) 종가와 견준다', () => {
    // 2026-12-02(수): 7일 전 11-25(수), 1개월 전 11-02(월), 6개월 전 06-02(화)
    const prices = pricesUntil(new Date(2026, 11, 2));
    const latest = closeOn(prices, '2026-12-02');

    expect(trailingReturns(prices)).toEqual({
      week: {
        from: '2026-11-25',
        rateOfReturn: pct(latest, closeOn(prices, '2026-11-25')),
      },
      month: {
        from: '2026-11-02',
        rateOfReturn: pct(latest, closeOn(prices, '2026-11-02')),
      },
      sixMonths: {
        from: '2026-06-02',
        rateOfReturn: pct(latest, closeOn(prices, '2026-06-02')),
      },
    });
  });

  it('목표일이 휴장일이면 그 전 거래일 종가를 쓴다 (추수감사절 → 수요일)', () => {
    // 2026-12-03(목)의 7일 전은 11-26 추수감사절이라 11-25
    const prices = pricesUntil(new Date(2026, 11, 3));

    expect(trailingReturns(prices).week.from).toBe('2026-11-25');
  });

  it('목표일이 주말이면 그 전 금요일 종가를 쓴다', () => {
    // 2026-11-30(월): 1개월 전 10-30(금), 6개월 전 05-30(토) → 05-29(금), 7일 전 11-23(월)
    const prices = pricesUntil(new Date(2026, 10, 30));
    const { week, month, sixMonths } = trailingReturns(prices);

    expect([week.from, month.from, sixMonths.from]).toEqual([
      '2026-11-23',
      '2026-10-30',
      '2026-05-29',
    ]);
  });

  it('달 길이가 달라도 달력의 같은 날 또는 그 달 마지막 날로 간다 (3월 31일 → 2월 28일)', () => {
    const prices = pricesUntil(new Date(2026, 2, 31));

    expect(trailingReturns(prices).month.from).toBe('2026-02-27');
  });
});

describe('priceSeries', () => {
  const today = new Date(2026, 11, 3, 6);
  const prices = pricesUntil(new Date(2026, 11, 2));

  it('24개월 이력보다 한 달 앞선 월말(2024-11-29)에서 100으로 시작한다', () => {
    const { series } = priceSeries(prices, today);

    expect(series[0]).toEqual({ date: '2024-11-29', index: 100, drawdown: 0 });
    expect(series.at(-1)?.date).toBe('2026-12-02');
    expect(series.at(-1)?.index).toBe(
      Number(
        (
          (closeOn(prices, '2026-12-02') / closeOn(prices, '2024-11-29')) *
          100
        ).toFixed(2),
      ),
    );
  });

  it('주마다 마지막 종가와 모든 월말 종가를 남긴다', () => {
    const dates = priceSeries(prices, today).series.map(({ date }) => date);

    // 금요일과 월말(2025-12-31 수요일, 2026-11-30 월요일)
    expect(dates).toContain('2025-12-05');
    expect(dates).toContain('2025-12-31');
    expect(dates).toContain('2026-11-30');
    // 주 중간의 평일은 월말이 아니면 빠진다
    expect(dates).not.toContain('2025-12-03');
  });

  it('고점 대비 하락폭은 0 이하이고, 가장 깊은 하락을 날짜와 함께 준다', () => {
    const falling = pricesUntil(new Date(2026, 11, 2)).map((price) => ({
      ...price,
      adjustedClose:
        price.date === '2026-03-02' ? 50 : price.date > '2026-03-02' ? 90 : 100,
    }));
    const { series, maxDrawdown } = priceSeries(falling, today);

    expect(series.every(({ drawdown }) => drawdown <= 0)).toBe(true);
    expect(maxDrawdown).toEqual({ date: '2026-03-02', drawdown: -50 });
    expect(series.at(-1)?.drawdown).toBe(-10);
  });
});

describe('toPerformance', () => {
  it('점수가 쓰는 월말 종가 날짜(기준 월말 먼저)를 함께 준다', () => {
    const prices = pricesUntil(new Date(2026, 11, 2));
    const performance = toPerformance('SPY', prices, new Date(2026, 11, 3, 6));

    expect(performance.description).toBe('S&P500');
    expect(performance.latest.date).toBe('2026-12-02');
    expect(performance.scoreDates).toEqual([
      '2026-11-30',
      '2026-10-30',
      '2026-08-31',
      '2026-05-29',
      '2025-11-28',
    ]);
  });
});
