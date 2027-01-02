import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  mock,
  setSystemTime,
} from 'bun:test';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { PrismaService } from '#database/prisma.service';
import { PriceRepository } from '#price/price.repository';
import { EquiblesClient } from '#price/equibles.client';
import { rawPrices } from '#test/fixtures/prices';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';

type CachedPrice = { ticker: string; date: string; raw: unknown };

// DB 대신 쓰는 메모리 테이블
const createFakeRepository = () => {
  const rows: CachedPrice[] = [];
  return {
    find: async (ticker: string, date: string) =>
      rows.find((row) => row.ticker === ticker && row.date === date) ?? null,
    create: async (row: CachedPrice) => {
      rows.push(row);
      return row;
    },
  };
};

describe('/api/v1/assets (HTTP)', () => {
  const equibles = {
    getHistoricalPrices: mock(async (_ticker: string) => rawPrices),
  };
  let app: NestFastifyApplication;

  const get = (url: string) => app.inject({ method: 'GET', url });

  beforeAll(async () => {
    // 가격 데이터(2026-11-09까지)의 다음 날 낮. 예약 작업은 다음 날 아침이라 돌지 않는다
    setSystemTime(new Date(2026, 10, 10, 12));

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PriceRepository)
      .useValue(createFakeRepository())
      .overrideProvider(EquiblesClient)
      .useValue(equibles)
      .compile();

    app = setupApp(
      moduleRef.createNestApplication<NestFastifyApplication>(
        new FastifyAdapter(),
      ),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
    setSystemTime();
  });

  it('GET: 전략의 그룹별 종목 점수를 돌려준다 (전략 이름은 대소문자 무관)', async () => {
    const res = await get('/api/v1/assets?strategy=vaa');
    const body = res.json();

    expect(res.statusCode).toBe(200);
    expect(body.map(({ group }: { group: string }) => group)).toEqual([
      'offense',
      'defense',
    ]);
    expect(body[0].tickers.map(({ name }: { name: string }) => name)).toEqual([
      'SPY',
      'VEA',
      'VWO',
      'AGG',
    ]);
    expect(Object.keys(body[0].tickers[0].outline[0])).toEqual([
      'from',
      'to',
      'rateOfReturn',
      'adjustedReturn',
    ]);
  });

  it('GET reports: 리포트 글을 그대로 돌려준다', async () => {
    const res = await get('/api/v1/assets/reports?strategy=DAA');

    expect(res.statusCode).toBe(200);
    expect(res.body).toStartWith('[DAA Strategy]\n');
    expect(res.body).toContain('기준일: 2026-10-30 (월말 종가)');
  });

  it('GET reports: HAA 리포트는 카나리아 TIP과 종목별 비중을 적는다', async () => {
    const res = await get('/api/v1/assets/reports?strategy=haa');

    expect(res.statusCode).toBe(200);
    expect(res.body).toStartWith('[HAA Strategy]\n');
    expect(res.body).toContain('카나리아 자산 TIP의 모멘텀 스코어는');
    expect(res.body).toContain('종목별 매수 금액 비율:');
  });

  it('GET: HAA는 canary, offense, defense 그룹을 돌려준다', async () => {
    const res = await get('/api/v1/assets?strategy=HAA');
    const groups = res
      .json<{ group: string; tickers: { name: string }[] }[]>()
      .map(({ group, tickers }) => [group, tickers.map(({ name }) => name)]);

    expect(groups).toEqual([
      ['canary', ['TIP']],
      ['offense', ['SPY', 'IWM', 'VEA', 'VWO', 'VNQ', 'DBC', 'IEF', 'TLT']],
      ['defense', ['BIL', 'IEF']],
    ]);
  });

  it.each([
    ['VAA', ['SPY'], 'offense'],
    ['DAA', ['SPY', 'IWM', 'QQQ', 'VGK', 'EWJ', 'VWO'], 'offense'],
    ['haa', ['SPY', 'IWM', 'VEA', 'VWO'], 'offense'],
    ['GTAA', ['SPY', 'VEA', 'IEF', 'VNQ', 'DBC'], 'offense'],
  ])(
    'GET allocations: %s의 비중 합은 100%이고 리포트의 종목과 같다',
    async (strategy, names, mode) => {
      const res = await get(`/api/v1/assets/allocations?strategy=${strategy}`);
      const body = res.json<{
        strategy: string;
        baseDate: string;
        mode: string;
        canary: { name: string; description: string; momentumScore: number }[];
        holdings: { name: string; description: string; ratio: number }[];
      }>();
      const report = await get(`/api/v1/assets/reports?strategy=${strategy}`);

      expect(res.statusCode).toBe(200);
      expect(body.strategy).toBe(strategy.toUpperCase());
      expect(body.baseDate).toBe('2026-10-30');
      expect(body.mode).toBe(mode);
      expect(body.holdings.map(({ name }) => name)).toEqual(names);
      expect(
        body.holdings.reduce((sum, { ratio }) => sum + ratio, 0),
      ).toBeCloseTo(100, 1);
      // GTAA는 카나리아가 없다
      expect(body.canary.length > 0).toBe(strategy !== 'GTAA');
      for (const canary of body.canary) {
        expect(Object.keys(canary)).toEqual([
          'name',
          'description',
          'momentumScore',
          'favorable',
        ]);
      }
      expect(report.body).toContain(`기준일: ${body.baseDate} (월말 종가)`);
      for (const { name } of body.holdings) {
        expect(report.body).toContain(name);
      }
    },
  );

  it('GET: 종목마다 한국어 설명을 함께 돌려준다', async () => {
    const res = await get('/api/v1/assets?strategy=HAA');

    expect(res.json()[0].tickers[0]).toMatchObject({
      name: 'TIP',
      description: '물가연동 국채(TIPS)',
    });
  });

  it.each([
    ['전략이 없음', ''],
    ['전략이 빈 값', '?strategy='],
    ['모르는 전략', '?strategy=baa'],
    ['전략이 여러 개', '?strategy=VAA&strategy=DAA'],
  ])('GET: %s이면 400', async (_, query) => {
    const res = await get(`/api/v1/assets${query}`);

    expect(res.statusCode).toBe(400);
    expect(res.json<Record<string, unknown>>()).toEqual({
      statusCode: 400,
      message: 'BAD_REQUEST',
      error: 'Bad Request',
    });
  });

  it('GET allocations: 모르는 전략이면 400', async () => {
    const res = await get('/api/v1/assets/allocations?strategy=baa');

    expect(res.statusCode).toBe(400);
  });

  it.each(['VAA', 'DAA', 'HAA', 'GTAA'])(
    'GET history: %s의 지난 월말 배분을 오래된 순서로 주고, 마지막 달은 이번 달 배분과 같다',
    async (strategy) => {
      const res = await get(`/api/v1/assets/history?strategy=${strategy}`);
      const current = (
        await get(`/api/v1/assets/allocations?strategy=${strategy}`)
      ).json<{
        baseDate: string;
        mode: string;
        holdings: { name: string; ratio: number }[];
      }>();
      const body = res.json<{
        strategy: string;
        months: {
          baseDate: string;
          mode: string;
          holdings: { name: string; ratio: number }[];
          scores: { name: string; group: string; momentumScore: number }[];
        }[];
      }>();

      expect(res.statusCode).toBe(200);
      expect(body.strategy).toBe(strategy);
      // 가격 픽스처가 2025-09-01부터라 12개월 전 월말을 덮는 두 달만 나온다
      expect(body.months.map(({ baseDate }) => baseDate)).toEqual([
        '2026-09-30',
        '2026-10-30',
      ]);
      const latest = body.months.at(-1);
      expect(latest?.mode).toBe(current.mode);
      expect(latest?.holdings).toEqual(current.holdings);
      for (const { holdings } of body.months) {
        expect(holdings.reduce((sum, { ratio }) => sum + ratio, 0)).toBeCloseTo(
          100,
          1,
        );
      }
    },
  );

  it('GET performance: 종목마다 한 번씩 최근 수익률과 가격 지수를 준다', async () => {
    const res = await get('/api/v1/assets/performance?strategy=daa');
    const body = res.json<{
      strategy: string;
      tickers: {
        name: string;
        latest: { date: string };
        trailing: Record<string, { from: string; rateOfReturn: number }>;
        series: { date: string; index: number; drawdown: number }[];
        scoreDates: string[];
      }[];
    }>();

    expect(res.statusCode).toBe(200);
    expect(body.strategy).toBe('DAA');
    const names = body.tickers.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toHaveLength(15);
    const [bnd] = body.tickers;
    expect(bnd.latest.date).toBe('2026-11-09');
    expect(Object.keys(bnd.trailing)).toEqual(['week', 'month', 'sixMonths']);
    expect(bnd.trailing.week.from).toBe('2026-11-02');
    expect(bnd.series[0].index).toBe(100);
    expect(bnd.scoreDates[0]).toBe('2026-10-30');
  });

  it('GET portfolio: 월말 배분을 따라간 모의 포트폴리오의 최근 수익률과 가치 곡선을 준다', async () => {
    const res = await get('/api/v1/assets/portfolio?strategy=haa');
    const body = res.json<{
      strategy: string;
      asOf: string;
      start: string;
      trailing: Record<string, { from: string; rateOfReturn: number } | null>;
      series: { date: string; value: number }[];
      rebalances: { date: string; changed: boolean }[];
    }>();

    expect(res.statusCode).toBe(200);
    expect(body.strategy).toBe('HAA');
    // 픽스처의 기록은 2026-09-30, 10-30 두 달이라 거기서 시작한다
    expect(body.start).toBe('2026-09-30');
    expect(body.asOf).toBe('2026-11-09');
    expect(body.trailing.week?.from).toBe('2026-11-02');
    expect(body.trailing.month?.from).toBe('2026-10-09');
    // 1년, 3년, 5년 전에는 아직 사지 않았다
    expect(body.trailing.year).toBeNull();
    expect(body.trailing.threeYears).toBeNull();
    expect(body.trailing.fiveYears).toBeNull();
    expect(body.series[0]).toEqual({ date: '2026-09-30', value: 100 });
    expect(body.series.at(-1)?.date).toBe('2026-11-09');
    expect(body.rebalances.map(({ date }) => date)).toEqual([
      '2026-09-30',
      '2026-10-30',
    ]);
  });

  it('GET performance: GTAA의 점수 날짜는 이어진 10개 월말이다', async () => {
    const res = await get('/api/v1/assets/performance?strategy=GTAA');
    const [spy] = res.json<{ tickers: { scoreDates: string[] }[] }>().tickers;

    expect(spy.scoreDates).toHaveLength(10);
    expect(spy.scoreDates[0]).toBe('2026-10-30');
    expect(spy.scoreDates.at(-1)).toBe('2026-01-30');
  });

  it('GET benchmark: 60/40의 가치 곡선을 준다', async () => {
    const res = await get('/api/v1/assets/benchmark');
    const body = res.json<{
      name: string;
      asOf: string;
      series: { date: string; value: number }[];
    }>();

    expect(res.statusCode).toBe(200);
    expect(body.name).toBe('60/40');
    expect(body.asOf).toBe('2026-11-09');
    expect(body.series[0]).toEqual({ date: '2025-09-30', value: 100 });
    expect(body.series.at(-1)?.date).toBe('2026-11-09');
  });

  it('GET candles: 원 가격 일별 행을 월요일에 시작하는 주봉으로 묶고, 끝나지 않은 주를 표시한다', async () => {
    const res = await get('/api/v1/assets/candles?ticker=spy&interval=week');
    const body = res.json<{
      ticker: string;
      interval: string;
      price: string;
      candles: { time: string; to: string; inProgress: boolean }[];
    }>();

    expect(res.statusCode).toBe(200);
    expect(body.ticker).toBe('SPY');
    expect(body.interval).toBe('week');
    expect(body.price).toBe('raw');
    expect(
      body.candles.every(
        ({ time }) => new Date(`${time}T12:00:00`).getDay() === 1,
      ),
    ).toBe(true);
    // 2026-11-10(화) 기준, 11-09(월)부터의 주는 아직 진행 중
    expect(body.candles.at(-1)).toMatchObject({
      time: '2026-11-09',
      to: '2026-11-09',
      inProgress: true,
    });
    expect(body.candles.at(-2)?.inProgress).toBe(false);
  });

  it.each([
    'ticker=XYZ',
    'ticker=spy&interval=year',
    'interval=day',
    'ticker=spy&ticker=qqq',
  ])('GET candles: %s이면 400', async (query) => {
    const res = await get(`/api/v1/assets/candles?${query}`);

    expect(res.statusCode).toBe(400);
  });

  it.each(['history', 'performance', 'portfolio'])(
    'GET %s: 모르는 전략이면 400',
    async (path) => {
      const res = await get(`/api/v1/assets/${path}?strategy=baa`);

      expect(res.statusCode).toBe(400);
    },
  );

  it('가격은 종목마다 하루 한 번만 Equibles에서 받고, 그다음은 캐시를 쓴다', async () => {
    await get('/api/v1/assets?strategy=VAA');
    const calls = equibles.getHistoricalPrices.mock.calls.length;

    await get('/api/v1/assets?strategy=VAA');

    expect(equibles.getHistoricalPrices.mock.calls.length).toBe(calls);
  });

  it('POST: 리포트 발송 경로는 없다 (404)', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/assets' });

    expect(res.statusCode).toBe(404);
  });

  it('네 전략과 60/40을 모두 돌려도 종목마다 Equibles를 한 번만 부른다 (하루 20건)', () => {
    const tickers = equibles.getHistoricalPrices.mock.calls.map(
      ([ticker]) => ticker,
    );

    expect(new Set(tickers).size).toBe(tickers.length);
    expect(tickers.length).toBe(20);
  });
});
