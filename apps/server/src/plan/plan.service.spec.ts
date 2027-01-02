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
import { koreaCodes } from '#plan/korea';
import { PlanService } from '#plan/plan.service';
import type { EquiblesClient } from '#price/equibles.client';
import type { KoreaClient } from '#price/korea.client';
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
  const market = {
    last: '2026-12-28',
    broken: false,
    late: '',
    korea: 'on' as 'on' | 'off' | 'broken',
  };
  const answer = async (ticker: string) => {
    if (market.broken) throw new Error('429');
    return pricesUntil(ticker === market.late ? '2026-12-28' : market.last);
  };
  const prices = { getPrices: mock(answer), refresh: mock(answer) };
  const korea = {
    get isOn() {
      return market.korea !== 'off';
    },
    getCloses: mock(async () => {
      if (market.korea === 'broken') throw new Error('500');
      return pricesUntil('2026-12-28')
        .reverse()
        .map(({ date, close }) => ({ date, value: close * 2 }));
    }),
  };
  const service = new PlanService(
    prices as unknown as PriceService,
    {
      getUnemployment: mock(async () => unemployment),
    } as unknown as EquiblesClient,
    korea as unknown as KoreaClient,
  );
  return { service, prices, korea, market };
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
    expect(plans.strategies).toHaveLength(17);
    expect(plans.strategies[0].months).toHaveLength(24);
  });

  it('날마다의 방어 비중은 그날 종가 뒤에 들고 있는 것의 평균이다', async () => {
    const { service } = createService();
    const share = (held: { defenseRatio: number }[]) =>
      held.reduce((sum, { defenseRatio }) => sum + defenseRatio, 0);

    for (const every of ['month', 'week', 'day']) {
      const { dates, stepAside, strategies } = await service.getPlans(every);
      const signals = strategies.filter(({ kind }) => kind === 'signal');
      const mean = (shares: number[]) =>
        shares.reduce((a, b) => a + b, 0) / signals.length;

      expect(stepAside).toHaveLength(dates.length);
      expect(stepAside.at(-1)).toBeCloseTo(
        mean(signals.map(({ now }) => share(now.holdings))),
        1,
      );
      // 월말 전날에는 월말에 바꾸기 전 것을 들고 있다
      const { to } = signals[0].months[10];
      expect(stepAside[to - 1]).toBeCloseTo(
        mean(signals.map(({ months }) => share(months[10].holdings))),
        1,
      );
    }
  });

  it('직접 만든 전략은 평균에서 빼고, 리밸런싱 날짜는 다른 전략처럼 따른다', async () => {
    const { service } = createService();
    const ownOn = async (every: string, on?: string) => {
      const { strategies } = await service.getPlans(every, on);
      return strategies.at(-1);
    };

    const monthly = await ownOn('month', '15');
    expect(monthly).toMatchObject({
      name: 'AI-GLIDE',
      kind: 'own',
      plan: 'm15',
      next: '2027-01-15',
    });
    expect(Object.keys(monthly?.finals ?? {})).toHaveLength(31);
    expect(monthly?.peers?.map(({ name }) => name)).toEqual(['STILL']);
    expect(await ownOn('week', '3')).toMatchObject({ plan: 'w3' });
    expect(await ownOn('day')).toMatchObject({ plan: 'd' });
  });

  it('S&P 500만 드는 전략은 사고팔지 않는다', async () => {
    const { service } = createService();
    const { strategies } = await service.getPlans();

    expect(strategies.find(({ name }) => name === 'SP500')).toMatchObject({
      kind: 'fixed',
      plan: 'never',
      movesPerYear: 0,
      now: { holdings: [{ name: 'SPY', ratio: 100 }] },
    });
  });

  it('한 달 전에 들고 있던 것은 그날까지의 마지막 신호다', async () => {
    const { service } = createService();
    for (const every of ['month', 'day']) {
      const { strategies } = await service.getPlans(every);
      for (const { now, before, monthAgo, months } of strategies) {
        expect((before?.date ?? '9') < now.date).toBe(true);
        // 11월 28일은 11월 말에 바꾸기 전이다
        if (now.date.slice(0, 7) === '2026-12' && now.mode !== 'hold')
          expect(monthAgo).toEqual(months.at(-2)?.holdings ?? []);
      }
    }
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

  it('국내 ETF 전략은 키가 있을 때만 나온다', async () => {
    const { service, korea, market } = createService();
    market.korea = 'off';
    expect(await service.getKoreaPlans()).toBeNull();

    market.korea = 'on';
    const [plans] = await Promise.all([
      service.getKoreaPlans(),
      service.getKoreaPlans('week', '3'),
    ]);
    expect(korea.getCloses).toHaveBeenCalledTimes(koreaCodes.length);
    expect(plans?.pricesTo).toBe('2026-12-28');
    expect(plans?.strategies.map(({ name }) => name)[0]).toBe('K-HAA');
    for (const { now, line } of plans?.strategies ?? []) {
      expect(now.holdings.every(({ name }) => koreaCodes.includes(name))).toBe(
        true,
      );
      expect(line).toHaveLength(plans?.dates.length ?? 0);
    }
  });

  it('국내 시세를 새로 못 받으면 전에 받은 값으로 답한다', async () => {
    const { service, korea, market } = createService();
    market.korea = 'broken';
    await expect(service.getKoreaPlans()).rejects.toThrow();
    market.korea = 'on';
    await expect(service.getKoreaPlans()).rejects.toThrow();

    setSystemTime(new Date('2026-12-29T03:02:00Z'));
    const before = await service.getKoreaPlans();
    market.korea = 'broken';
    setSystemTime(new Date('2026-12-29T07:00:00Z'));
    expect(await service.getKoreaPlans()).toEqual(before);
    expect(korea.getCloses.mock.calls.length).toBeGreaterThan(
      koreaCodes.length * 2,
    );
  });
});
