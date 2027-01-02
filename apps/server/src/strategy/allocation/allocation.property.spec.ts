// VAA/DAA/HAA/GTAA 매수 판단의 속성 검사 (.claude/skills/verify-allocation-rules 참고).
// 생성한 모멘텀 점수로 실제 배분 함수와 메시지 함수를 돌리고, 모든 판단을
// README.md의 전략 규칙과 맞춰 본다.
import { describe, it } from 'bun:test';
import * as fc from 'fast-check';
import type { MomentumScoreSummary, Strategy } from '#strategy/strategy.types';
import { tickersByStrategy } from '#strategy/tickers';

// 뮤턴트 실행기가 VAA_IMPL·DAA_IMPL·HAA_IMPL·GTAA_IMPL·MESSAGE_IMPL로 일부러 망가뜨린 사본을 끼워 넣는다.
const load = (envName: string, path: string) =>
  require(process.env[envName] ?? path);
const { allocateVAA }: typeof import('./vaa') = load('VAA_IMPL', './vaa');
const { allocateDAA }: typeof import('./daa') = load('DAA_IMPL', './daa');
const { allocateHAA }: typeof import('./haa') = load('HAA_IMPL', './haa');
const { allocateGTAA }: typeof import('./gtaa') = load('GTAA_IMPL', './gtaa');
const {
  vaaMessage,
  daaMessage,
  haaMessage,
  gtaaMessage,
}: typeof import('../report/message') = load(
  'MESSAGE_IMPL',
  '../report/message',
);

const NUM_RUNS = Number(process.env.ALLOCATION_RUNS ?? 20000);

const today = new Date(2026, 10, 10, 6);

// 모멘텀 점수는 twoDecimalPoint를 거치므로 소수 둘째 자리까지의
// 유한한 수다. 작은 정수는 동점과 정확한 0을 자주 만든다.
const score = fc.oneof(
  fc.integer({ min: -3, max: 3 }),
  fc.integer({ min: -30000, max: 30000 }).map((n) => n / 100),
);

// 종목마다 점수는 하나다. 두 그룹에 있는 종목(DAA의 VWO, LQD, HAA의 IEF)은
// StrategyService.getMomentumScores에서처럼 양쪽 점수가 같다.
const scoresFor = (strategy: Strategy) => {
  const names = [...new Set(Object.values(tickersByStrategy[strategy]).flat())];
  return fc
    .tuple(...names.map(() => score))
    .map((values) => Object.fromEntries(names.map((n, i) => [n, values[i]])));
};

const toSummary = (
  strategy: Strategy,
  scores: Record<string, number>,
): MomentumScoreSummary[] =>
  Object.entries(tickersByStrategy[strategy]).map(([group, names]) => ({
    group,
    tickers: names.map((name) => ({
      name,
      momentumScore: scores[name],
      outline: [
        {
          from: '2026-09-30',
          to: '2026-10-30',
          rateOfReturn: 0,
          adjustedReturn: 0,
        },
      ],
    })),
  }));

const groupOf = (strategy: Strategy, group: string): string[] =>
  tickersByStrategy[strategy][group];

const max = (values: number[]) => Math.max(...values);

const assertThat = (condition: boolean, rule: string, detail: unknown) => {
  if (!condition) {
    throw new Error(`${rule}\n${JSON.stringify(detail, null, 2)}`);
  }
};

