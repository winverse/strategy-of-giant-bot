import { describe, expect, it, mock, setSystemTime } from 'bun:test';
import { eachDayOfInterval, format, isWeekend } from 'date-fns';
import { today } from '#common/utils/date';
import { InternalServerErrorException } from '@nestjs/common';
import { EquiblesClient, EquiblesError } from '#price/equibles.client';
import { PriceRepository } from '#price/price.repository';
import { coversWindow, PriceService } from '#price/price.service';
import { rawPrices } from '#test/fixtures/prices';

type Row = { ticker: string; date: string; raw: unknown };

// DB 대신 쓰는 메모리 테이블. 조회는 실제 DB처럼 한 틱 늦게 끝난다
const createRepository = () => {
  const rows: Row[] = [];
  const repository = {
    rows,
    find: mock(async (ticker: string, date: string) => {
      await Promise.resolve();
      return rows.find((row) => row.ticker === ticker && row.date === date);
    }),
    create: mock(async (row: Row) => {
      rows.push(row);
      return row;
    }),
    replace: mock(async (row: Row) => {
      const index = rows.findIndex(
        ({ ticker, date }) => ticker === row.ticker && date === row.date,
      );
      rows.splice(index, 1, row);
      return row;
    }),
  };
  return repository;
};

const createService = (
  getHistoricalPrices: (ticker: string) => Promise<unknown>,
) => {
  const repository = createRepository();
  const client = { getHistoricalPrices: mock(getHistoricalPrices) };
  const service = new PriceService(
    client as unknown as EquiblesClient,
    repository as unknown as PriceRepository,
  );
  return { service, repository, client };
};

describe('PriceService.getPrices', () => {
  it('같은 종목을 동시에 찾으면 Equibles는 한 번만 부르고 캐시도 한 줄만 쓴다', async () => {
    const { service, repository, client } = createService(
      async () => rawPrices,
    );

    // DAA는 VWO를 카나리아와 공격 자산 양쪽에서 동시에 찾는다
    const [a, b] = await Promise.all([
      service.getPrices('VWO'),
      service.getPrices('VWO'),
    ]);

    expect(a).toEqual(rawPrices);
    expect(b).toEqual(rawPrices);
    expect(client.getHistoricalPrices).toHaveBeenCalledTimes(1);
    expect(repository.rows.map(({ ticker }) => ticker)).toEqual(['VWO']);
  });

  it('끝난 조회는 다시 쓰지 않고, 그다음 요청은 캐시에서 읽는다', async () => {
    const { service, client } = createService(async () => rawPrices);

    await service.getPrices('SPY');
    await service.getPrices('SPY');

    expect(client.getHistoricalPrices).toHaveBeenCalledTimes(1);
  });

  it('조회와 다시 받기가 겹쳐도 캐시는 한 줄이다', async () => {
    const { service, repository } = createService(async () => rawPrices);

    await Promise.all([
      service.getPrices('SPY'),
      service.refresh('SPY'),
      service.getPrices('SPY'),
    ]);

    expect(repository.rows).toHaveLength(1);
  });

  it('일일 한도 초과(429)는 다시 시도하지 않고 바로 실패하며, 캐시에 아무것도 쓰지 않는다', async () => {
    const { service, repository, client } = createService(async () => {
      throw new EquiblesError('GSG', 429, 'Request failed');
    });

    const failure = service.getPrices('GSG');

    await expect(failure).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(client.getHistoricalPrices).toHaveBeenCalledTimes(1);
    expect(repository.rows).toEqual([]);
  });

  it('실패한 조회는 남지 않아서, 다음 요청은 다시 Equibles를 부른다', async () => {
    let fail = true;
    const { service, client } = createService(async () => {
      if (fail) throw new EquiblesError('GSG', 429, 'Request failed');
      return rawPrices;
    });

    await expect(service.getPrices('GSG')).rejects.toThrow();
    fail = false;

    expect(await service.getPrices('GSG')).toEqual(rawPrices);
    expect(client.getHistoricalPrices).toHaveBeenCalledTimes(2);
  });
});

// 평일 가격, 최신 날짜가 먼저
const weekdays = (start: Date, end: Date) =>
  eachDayOfInterval({ start, end })
    .filter((date) => !isWeekend(date))
    .map((date) => ({ ...rawPrices[0], date: format(date, 'yyyy-MM-dd') }))
    .reverse();

describe('PriceService.getPrices 캐시 기간', () => {
  const now = new Date(2026, 11, 3, 9);
  // 88개월 전은 2019-08-03(토)
  const long = weekdays(new Date(2019, 7, 5), new Date(2026, 11, 2));
  const short = weekdays(new Date(2025, 9, 1), new Date(2026, 11, 2));

  it('88개월 창의 첫 거래일부터 있으면 덮는다고 보고, 14개월만 있으면 아니다', () => {
    expect(coversWindow(long, now)).toBe(true);
    expect(coversWindow(short, now)).toBe(false);
    expect(coversWindow([], now)).toBe(false);
  });

  it('오늘 캐시가 14개월뿐이면 한 번 다시 받아 같은 줄을 바꾸고, 그다음은 캐시를 쓴다', async () => {
    setSystemTime(now);
    try {
      const { service, repository, client } = createService(async () => long);
      repository.rows.push({ ticker: 'SPY', date: today(), raw: short });

      expect(await service.getPrices('SPY')).toEqual(long);
      expect(await service.getPrices('SPY')).toEqual(long);

      expect(client.getHistoricalPrices).toHaveBeenCalledTimes(1);
      expect(repository.replace).toHaveBeenCalledTimes(1);
      expect(repository.rows).toHaveLength(1);
    } finally {
      setSystemTime();
    }
  });

  it('다시 받아도 짧은 종목(상장이 늦은 종목)은 같은 날 또 받지 않는다', async () => {
    setSystemTime(now);
    try {
      const { service, client } = createService(async () => short);

      await service.getPrices('NEW');
      await service.getPrices('NEW');

      expect(client.getHistoricalPrices).toHaveBeenCalledTimes(1);
    } finally {
      setSystemTime();
    }
  });

  it('오늘 캐시가 88개월을 덮으면 Equibles를 부르지 않는다', async () => {
    setSystemTime(now);
    try {
      const { service, repository, client } = createService(async () => long);
      repository.rows.push({ ticker: 'SPY', date: today(), raw: long });

      expect(await service.getPrices('SPY')).toEqual(long);
      expect(client.getHistoricalPrices).not.toHaveBeenCalled();
    } finally {
      setSystemTime();
    }
  });
});
