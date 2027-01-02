import { describe, expect, it } from 'bun:test';
import { addDay, isTradingDay } from '#plan/calendar';
import { planTickers } from '#plan/catalog';
import type { OwnName, SignalName } from '#plan/plan.types';
import { Readings } from '#plan/readings';
import { rules } from '#plan/signals';

const last = '2026-12-15';
const days: string[] = [];
for (let day = '2025-06-02'; day <= last; day = addDay(day, 1))
  if (isTradingDay(day)) days.push(day);

// 종목마다 하루 변화율(%)을 정해 만든 가격. 적지 않은 종목은 rest만큼 움직인다
const readings = (
  daily: Record<string, number>,
  { rest = 0.01, jobs = [4, 4] }: { rest?: number; jobs?: number[] } = {},
) =>
  new Readings(
    new Map(
      planTickers.map((name) => [
        name,
        days.map((date, i) => {
          const close = 100 * (1 + (daily[name] ?? rest) / 100) ** i;
          return {
            date,
            open: close,
            high: close,
            low: close,
            close,
            adjustedClose: close,
            volume: 1,
          };
        }),
      ]),
    ),
    // 앞 11개월은 jobs[0], 마지막 달은 jobs[1]
    Array.from({ length: 12 }, (_, i) => ({
      date: `${i === 11 ? 2026 : i === 0 ? 2025 : 2026}-${String(i === 0 ? 12 : i).padStart(2, '0')}-01`,
      value: i === 11 ? jobs[1] : jobs[0],
    })),
  );

const buys = (name: SignalName | OwnName, read: Readings) => {
  const { mode, holdings } = rules[name](read, last);
  return [
    mode,
    Object.fromEntries(
      holdings.map((x) => [x.name, [x.ratio, x.defenseRatio]]),
    ),
  ];
};

describe('DAA', () => {
  it('공격과 방어에 함께 뽑힌 LQD는 한 줄로 합친다', () => {
    const read = readings({ BND: -0.05, LQD: 0.2, SPY: 0.3, QQQ: 0.3 });

    expect(buys('DAA', read)[1]).toMatchObject({
      LQD: [expect.closeTo(66.67, 1), 50],
    });
    expect(rules.DAA(read, last).holdings).toHaveLength(3);
  });
});

describe('GEM', () => {
  it('미국이 단기 국채를 이기면 미국과 해외 중 더 오른 쪽', () => {
    expect(buys('GEM', readings({ SPY: 0.05, VEU: 0.04 }))).toEqual([
      'offense',
      { SPY: [100, 0] },
    ]);
    expect(buys('GEM', readings({ SPY: 0.05, VEU: 0.06 }))).toEqual([
      'offense',
      { VEU: [100, 0] },
    ]);
  });

  it('미국이 단기 국채에 지면 해외가 올라도 채권', () => {
    expect(buys('GEM', readings({ SPY: 0, VEU: 0.09 }))).toEqual([
      'defense',
      { AGG: [100, 100] },
    ]);
  });
});

describe('ADM', () => {
  it('점수가 높은 쪽을 사고, 둘 다 0 이하면 지난달 더 오른 방어 자산', () => {
    expect(buys('ADM', readings({ SPY: 0.02, SCZ: 0.03 }))).toEqual([
      'offense',
      { SCZ: [100, 0] },
    ]);
    expect(
      buys('ADM', readings({ SPY: -0.02, SCZ: 0, TLT: 0.01, TIP: 0.02 })),
    ).toEqual(['defense', { TIP: [100, 100] }]);
  });
});

describe('PAA', () => {
  const down = (names: string[]) =>
    readings(Object.fromEntries(names.map((name) => [name, -0.05])));

  it('평균 이하 종목 하나마다 6분의 1이 IEF로 간다', () => {
    const [mode, held] = buys('PAA', down(['SPY', 'QQQ', 'IWM']));

    expect(mode).toBe('mixed');
    expect(held).toMatchObject({ IEF: [50, 50] });
    expect(Object.keys(held)).toHaveLength(7);
  });

  it('6개가 평균 이하면 모두 IEF', () => {
    expect(
      buys('PAA', down(['SPY', 'QQQ', 'IWM', 'VGK', 'EWJ', 'VWO'])),
    ).toEqual(['defense', { IEF: [100, 100] }]);
  });
});

