import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  setDefaultTimeout,
  setSystemTime,
} from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { addDay, isTradingDay } from '#plan/calendar';
import { planTickers } from '#plan/catalog';
import { PlanService } from '#plan/plan.service';
import type { EquiblesClient } from '#price/equibles.client';
import type { PriceService } from '#price/price.service';

// 전략 전체를 여러 번 계산해서 바쁜 컴퓨터에서는 5초를 넘는다
setDefaultTimeout(30_000);

const pricesUntil = (last: string) => {
  const rows: {
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    adjustedClose: number;
    volume: number;
  }[] = [];
  for (let day = '2019-08-30', i = 0; day <= last; day = addDay(day, 1)) {
    if (!isTradingDay(day)) continue;
    const close = 100 * 1.0002 ** i++;
    rows.unshift({
      date: day,
      open: close,
      high: close,
      low: close,
      close,
      adjustedClose: close,
      volume: 1,
    });
  }
  return rows;
};
const unemployment = Array.from({ length: 100 }, (_, i) => ({
  date: new Date(Date.UTC(2018, 6 + i, 1)).toISOString().slice(0, 10),
  value: 4,
}));

const createService = () => {
  const market = { last: '2026-12-28', broken: false, late: '' };
  const answer = async (ticker: string) => {
    if (market.broken) throw new Error('429');
    return pricesUntil(ticker === market.late ? '2026-12-28' : market.last);
  };
  const prices = { getPrices: mock(answer), refresh: mock(answer) };
  const service = new PlanService(
    prices as unknown as PriceService,
    {
      getUnemployment: mock(async () => unemployment),
    } as unknown as EquiblesClient,
  );
  return { service, prices, market };
};

describe('PlanService', () => {
  // 뉴욕 12월 28일 밤: 28일 종가가 최신이다
  beforeEach(() => setSystemTime(new Date('2026-12-29T03:00:00Z')));
  afterEach(() => setSystemTime());

  it('여러 요청이 한꺼번에 와도 종목마다 한 번만 읽는다', async () => {
    const { service, prices } = createService();

    const [plans] = await Promise.all([
      service.getPlans(),
      service.getPlans('week', '3'),
      service.getGauges(),
      service.getQuotes(),
    ]);

    expect(prices.getPrices).toHaveBeenCalledTimes(planTickers.length);
    expect(plans.asOf).toBe('2026-12-28');
    expect(plans.dates[0]).toBe('2020-12-31');
    expect(plans.strategies).toHaveLength(15);
    expect(plans.strategies[0].months).toHaveLength(24);
  });

  it('새 종가가 나오면 그때 새로 받고, 받는 동안에는 앞의 값으로 답한다', async () => {
    const { service, prices, market } = createService();
    await service.getPlans();

    setSystemTime(new Date('2026-12-30T00:00:00Z'));
    await service.renew();
    // 아직 안 올라왔으면 한 종목만 확인하고 그만둔다
    expect(prices.refresh).toHaveBeenCalledTimes(1);

    market.last = '2026-12-29';
    await service.renew();
    expect(prices.refresh).toHaveBeenCalledTimes(1);

    setSystemTime(new Date('2026-12-30T00:30:00Z'));
    await service.renew();
    expect(prices.refresh).toHaveBeenCalledTimes(1 + planTickers.length);
    expect((await service.getPlans()).asOf).toBe('2026-12-29');
  });

  it('종가가 늦는 종목이 있으면 앞의 날짜에 머물고, 다음에는 그 종목만 다시 받는다', async () => {
    const { service, prices, market } = createService();
    await service.getPlans();

    market.last = '2026-12-29';
    market.late = 'GLD';
    setSystemTime(new Date('2026-12-30T00:00:00Z'));
    await service.renew();
    expect((await service.getPlans()).asOf).toBe('2026-12-28');

    market.late = '';
    prices.refresh.mockClear();
    setSystemTime(new Date('2026-12-30T00:30:00Z'));
    await service.renew();
    expect(prices.refresh.mock.calls).toEqual([['GLD']]);
    expect((await service.getPlans()).asOf).toBe('2026-12-29');
  });

  it('새로 받다가 실패하면 앞의 값을 계속 쓴다', async () => {
    const { service, market } = createService();
    await service.getPlans();

    market.broken = true;
    setSystemTime(new Date('2026-12-30T00:00:00Z'));
    await service.renew();

    expect((await service.getPlans()).asOf).toBe('2026-12-28');
  });

  it('처음 읽기에 실패하면 1분 동안은 다시 부르지 않고, 그 뒤에 다시 읽는다', async () => {
    const { service, prices, market } = createService();
    market.broken = true;
    await expect(service.getPlans()).rejects.toThrow();
    const spent = prices.getPrices.mock.calls.length;

    market.broken = false;
    await expect(service.getPlans()).rejects.toThrow();
    expect(prices.getPrices).toHaveBeenCalledTimes(spent);

    setSystemTime(new Date('2026-12-29T03:01:01Z'));
    expect((await service.getPlans()).asOf).toBe('2026-12-28');
  });

  it.each([
    ['year', 'best'],
    ['month', '32'],
    ['month', '0'],
    ['month', '01'],
    ['week', '6'],
    ['day', '1'],
    ['toString', 'best'],
    [['month'], 'best'],
  ])('모르는 리밸런싱 날짜는 400: %p %p', async (every, on) => {
    const { service } = createService();

    await expect(service.getPlans(every, on)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
