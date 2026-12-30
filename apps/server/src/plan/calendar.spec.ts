import { describe, expect, it } from 'bun:test';
import {
  holidaysOf,
  isMonthEnd,
  isTradingDay,
  latestClose,
  lookBack,
  nextRebalance,
  tradingDaysOf,
} from '#plan/calendar';

describe('거래일', () => {
  it('뉴욕증권거래소의 2026년 휴장일을 모두 안다', () => {
    expect([...holidaysOf(2026)].sort()).toEqual([
      '2026-01-01',
      '2026-01-19',
      '2026-02-16',
      '2026-04-03',
      '2026-05-25',
      '2026-06-19',
      '2026-07-03',
      '2026-09-07',
      '2026-11-26',
      '2026-12-25',
    ]);
  });

  it('새해 첫날이 토요일이면 앞 금요일에 쉬지 않는다', () => {
    expect(isTradingDay('2021-12-31')).toBe(true);
    expect(isTradingDay('2023-01-02')).toBe(false);
  });

  it.each([
    ['성금요일 앞 목요일', '2024-03-28', true],
    ['메모리얼 데이 앞 금요일', '2027-05-28', true],
    ['월말 전날', '2026-12-30', false],
    ['월말', '2026-12-31', true],
  ])('월말 판단: %s', (_, date, expected) => {
    expect(isMonthEnd(date)).toBe(expected);
  });
});

describe('lookBack', () => {
  it('월말은 월말끼리, 다른 날은 같은 날짜끼리 비교한다', () => {
    expect(lookBack('2026-04-30', 1)).toBe('2026-03-31');
    expect(lookBack('2026-03-30', 1)).toBe('2026-02-28');
    expect(lookBack('2026-04-15', 12)).toBe('2025-04-15');
  });
});

describe('latestClose', () => {
  it.each([
    ['뉴욕 오후 5시 59분이면 전날 종가', '2026-12-29T22:59:00Z', '2026-12-28'],
    ['뉴욕 오후 6시부터 그날 종가', '2026-12-29T23:00:00Z', '2026-12-29'],
    ['여름에는 한 시간 빠르다', '2026-07-01T22:00:00Z', '2026-07-01'],
    ['주말에는 금요일', '2026-12-20T12:00:00Z', '2026-12-18'],
    ['성탄절에는 전날', '2026-12-26T03:00:00Z', '2026-12-24'],
  ])('%s', (_, now, expected) => {
    expect(latestClose(new Date(now))).toBe(expected);
  });
});

describe('리밸런싱 날짜', () => {
  const dates = [
    '2026-12-24',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-04',
  ];
  const daysOf = (key: string, until = dates.length) =>
    tradingDaysOf(key, dates.slice(0, until)).map((i) => dates[i]);

  it('쉬는 날은 앞 거래일로 옮긴다', () => {
    expect(daysOf('m25')).toEqual(['2026-12-24']);
    expect(daysOf('m27')).toEqual(['2026-12-24']);
    expect(daysOf('m2')).toEqual(['2026-12-31']);
    expect(daysOf('w5')).toEqual(['2026-12-24', '2026-12-31']);
  });

  it('말일, 매일, 연말', () => {
    expect(daysOf('m31')).toEqual(['2026-12-31']);
    expect(daysOf('y')).toEqual(['2026-12-31']);
    expect(daysOf('d')).toEqual(dates);
  });

  it('쉬는 날로 이름 붙은 매매도, 앞 거래일 종가가 나온 그날 센다', () => {
    // 1월 2일은 토요일이라 12월 31일에 매매한다
    expect(daysOf('m2', 5)).toEqual(['2026-12-31']);
    expect(daysOf('m2', 4)).toEqual([]);
  });

  it('다음 날짜는 마지막 종가보다 뒤다', () => {
    expect(nextRebalance('m31', '2026-12-30')).toBe('2026-12-31');
    expect(nextRebalance('m31', '2026-12-31')).toBe('2027-01-29');
    expect(nextRebalance('m2', '2026-12-30')).toBe('2026-12-31');
    expect(nextRebalance('d', '2026-12-31')).toBe('2027-01-04');
    expect(nextRebalance('y', '2026-12-31')).toBe('2027-12-31');
  });
});
