import { describe, expect, it, mock } from 'bun:test';
import type { Gauge, Plans } from '#plan/plan.types';
import type { PlanService } from '#plan/plan.service';
import type { ClaudeClient } from '#take/claude.client';
import { faultsOf } from '#take/check';
import { factsOf } from '#take/facts';
import type { GeminiClient } from '#take/gemini.client';
import type { TakeRepository } from '#take/take.repository';
import { TakeService } from '#take/take.service';
import type { Line, Take } from '#take/take.types';

const holding = (defenseRatio: number) => ({
  now: { holdings: [{ name: 'BIL', ratio: 100, defenseRatio }] },
});
const plans = {
  asOf: '2026-12-29',
  dates: ['2020-12-31', '2021-12-29', '2026-12-29'],
  benchmark: [100, 110, 143],
  strategies: [
    { name: 'HAA', kind: 'signal', rankLine: [100, 100, 144], ...holding(100) },
    { name: 'LAA', kind: 'signal', rankLine: [100, 200, 240], ...holding(0) },
    { name: 'BUF', kind: 'fixed', rankLine: [100, 100, 159.2], ...holding(0) },
  ],
} as unknown as Plans;
const gauges: Gauge[] = [
  {
    id: 'spy',
    usedBy: ['MA200'],
    risky: 'below',
    isRisky: true,
    rows: [['2026-12-29', 736.27, 737.77]],
  },
];

const good: Line = {
  ko: '버핏 90/10이 +59.2%예요.',
  en: 'Buffett 90/10: +59.2%.',
};

const createService = ({
  lines = [good],
  right = true,
  isReady = true,
}: {
  lines?: unknown[];
  right?: boolean;
  isReady?: boolean;
} = {}) => {
  const rows: (Take & { date: string })[] = [];
  const market = { asOf: plans.asOf };
  const createWriter = () => {
    let turn = 0;
    return {
      isReady,
      ask: mock(async (_prompt: string, schema: object) =>
        'right' in (schema as { properties: object }).properties
          ? { right, why: 'because' }
          : lines[Math.min(turn++, lines.length - 1)],
      ),
    };
  };
  const gemini = createWriter();
  const claude = createWriter();
  const service = new TakeService(
    {
      getPlans: async () => ({ ...plans, asOf: market.asOf }),
      getGauges: async () => gauges,
    } as unknown as PlanService,
    {
      findByDate: async (date: string) => rows.filter((x) => x.date === date),
      create: async (row: Take & { date: string }) => rows.push(row),
    } as unknown as TakeRepository,
    gemini as unknown as GeminiClient,
    claude as unknown as ClaudeClient,
  );
  return { service, rows, gemini, claude, market };
};

describe('factsOf', () => {
  it('5년 순위는 5년 전 종가부터, 방어 비중은 신호형 전략만 평균낸다', () => {
    const facts = factsOf(plans, gauges);

    expect(facts.fiveYearRankingRebalancedAtMonthEnd).toEqual([
      { rank: 1, strategy: 'Buffett 90/10', totalReturn: '+59.2%' },
      { rank: 2, strategy: 'HAA', totalReturn: '+44.0%' },
      { rank: 3, strategy: 'LAA', totalReturn: '+20.0%' },
    ]);
    expect(facts.benchmark6040).toBe('+30.0%');
    expect(facts.defense.averageShareOfMoneyInDefensiveAssets).toBe('50%');
    expect(facts.marketSignals[0]).toMatchObject({
      value: '$736.27',
      threshold: '$737.77',
      state: 'risk',
    });
  });
});

describe('faultsOf', () => {
  const facts = factsOf(plans, gauges);
  it.each([
    ['화면에 없는 숫자', { ...good, ko: '+61%예요.' }],
    ['매매를 권하는 말', { ...good, en: 'Time to buy.' }],
    ['너무 긴 글', { ...good, ko: '가'.repeat(61) }],
  ])('%s: 쓰지 않는다', (_name, line) => {
    expect(faultsOf(line, facts)).toHaveLength(1);
  });
  it('화면의 숫자만 쓴 글은 통과한다', () => {
    expect(faultsOf(good, facts)).toEqual([]);
  });
});

describe('TakeService', () => {
  it('하루에 한 번만 쓰고 저장한 글을 보여 준다', async () => {
    const { service, rows, gemini } = createService();
    await service.write();
    await service.write();

    expect(rows).toHaveLength(2);
    // 한 번은 쓰고, 한 번은 Claude의 글을 확인한다
    expect(gemini.ask).toHaveBeenCalledTimes(2);
    expect(await service.getTakes()).toEqual({
      date: '2026-12-29',
      takes: [
        { author: 'Gemini', ...good },
        { author: 'Claude', ...good },
      ],
    });
  });

  it('잘못된 글은 버리고 다시 쓴다', async () => {
    const { service, rows } = createService({
      lines: [{ ko: 1 }, { ...good, en: 'It is +99%.' }, good],
    });
    await service.write();

    expect(rows.map(({ en }) => en)).toEqual([good.en, good.en]);
  });

  it('다른 모델이 틀렸다고 하면 저장하지 않고, 하루 여섯 번까지만 해 본다', async () => {
    const { service, rows, claude } = createService({ right: false });
    for (let i = 0; i < 8; i++) await service.write();

    expect(rows).toEqual([]);
    // 세 번씩 쓰고 세 번씩 확인하기를 여섯 차례
    expect(claude.ask).toHaveBeenCalledTimes(36);
  });

  it('새 종가가 나오면 앞날의 글은 보여 주지 않는다', async () => {
    const { service, market } = createService();
    await service.write();
    market.asOf = '2026-12-30';

    expect((await service.getTakes()).takes).toEqual([]);
  });

  it('키가 없으면 부르지 않는다', async () => {
    const { service, gemini } = createService({ isReady: false });
    await service.write();

    expect(gemini.ask).not.toHaveBeenCalled();
  });
});