describe('BAA', () => {
  it('카나리아 넷이 모두 0보다 크면 공격 자산 1위 또는 상위 6개', () => {
    const read = readings({ QQQ: 0.05 });

    expect(buys('BAA-G4', read)).toEqual(['offense', { QQQ: [100, 0] }]);
    expect(Object.keys(buys('BAA-G12', read)[1])).toHaveLength(6);
  });

  it('하나라도 0 이하면 방어 3개, 단기 국채보다 못한 자리는 단기 국채', () => {
    expect(
      buys(
        'BAA-G4',
        readings({ VEA: -0.01, TIP: 0.05, BIL: 0.02 }, { rest: 0.001 }),
      ),
    ).toEqual([
      'defense',
      { TIP: [33.3333, 33.3333], BIL: [66.6667, 66.6667] },
    ]);
  });
});

describe('LAA', () => {
  const quarter = { IWD: [25, 0], GLD: [25, 0], IEF: [25, 0] };

  it.each([
    ['실업률과 시장이 모두 나쁠 때만 SHY', -0.05, [4, 5], 'SHY'],
    ['시장만 나쁘면 QQQ', -0.05, [5, 4], 'QQQ'],
    ['실업률만 나쁘면 QQQ', 0.05, [4, 5], 'QQQ'],
  ])('%s', (_, SPY, jobs, moved) => {
    const out = moved === 'SHY';

    expect(buys('LAA', readings({ SPY }, { jobs }))).toEqual([
      out ? 'mixed' : 'offense',
      { ...quarter, [moved]: [25, out ? 25 : 0] },
    ]);
  });
});

describe('200일선', () => {
  it('평균 위면 SPY, 아래면 BIL', () => {
    expect(buys('MA200', readings({ SPY: 0.01 }))[1]).toEqual({
      SPY: [100, 0],
    });
    expect(buys('MA200', readings({ SPY: -0.01 }))[1]).toEqual({
      BIL: [100, 100],
    });
  });
});

describe('AI-GLIDE', () => {
  it('모두 단기 국채를 이기고 손실이 없으면 정한 비중을 다 산다', () => {
    const read = readings({ SPY: 0.1, QQQ: 0.1, GLD: 0.1 });

    expect(buys('AI-GLIDE', read)).toEqual([
      'offense',
      { SPY: [50, 0], QQQ: [25, 0], GLD: [25, 0] },
    ]);
    expect(rules['AI-GLIDE'](read, last).scores).toEqual([0, 12, 12, 12, null]);
  });

  it('단기 국채에 진 ETF는 절반만 남기고 나머지는 BIL로 옮긴다', () => {
    const read = readings({ SPY: 0.1, QQQ: 0.1, GLD: 0 });

    expect(buys('AI-GLIDE', read)).toEqual([
      'mixed',
      { SPY: [50, 0], QQQ: [25, 0], GLD: [13, 0], BIL: [12, 12] },
    ]);
  });

  it('하락 변동성이 12%를 넘으면 넘은 만큼 모두 줄인다', () => {
    const read = readings({ SPY: -2, QQQ: -2, GLD: -2 });
    const { scores, holdings } = rules['AI-GLIDE'](read, last);

    // 날마다 2%씩 내리면 2% × √252
    expect(scores[0]).toBeCloseTo(2 * Math.sqrt(252), 6);
    expect(holdings.map(({ name, ratio }) => [name, ratio])).toEqual([
      ['SPY', 9],
      ['QQQ', 5],
      ['GLD', 5],
      ['BIL', 81],
    ]);
  });
});

describe('실업률', () => {
  it('다음 달 10일부터 안다', () => {
    const read = readings({}, { jobs: [4, 5] });

    expect(() => read.overJobs('2026-12-09')).toThrow();
    expect(read.overJobs('2026-12-10')).toBeCloseTo(1 - 1 / 12, 6);
  });

  it('정부 셧다운으로 늦게 나온 달은 실제 발표일부터 안다', () => {
    const jobs = Array.from({ length: 14 }, (_, i) => ({
      date: new Date(Date.UTC(2024, 7 + i, 1)).toISOString().slice(0, 10),
      value: 4,
    }));
    const read = new Readings(new Map(), jobs);
    const latest = (date: string) => read.unemployment(date).at(-1)?.[0];

    expect(latest('2025-11-19')).toBe('2025-08-01');
    expect(latest('2025-11-20')).toBe('2025-09-01');
  });
});
