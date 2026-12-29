import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';
import axios, { AxiosError, AxiosHeaders } from 'axios';
import type { ConfigService } from '#config/config.service';
import {
  EquiblesClient,
  EquiblesError,
  isTransientEquiblesError,
  toEquiblesError,
} from '#price/equibles.client';

const SECRET = 'eq_secret_for_test';

// axios가 응답 실패로 만드는 오류. 요청 설정에 인증 헤더가 들어 있다
const axiosFailure = (status?: number) => {
  const config = {
    headers: new AxiosHeaders({ Authorization: `Bearer ${SECRET}` }),
  };
  const response = status
    ? {
        status,
        statusText: '',
        headers: {},
        config,
        data: {},
      }
    : undefined;
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    config,
    { _header: `Authorization: Bearer ${SECRET}` },
    response,
  );
};

describe('toEquiblesError', () => {
  it('axios 오류를 상태 코드만 남긴 오류로 바꿔서, 로그에 API 키가 찍히지 않는다', () => {
    const error = toEquiblesError('GSG', axiosFailure(429));

    expect(error).toBeInstanceOf(EquiblesError);
    expect(error).toMatchObject({ ticker: 'GSG', status: 429 });
    expect((error as Error).message).toBe(
      'Equibles GSG: Request failed with status code 429',
    );
    expect(Bun.inspect(error)).not.toContain(SECRET);
  });

  it('axios 오류가 아니면 그대로 둔다', () => {
    const error = new Error('NO_HISTORICAL_DATA_FROM_EQUIBLES');

    expect(toEquiblesError('GSG', error)).toBe(error);
  });
});

describe('isTransientEquiblesError', () => {
  it.each([
    ['응답 없음 (네트워크, 시간 초과)', undefined, true],
    ['서버 오류 503', 503, true],
    ['일일 한도 초과 429', 429, false],
    ['인증 실패 401', 401, false],
  ])('%s → 다시 시도 %p', (_, status, expected) => {
    expect(
      isTransientEquiblesError(new EquiblesError('GSG', status, 'x')),
    ).toBe(expected);
  });

  it('Equibles 오류가 아니면 다시 시도하지 않는다', () => {
    expect(isTransientEquiblesError(new Error('NO_HISTORICAL_DATA'))).toBe(
      false,
    );
  });
});

describe('EquiblesClient.getHistoricalPrices', () => {
  afterEach(() => mock.restore());

  const row = (date: string) => ({ date, adjustedClose: 1 });

  // axios 인스턴스 대신 쓰는 가짜. 페이지마다 응답을 차례로 준다
  const fakeAxios = (pages: { data: unknown[]; hasMore: boolean }[]) => {
    const get = mock(async (_url: string, _config: unknown) => {
      const { data, hasMore } = pages[get.mock.calls.length - 1];
      return { data: { data, meta: { hasMore } } };
    });
    spyOn(axios, 'create').mockReturnValue({
      get,
      interceptors: { request: { use: () => 0 } },
    } as never);
    return get;
  };

  const client = new EquiblesClient({
    get: () => 'unused',
  } as unknown as ConfigService);

  it('hasMore가 참이면 offset을 500씩 늘려 다음 페이지를 이어 받는다', async () => {
    const get = fakeAxios([
      { data: [row('2026-12-02')], hasMore: true },
      { data: [row('2024-12-02')], hasMore: false },
    ]);

    const prices = await client.getHistoricalPrices('SPY');

    expect(prices.map(({ date }) => date)).toEqual([
      '2026-12-02',
      '2024-12-02',
    ]);
    expect(get.mock.calls.map(([, config]) => config)).toEqual([
      { params: expect.objectContaining({ limit: 500, offset: 0 }) },
      { params: expect.objectContaining({ limit: 500, offset: 500 }) },
    ]);
  });

  it('startDate는 76개월 전이다', async () => {
    const get = fakeAxios([{ data: [], hasMore: false }]);

    await client.getHistoricalPrices('SPY');

    const [[, config]] = get.mock.calls as [
      string,
      { params: { startDate: string } },
    ][];
    expect(config.params.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const months =
      (new Date().getFullYear() - Number(config.params.startDate.slice(0, 4))) *
        12 +
      (new Date().getMonth() + 1 - Number(config.params.startDate.slice(5, 7)));
    expect(months).toBe(76);
  });

  it('hasMore가 계속 참이어도 다섯 페이지에서 멈춘다', async () => {
    const get = fakeAxios(
      Array.from({ length: 7 }, () => ({ data: [row('x')], hasMore: true })),
    );

    await client.getHistoricalPrices('SPY');

    expect(get).toHaveBeenCalledTimes(5);
  });
});
