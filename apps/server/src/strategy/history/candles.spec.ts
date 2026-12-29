import { describe, expect, it } from 'bun:test';
import type { RawHistoricalPrice } from '#price/price.types';
import { periodStart, toCandles } from '#strategy/history/candles';

// 날짜마다 시가 o, 고가 o+2, 저가 o-1, 종가 o+1, 거래량 10인 가짜 일별 행
const row = (date: string, open: number): RawHistoricalPrice => ({
  date,
  open,
  high: open + 2,
  low: open - 1,
  close: open + 1,
  adjustedClose: open + 1,
  volume: 10,
});

// 캐시처럼 최신 날짜가 먼저
const newestFirst = (rows: RawHistoricalPrice[]) =>
  [...rows].sort((a, b) => b.date.localeCompare(a.date));

describe('periodStart', () => {
  it('주는 월요일, 달은 1일에서 시작한다', () => {
    expect(periodStart('2026-11-27', 'week')).toBe('2026-11-23');
    expect(periodStart('2026-11-23', 'week')).toBe('2026-11-23');
    // 일요일은 그 주 월요일(6일 전)에 속한다
    expect(periodStart('2026-11-29', 'week')).toBe('2026-11-23');
    expect(periodStart('2026-11-27', 'month')).toBe('2026-11-01');
    expect(periodStart('2026-11-27', 'day')).toBe('2026-11-27');
  });
});

describe('toCandles', () => {
  it('일봉은 행마다 하나이고, 오래된 것부터, 전 봉 종가 대비 변화율을 단다', () => {
    const candles = toCandles(
      newestFirst([row('2026-11-24', 100), row('2026-11-25', 110)]),
      'day',
      '2026-12-03',
    );

    expect(candles.map(({ time }) => time)).toEqual([
      '2026-11-24',
      '2026-11-25',
    ]);
    expect(candles[0].change).toBeNull();
    // 111 / 101 - 1
    expect(candles[1].change).toBe(9.9);
    expect(candles.every(({ inProgress }) => !inProgress)).toBe(true);
  });

  it('추수감사절로 나흘뿐인 주도 월요일 시가부터 금요일 종가까지 한 봉으로 묶는다', () => {
    // 2026-11-26(목)은 휴장
    const week = [
      row('2026-11-23', 100),
      row('2026-11-24', 90),
      row('2026-11-25', 120),
      row('2026-11-27', 105),
    ];
    const [candle] = toCandles(newestFirst(week), 'week', '2026-12-03');

    expect(candle).toEqual({
      time: '2026-11-23',
      from: '2026-11-23',
      to: '2026-11-27',
      open: 100,
      high: 122,
      low: 89,
      close: 106,
      volume: 40,
      change: null,
      inProgress: false,
    });
  });

  it('월요일이 휴장인 주도 그 주 월요일을 봉의 시각으로 쓴다', () => {
    // 2026-01-19(월) 마틴 루서 킹 데이
    const candles = toCandles(
      newestFirst([
        row('2026-01-12', 99),
        row('2026-01-16', 100),
        row('2026-01-20', 101),
        row('2026-01-23', 102),
      ]),
      'week',
      '2026-12-03',
    );

    expect(candles.map(({ time, from, to }) => [time, from, to])).toEqual([
      ['2026-01-12', '2026-01-12', '2026-01-16'],
      ['2026-01-19', '2026-01-20', '2026-01-23'],
    ]);
  });

  it('끝나지 않은 이번 달과 이번 주는 진행 중으로 표시한다', () => {
    const prices = newestFirst([
      row('2026-11-02', 96),
      row('2026-11-27', 100),
      row('2026-11-30', 104),
      row('2026-12-01', 108),
      row('2026-12-02', 98),
    ]);

    const months = toCandles(prices, 'month', '2026-12-03');
    expect(months).toHaveLength(2);
    expect(months[0]).toMatchObject({
      time: '2026-11-01',
      close: 105,
      inProgress: false,
    });
    // 12월은 이틀치뿐: 12-01 시가, 12-02 종가, 고가·저가는 두 날 중
    expect(months[1]).toMatchObject({
      time: '2026-12-01',
      from: '2026-12-01',
      to: '2026-12-02',
      open: 108,
      high: 110,
      low: 97,
      close: 99,
      volume: 20,
      // 99 / 105 - 1
      change: -5.71,
      inProgress: true,
    });

    const weeks = toCandles(prices, 'week', '2026-12-03');
    expect(weeks.map(({ time, inProgress }) => [time, inProgress])).toEqual([
      ['2026-11-02', false],
      ['2026-11-23', false],
      ['2026-11-30', true],
    ]);
  });

  it('주의 마지막 날(일요일)이 지나면 진행 중이 아니다', () => {
    const [week] = toCandles(
      newestFirst([row('2026-11-23', 99), row('2026-11-27', 100)]),
      'week',
      '2026-11-30',
    );

    expect(week.inProgress).toBe(false);
  });

  it('가격 창이 중간에 잘라 앞날이 빠진 가장 오래된 주·달은 뺀다', () => {
    // 2023-11-01(수)이 11월 첫 평일인데 데이터는 11-03(금)부터
    const prices = newestFirst([
      row('2023-11-03', 100),
      row('2023-11-06', 101),
      row('2023-12-01', 102),
    ]);

    expect(
      toCandles(prices, 'month', '2026-12-03').map(({ time }) => time),
    ).toEqual(['2023-12-01']);
    expect(
      toCandles(prices, 'week', '2026-12-03').map(({ time }) => time),
    ).toEqual(['2023-11-06', '2023-11-27']);
    // 일봉은 그대로
    expect(toCandles(prices, 'day', '2026-12-03')).toHaveLength(3);
  });
});