describe('배분 규칙 (속성 검사)', () => {
  it('VAA는 공격 자산 중 최고 점수를 사고, 공격 자산 하나라도 마이너스면 안전 자산 중 최고 점수를 산다', () => {
    fc.assert(
      fc.property(scoresFor('VAA'), (scores) => {
        const offense = groupOf('VAA', 'offense');
        const defense = groupOf('VAA', 'defense');
        const summary = toSummary('VAA', scores);
        const vaa = allocateVAA(summary);
        const message = vaaMessage(summary, vaa, today);
        const picked = vaa.selectedTicker;

        const anyNegative = offense.some((name) => scores[name] < 0);
        const pool = anyNegative ? defense : offense;
        const detail = { scores, anyNegative, picked: picked?.name };

        assertThat(
          vaa.isDefensive === anyNegative,
          'V1: 공격 자산 점수가 0 미만일 때만 안전 자산으로 바꾼다',
          detail,
        );
        assertThat(
          pool.includes(picked.name),
          'V2: V1이 고른 그룹에서 산다',
          detail,
        );
        assertThat(
          scores[picked.name] === max(pool.map((name) => scores[name])),
          'V3: 그 그룹에서 모멘텀 점수가 가장 높은 종목을 산다',
          detail,
        );
        assertThat(
          message.includes(
            `${anyNegative ? '안전' : '공격'}자산 중 구매 종목은 ${picked.name} 이며`,
          ),
          'V4: 리포트 글에 같은 종목과 그룹이 나온다',
          detail,
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('DAA는 카나리아로 공격 비중을 정해 공격 자산 상위 종목을 사고, 나머지는 최고 점수 안전 자산에 넣는다', () => {
    fc.assert(
      fc.property(scoresFor('DAA'), (scores) => {
        const canary = groupOf('DAA', 'canary');
        const offense = groupOf('DAA', 'offense');
        const defense = groupOf('DAA', 'defense');
        const summary = toSummary('DAA', scores);
        const daa = allocateDAA(summary);
        const message = daaMessage(summary, daa, today);

        const positiveCanaries = canary.filter((n) => scores[n] > 0).length;
        const offenseShare = [0, 50, 100][positiveCanaries];
        const offenseCount = [0, 3, 6][positiveCanaries];
        const picked = daa.offenseTickers;
        const unpicked = offense.filter((n) => !picked.includes(n));
        const detail = { scores, positiveCanaries, daa };

        assertThat(
          daa.offenseRatio === offenseShare &&
            daa.defenseRatio === 100 - offenseShare,
          'D1: 점수가 0보다 큰 카나리아 하나마다 공격 비중이 50%다',
          detail,
        );
        assertThat(
          picked.length === offenseCount &&
            new Set(picked).size === picked.length &&
            picked.every((n) => offense.includes(n)),
          'D2: 공격 비중 100%, 50%, 0%에 서로 다른 공격 자산을 6, 3, 0개 산다',
          detail,
        );
        assertThat(
          picked.every((p) => unpicked.every((u) => scores[p] >= scores[u])),
          'D3: 고르지 않은 공격 자산이 고른 것보다 점수가 높지 않다',
          detail,
        );
        const defensePick = daa.defenseTickers;
        assertThat(
          offenseShare === 100
            ? defensePick.length === 0
            : defensePick.length === 1 &&
                scores[defensePick[0]] ===
                  max(defense.map((name) => scores[name])),
          'D4: 남은 비중은 최고 점수 안전 자산 하나에 간다',
          detail,
        );

        const allocations = daa.allocations;
        const total = allocations.reduce((sum, a) => sum + a.ratio, 0);
        assertThat(
          Math.abs(total - 100) <= 0.005 * allocations.length + 1e-9,
          'D5: 출력한 비중의 합이 100%다 (소수 둘째 자리 반올림 오차 허용)',
          { ...detail, total },
        );
        assertThat(
          allocations.every(
            (a, i) =>
              (i < picked.length
                ? a.name === picked[i] &&
                  Math.abs(a.ratio - offenseShare / picked.length) <= 0.005
                : a.name === defensePick[0] &&
                  a.ratio === 100 - offenseShare) &&
              message.includes(`${a.name} ${a.ratio}%`),
          ) && allocations.length === picked.length + defensePick.length,
          'D6: 공격 자산은 같은 비중, 안전 자산은 나머지를 받고 메시지에 그대로 나온다',
          detail,
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('HAA는 카나리아 TIP이 0보다 클 때만 공격 자산 상위 4개를 25%씩 사고, 0 이하인 종목의 몫과 방어 모드 전액은 BIL·IEF 중 높은 쪽에 넣는다', () => {
    fc.assert(
      fc.property(scoresFor('HAA'), (scores) => {
        const [canary] = groupOf('HAA', 'canary');
        const offense = groupOf('HAA', 'offense');
        const defense = groupOf('HAA', 'defense');
        const summary = toSummary('HAA', scores);
        const haa = allocateHAA(summary);
        const message = haaMessage(summary, haa, today);

        const offensive = scores[canary] > 0;
        const cash = haa.cashTicker.name;
        const picked = haa.offenseTickers;
        const unpicked = offense.filter((n) => !picked.includes(n));
        const detail = { scores, haa };

        assertThat(
          haa.isDefensive === !offensive,
          'H1: 카나리아 점수가 0보다 클 때만 공격 모드다 (0은 방어)',
          detail,
        );
        assertThat(
          defense.includes(cash) &&
            scores[cash] === max(defense.map((name) => scores[name])),
          'H2: 안전 자산은 BIL, IEF 중 점수가 높은 쪽이다',
          detail,
        );
        assertThat(
          offensive ||
            (picked.length === 0 &&
              haa.allocations.length === 1 &&
              haa.allocations[0].name === cash &&
              haa.allocations[0].ratio === 100),
          'H3: 방어 모드는 안전 자산 하나에 100%를 넣고 공격 자산은 사지 않는다',
          detail,
        );
        assertThat(
          !offensive ||
            (picked.length === 4 &&
              new Set(picked).size === 4 &&
              picked.every((n) => offense.includes(n)) &&
              picked.every((p) =>
                unpicked.every((u) => scores[p] >= scores[u]),
              )),
          'H4: 공격 모드는 서로 다른 공격 자산 상위 4개를 고른다 (경계 동점은 어느 쪽이든)',
          detail,
        );

        const expectedByName = new Map<string, number>();
        const add = (name: string, ratio: number) =>
          expectedByName.set(name, (expectedByName.get(name) ?? 0) + ratio);
        if (offensive) {
          for (const name of picked) add(scores[name] > 0 ? name : cash, 25);
        } else {
          add(cash, 100);
        }
        const total = haa.allocations.reduce((sum, a) => sum + a.ratio, 0);
        assertThat(
          total === 100 &&
            haa.allocations.length === expectedByName.size &&
            haa.allocations.every(
              (a) => expectedByName.get(a.name) === a.ratio,
            ),
          'H5: 점수가 0보다 큰 상위 종목은 25%씩, 0 이하인 종목의 25%는 안전 자산에 가고, 비중 합은 정확히 100%다',
          { ...detail, total },
        );
        assertThat(
          haa.allocations.every((a) =>
            message.includes(`${a.name} ${a.ratio}%`),
          ) &&
            message.includes(`${canary}의 모멘텀 스코어는 ${scores[canary]}`),
          'H6: 리포트 글에 같은 카나리아 점수와 종목별 비중이 나온다',
          detail,
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('GTAA는 10개월 평균보다 높은 자산만 20%씩 사고, 나머지 몫은 모두 BIL에 넣는다', () => {
    fc.assert(
      fc.property(scoresFor('GTAA'), (scores) => {
        const offense = groupOf('GTAA', 'offense');
        const [cash] = groupOf('GTAA', 'defense');
        const summary = toSummary('GTAA', scores);
        const gtaa = allocateGTAA(summary);
        const message = gtaaMessage(summary, gtaa, today);
        const ratioOf = (name: string) =>
          gtaa.allocations
            .filter((a) => a.name === name)
            .reduce((sum, a) => sum + a.ratio, 0);
        const below = offense.filter((name) => scores[name] <= 0);
        const detail = { scores, gtaa };

        assertThat(
          offense.every(
            (name) => ratioOf(name) === (below.includes(name) ? 0 : 20),
          ),
          'G1: 평균보다 높은(0 초과) 자산은 20%, 나머지는 0%다',
          detail,
        );
        assertThat(
          ratioOf(cash) === 20 * below.length,
          'G2: 평균 이하인 자산의 20%씩은 모두 BIL로 간다',
          detail,
        );
        assertThat(
          gtaa.allocations.every((a) => a.ratio > 0) &&
            new Set(gtaa.allocations.map(({ name }) => name)).size ===
              gtaa.allocations.length,
          'G3: 사는 종목만 한 번씩 적는다',
          detail,
        );
        assertThat(
          message.includes(
            `종목별 매수 금액 비율: ${[
              ...offense
                .filter((name) => !below.includes(name))
                .map((name) => `${name} 20%`),
              ...(below.length ? [`${cash} ${20 * below.length}%`] : []),
            ].join(', ')}\n`,
          ),
          'G4: 리포트 글에 같은 종목과 비중이 나온다',
          detail,
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
