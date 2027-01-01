import { describe, expect, it } from 'bun:test';
import { groupsOf, weightsOf } from '#plan/catalog';
import { alignTo, joinAt, koreaNames, koreaOf, toKorea } from '#plan/korea';
import { createSimulator } from '#plan/simulate';
import { toCloses } from '#price/korea.client';

describe('국내 ETF로 바꾸기', () => {
  it('K- 전략이 살 수 있는 ETF마다 짝이 있다', () => {
    for (const [, name] of koreaNames) {
      const tickers =
        name in weightsOf
          ? weightsOf[name as keyof typeof weightsOf].map(([ticker]) => ticker)
          : Object.entries(groupsOf[name as keyof typeof groupsOf])
              .filter(([group]) => group !== 'canary')
              .flatMap(([, group]) => group);
      expect(tickers.length).toBeGreaterThan(0);
      expect(tickers.filter((ticker) => !koreaOf[ticker])).toEqual([]);
    }
  });

  it('같은 ETF가 되는 몫은 합치고 비중은 그대로다', () => {
    const own = toKorea([
      { name: 'SPY', ratio: 25, defenseRatio: 0 },
      { name: 'DBC', ratio: 25, defenseRatio: 0 },
      { name: 'BIL', ratio: 50, defenseRatio: 50 },
    ]);
    expect(own.map(({ from }) => from?.map(({ name }) => name))).toEqual([
      ['SPY'],
      ['DBC', 'BIL'],
    ]);
    expect(own.map(({ from, ...rest }) => rest)).toEqual([
      { name: '360750', ratio: 25, defenseRatio: 0 },
      { name: '0048J0', ratio: 75, defenseRatio: 50 },
    ]);
  });

  it('상장 전에는 앞 상품의 등락을, 상장일부터는 새 상품의 등락을 쓴다', () => {
    const of = (values: [string, number][]) =>
      values.map(([date, value]) => ({ date, value }));
    const joined = joinAt(
      of([
        ['2025-07-18', 50],
        ['2025-07-21', 100],
        ['2025-07-22', 110],
        ['2025-07-23', 999],
      ]),
      of([
        ['2025-07-22', 10],
        ['2025-07-23', 11],
      ]),
    );
    expect(joined).toEqual(
      of([
        ['2025-07-18', 50],
        ['2025-07-21', 100],
        ['2025-07-22', 110],
        ['2025-07-23', 121],
      ]),
    );
  });

  it('그날까지 나온 종가로 평가하고 다음 한국 종가로 산다', () => {
    const of = (values: [string, number][]) =>
      values.map(([date, value]) => ({ date, value }));
    const prices = new Map([
      [
        'a',
        of([
          ['2025-12-29', 1],
          ['2025-12-30', 2],
          ['2026-01-02', 3],
          ['2026-01-05', 4],
        ]),
      ],
      // 하루 늦게 나온 ETF가 있으면 모두 그 전날까지만 쓴다
      [
        'b',
        of([
          ['2025-12-29', 10],
          ['2025-12-30', 20],
          ['2026-01-02', 30],
        ]),
      ],
    ]);
    const days = ['2025-12-30', '2025-12-31', '2026-01-02', '2026-01-05'];
    const { pricesTo, closes, fills } = alignTo(days, prices);

    expect(pricesTo).toBe('2026-01-02');
    // 1월 2일의 등락은 2025년이 아니라 2026년에 들어간다
    expect(closes.a).toEqual([2, 2, 3, 3]);
    expect(fills?.by).toEqual([2, 2, undefined, undefined]);
    expect(fills?.prices.b.slice(0, 2)).toEqual([30, 30]);
    expect(() => alignTo(['2025-12-26'], prices)).toThrow();
  });

  it('종가가 빠진 ETF가 있는 날에는 아무것도 사지 않고, 모두 있는 날의 값으로 산다', () => {
    const of = (values: [string, number][]) =>
      values.map(([date, value]) => ({ date, value }));
    const prices = new Map([
      [
        'a',
        of([
          ['2026-01-05', 1],
          ['2026-01-06', 2],
          ['2026-01-07', 3],
        ]),
      ],
      [
        'b',
        of([
          ['2026-01-05', 10],
          ['2026-01-07', 30],
        ]),
      ],
    ]);
    const { fills } = alignTo(
      ['2026-01-05', '2026-01-06', '2026-01-07'],
      prices,
    );

    expect(fills?.by).toEqual([2, 2, undefined]);
    expect(fills?.prices.a.slice(0, 2)).toEqual([3, 3]);
    expect(fills?.prices.b.slice(0, 2)).toEqual([30, 30]);
  });

  it('신호 다음 종가에 갈아타고, 아직 종가가 없는 신호는 수익에 넣지 않는다', () => {
    const { run } = createSimulator(
      {
        days: ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08'],
        start: 0,
        closes: { a: [1, 2, 2, 2], b: [1, 1, 4, 8] },
        fills: {
          by: [1, 2, 3, undefined],
          prices: { a: [2, 2, 2, Number.NaN], b: [1, 4, 8, Number.NaN] },
        },
      },
      (_, day) => [
        { name: day === 0 ? 'b' : 'a', ratio: 100, defenseRatio: 0 },
      ],
    );
    const { line, last } = run('x', 'd');
    // 처음부터 b: 1 → 1 → 4, 둘째 날 신호로 4에 팔고 a로
    expect(line).toEqual([100, 100, 400, 400]);
    expect(last).toBe(3);
  });
});

it('분배락은 수익으로 되돌려 넣는다', () => {
  // 둘째 날: 전날 10,000원에서 100원 분배, 기준가 9,900원에서 9,900원으로
  const closes = toCloses([
    { basDt: '20260105', clpr: '9900', vs: '0' },
    { basDt: '20260102', clpr: '10000', vs: '50' },
    { basDt: '20260106', clpr: '9999', vs: '99' },
  ]);
  expect(closes.map(({ date }) => date)).toEqual([
    '2026-01-02',
    '2026-01-05',
    '2026-01-06',
  ]);
  expect(closes.map(({ value }) => Math.round(value))).toEqual([
    10000, 10000, 10100,
  ]);
});

it('값이 빠진 날이 있으면 받지 않는다', () => {
  expect(() =>
    toCloses([
      { basDt: '20260102', clpr: '10000', vs: '' },
      { basDt: '20260105', clpr: '0', vs: '0' },
    ]),
  ).toThrow();
});

it('전일 대비가 비어 있으면 보합으로 읽지 않고 거부한다', () => {
  expect(() =>
    toCloses([
      { basDt: '20260105', clpr: '10000', vs: '0' },
      { basDt: '20260106', clpr: '10500', vs: ' ' },
    ]),
  ).toThrow('2026-01-06');
});
