import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { css } from 'styled-system/css';
import { ChartCard } from '@/components/chart/ChartCard';
import { type ChartSpec, TimeChart } from '@/components/chart/TimeChart';
import { ZoomPan } from '@/components/chart/ZoomPan';
import { ErrorNote } from '@/components/ErrorNote';
import {
  type GridRow,
  legendRow,
  MonthGrid,
  Swatch,
} from '@/components/MonthGrid';
import { PortfolioChart } from '@/components/PortfolioChart';
import { PriceExplorer } from '@/components/PriceExplorer';
import { type ReturnRow, ReturnTable } from '@/components/ReturnTable';
import { Skeleton } from '@/components/Skeleton';
import { portfolioRule, StrategyReturns } from '@/components/StrategyReturns';
import { AppBar, caption, Footer, Panel, page, Tag } from '@/components/ui';
import {
  getStrategyData,
  isStrategy,
  type Strategy,
  type StrategyData,
  strategies,
} from '@/lib/api';
import {
  formatCell,
  formatCompact,
  formatDate,
  formatMonthDay,
  formatRatio,
  formatShortDate,
  formatSigned,
} from '@/lib/format';
import {
  canaryTitle,
  groupLabel,
  modeLabel,
  ruleText,
  scoreDigits,
  scoreFormula,
} from '@/lib/labels';
import { mostCommon } from '@/lib/latest';
import { groupsText, signFill, uniqueTickers, weightFill } from '@/lib/tickers';

const twoColumns = css({
  display: 'grid',
  gap: { base: '8', lg: '8' },
  gridTemplateColumns: {
    base: 'minmax(0, 1fr)',
    lg: 'repeat(2, minmax(0, 1fr))',
  },
});

function Tabs({ current }: { current: Strategy }) {
  return (
    <nav
      aria-label="전략"
      className={css({
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '1',
        padding: '1',
        borderRadius: '14px',
        bg: 'line',
        marginInline: { base: '4', md: '0' },
        marginTop: { base: '3', md: '0' },
        maxWidth: '420px',
      })}
    >
      {strategies.map((strategy) => (
        <Link
          key={strategy}
          href={`/strategy/${strategy}`}
          aria-current={strategy === current ? 'page' : undefined}
          className={css({
            display: 'grid',
            placeItems: 'center',
            height: '40px',
            borderRadius: '11px',
            fontSize: '15px',
            fontWeight: '600',
            color: 'sub',
            _hover: { color: 'ink' },
            '&[aria-current=page]': {
              bg: 'panel',
              color: 'ink',
              fontWeight: '700',
              boxShadow: '0 1px 3px rgb(16 20 28 / 0.12)',
            },
          })}
        >
          {strategy}
        </Link>
      ))}
    </nav>
  );
}

function scoreRows(data: StrategyData): ReturnRow[] {
  const held = new Map(
    data.allocation.holdings.map(({ name, ratio }) => [name, ratio]),
  );
  const byName = new Map(
    data.scores.flatMap(({ tickers }) =>
      tickers.map((t) => [t.name, t] as const),
    ),
  );
  return uniqueTickers(data.scores)
    .flatMap((info) => {
      const scored = byName.get(info.name);
      return scored ? [{ info, scored }] : [];
    })
    .sort((a, b) => b.scored.momentumScore - a.scored.momentumScore)
    .map(({ info, scored }) => {
      const ratio = held.get(info.name);
      const [m1, m3, m6, m12] = scored.outline;
      return {
        name: info.name,
        sub: `${info.description ?? ''} · ${groupsText(info.groups)}`,
        tag:
          ratio !== undefined ? (
            <Tag strong>보유 {formatRatio(ratio)}</Tag>
          ) : undefined,
        values: {
          score: scored.momentumScore,
          m1: m1?.rateOfReturn,
          m3: m3?.rateOfReturn,
          m6: m6?.rateOfReturn,
          m12: m12?.rateOfReturn,
        },
      };
    });
}

function weightRows(data: StrategyData): GridRow[] {
  const { history, allocation, scores } = data;
  const heldNames = new Set(
    history.months.flatMap(({ holdings }) => holdings.map(({ name }) => name)),
  );
  return uniqueTickers(scores)
    .filter(({ name }) => heldNames.has(name))
    .map(({ name, description }) => {
      const cells = history.months.map(({ baseDate, holdings }) => {
        const ratio = holdings.find((h) => h.name === name)?.ratio;
        if (ratio === undefined) {
          return { text: null, label: `${baseDate} 보유 안 함` };
        }
        return {
          text: String(Math.round(ratio)),
          ...weightFill(ratio),
          label: `${baseDate} 월말 ${formatRatio(ratio)}`,
        };
      });
      const now = allocation.holdings.find((h) => h.name === name)?.ratio;
      return {
        name,
        sub: description,
        cells,
        end: now === undefined ? '—' : formatRatio(now),
      };
    });
}

function scoreGridRows(strategy: Strategy, data: StrategyData): GridRow[] {
  const { history, scores } = data;
  let lastGroup = '';
  return uniqueTickers(scores).map(({ name, description, groups }) => {
    const group = groups[0];
    const groupStart =
      group !== lastGroup ? (groupLabel[group] ?? group) : undefined;
    lastGroup = group;
    const cells = history.months.map(({ baseDate, scores: monthScores }) => {
      const score = monthScores.find((s) => s.name === name)?.momentumScore;
      if (score === undefined) {
        return { text: null, label: `${baseDate} 점수 없음` };
      }
      return {
        text: formatCell(score, scoreDigits[strategy]),
        short: formatCompact(score),
        ...signFill(score),
        label: `${baseDate} 월말 점수 ${formatSigned(score)}`,
      };
    });
    const latest = history.months.at(-1)?.scores.find((s) => s.name === name);
    return {
      name,
      sub: description,
      group: groupStart,
      cells,
      end: latest ? formatSigned(latest.momentumScore) : '—',
    };
  });
}

function recentRows(data: StrategyData): ReturnRow[] {
  const tickers = data.performance.tickers;
  const common = {
    week: mostCommon(tickers.map((t) => t.trailing.week.from)),
    month: mostCommon(tickers.map((t) => t.trailing.month.from)),
    sixMonths: mostCommon(tickers.map((t) => t.trailing.sixMonths.from)),
  };
  const held = new Set(data.allocation.holdings.map(({ name }) => name));
  return tickers.map((t) => {
    const notes: Record<string, string> = {};
    for (const key of ['week', 'month', 'sixMonths'] as const) {
      if (t.trailing[key].from !== common[key]) {
        notes[key] =
          `${formatMonthDay(t.trailing[key].from)}–${formatMonthDay(t.latest.date)}`;
      }
    }
    return {
      name: t.name,
      sub: t.description,
      tag: held.has(t.name) ? <Tag strong>보유</Tag> : undefined,
      values: {
        week: t.trailing.week.rateOfReturn,
        month: t.trailing.month.rateOfReturn,
        sixMonths: t.trailing.sixMonths.rateOfReturn,
      },
      notes,
    };
  });
}

async function Content({ strategy }: { strategy: Strategy }) {
  const result = await getStrategyData(strategy);
  if (!result.ok) return <ErrorNote message={result.message} />;
  const data = result.data;
  const { allocation, portfolio, history, performance } = data;
  const months = history.months;
  const dates = months.map(({ baseDate }) => baseDate ?? '');
  const canaryNames = allocation.canary.map(({ name }) => name);
  const latest = mostCommon(performance.tickers.map((t) => t.latest.date));

  const score = {
    columns: [
      { key: 'score', label: '점수', percent: false },
      { key: 'm1', label: '1개월', percent: true },
      { key: 'm3', label: '3개월', percent: true },
      { key: 'm6', label: '6개월', percent: true },
      { key: 'm12', label: '12개월', percent: true },
    ],
    rows: scoreRows(data),
    caption: `${strategy} 이번 달 모멘텀 점수와 월말 수익률`,
  };
  const recent = {
    columns: [
      {
        key: 'week',
        label: '1주',
        percent: true,
        sub: `${formatShortDate(mostCommon(performance.tickers.map((t) => t.trailing.week.from)) ?? '')}부터`,
      },
      {
        key: 'month',
        label: '1개월',
        percent: true,
        sub: `${formatShortDate(mostCommon(performance.tickers.map((t) => t.trailing.month.from)) ?? '')}부터`,
      },
      {
        key: 'sixMonths',
        label: '6개월',
        percent: true,
        sub: `${formatShortDate(mostCommon(performance.tickers.map((t) => t.trailing.sixMonths.from)) ?? '')}부터`,
      },
    ],
    rows: recentRows(data),
    caption: `${strategy} 종목별 최근 수익률`,
  };
  const weights = weightRows(data);
  const scoreGrid = scoreGridRows(strategy, data);
  const heldNow = allocation.holdings[0]?.name;

  return (
    <>
      <Panel label={`${strategy} 이번 달`}>
        <div
          className={css({
            display: 'flex',
            flexDirection: 'column',
            gap: '2',
          })}
        >
          <h1
            className={css({
              display: 'flex',
              alignItems: 'center',
              gap: '2',
              fontSize: { base: '26px', md: '30px' },
              fontWeight: '800',
              letterSpacing: '-0.02em',
            })}
          >
            {strategy}
            <Tag strong>{modeLabel[allocation.mode]}</Tag>
          </h1>
          <p className={css({ fontSize: '15px' })}>{ruleText[strategy]}</p>
          <p className={caption}>
            {allocation.baseDate
              ? `${formatDate(allocation.baseDate, true)} 월말 종가로 고른 이번 달 배분`
              : '이번 달 배분'}
          </p>
          <ul
            className={css({
              display: 'flex',
              flexWrap: 'wrap',
              gap: '2',
              marginTop: '1',
            })}
          >
            {allocation.holdings.map(({ name, ratio, description }) => (
              <li key={name}>
                <Link
                  href={`/ticker/${name}`}
                  className={css({
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    gap: '2',
                    paddingInline: '3.5',
                    paddingBlock: '2',
                    borderRadius: 'row',
                    bg: 'page',
                    _hover: { bg: 'line' },
                  })}
                >
                  <span
                    className={css({ fontWeight: '700', fontSize: '16px' })}
                  >
                    {name}
                  </span>
                  <span
                    className={css({ fontWeight: '700', fontSize: '16px' })}
                  >
                    {formatRatio(ratio)}
                  </span>
                  <span className={css({ fontSize: '13px', color: 'sub' })}>
                    {description}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Panel>

      <Panel
        title="전략 모의 수익률"
        note={
          portfolio.asOf
            ? `${formatDate(portfolio.asOf, true)} 종가까지, 이 전략을 그대로 따라 샀다면`
            : undefined
        }
      >
        <StrategyReturns portfolio={portfolio} size="page" />
        <PortfolioChart portfolio={portfolio} />
        <p className={caption}>
          {portfolioRule} 시장 지수와의 비교는 아직 없어요.
        </p>
      </Panel>

      <Panel
        title="이번 달 모멘텀 점수"
        note={`${allocation.baseDate ? `${formatDate(allocation.baseDate, true)} 월말` : '월말'} 수정 종가(배당 포함) · ${scoreFormula[strategy]}`}
      >
        <ChartCard
          title="점수 순서와 월말 수익률"
          note="막대는 칸마다 따로 맞춘 크기예요. 오른쪽·빨강은 0보다 큼, 왼쪽·파랑은 0보다 작음"
          inline={<ReturnTable {...score} size="inline" />}
          large={
            <ZoomPan minWidth={900}>
              <ReturnTable {...score} size="large" />
            </ZoomPan>
          }
        />
      </Panel>

      {months.length > 0 && (
        <Panel
          title={canaryTitle[strategy]}
          note="월말마다 다시 계산한 점수 · 막대가 0선 위면 빨강, 아래면 파랑"
        >
          <div className={canaryNames.length > 1 ? twoColumns : undefined}>
            {canaryNames.map((name) => {
              const spec: ChartSpec = {
                unit: 'month',
                panes: [
                  {
                    series: [
                      {
                        type: 'signed',
                        label: `${name} 점수`,
                        format: 'score',
                        data: months.flatMap(({ baseDate, scores }) => {
                          const s = scores.find((x) => x.name === name);
                          return baseDate && s
                            ? [{ time: baseDate, value: s.momentumScore }]
                            : [];
                        }),
                      },
                    ],
                  },
                ],
              };
              const label = `${name} 월말 점수 ${months.length}개월`;
              return (
                <ChartCard
                  key={name}
                  title={name}
                  note={
                    allocation.canary.find((c) => c.name === name)?.description
                  }
                  inline={
                    <TimeChart
                      spec={spec}
                      mode="inline"
                      height={{ base: 200, lg: 240 }}
                      label={label}
                    />
                  }
                  large={<TimeChart spec={spec} mode="large" label={label} />}
                />
              );
            })}
          </div>
        </Panel>
      )}

      {months.length > 0 && (
        <Panel
          title="월별 기록"
          note={`${formatShortDate(dates[0])}부터 ${formatShortDate(dates.at(-1) ?? '')}까지 ${months.length}번의 월말 · 휴대폰에서는 최근 8개월, 크게 보면 전부`}
        >
          <ChartCard
            title="보유 비중"
            note="칸의 숫자 = 그 월말에 산 비중(%) · 빈 칸 = 보유 안 함"
            legend={
              <span className={legendRow}>
                <Swatch fill="var(--colors-weight1)" text="25">
                  34% 이하
                </Swatch>
                <Swatch fill="var(--colors-weight2)" ink="#fff" text="50">
                  67% 이하
                </Swatch>
                <Swatch fill="var(--colors-weight3)" ink="#fff" text="100">
                  그보다 큼
                </Swatch>
              </span>
            }
            inline={
              <MonthGrid
                dates={dates}
                rows={weights}
                size="inline"
                endLabel="이번 달"
              />
            }
            large={
              <ZoomPan minWidth={1400}>
                <MonthGrid
                  dates={dates}
                  rows={weights}
                  size="large"
                  endLabel="이번 달"
                />
              </ZoomPan>
            }
          />
          <ChartCard
            title="모멘텀 점수"
            note="칸의 숫자 = 그 월말 점수 · 휴대폰에서는 칸이 좁아 정수로 반올림(−0, +0은 0에 가까운 음수·양수)"
            legend={
              <span className={legendRow}>
                <Swatch fill="var(--colors-cell-up)" text="12">
                  0보다 큼
                </Swatch>
                <Swatch fill="var(--colors-cell-down)" ink="#fff" text="−12">
                  0보다 작음
                </Swatch>
              </span>
            }
            inline={
              <MonthGrid
                dates={dates}
                rows={scoreGrid}
                size="inline"
                endLabel="이번 달"
              />
            }
            large={
              <ZoomPan minWidth={1400}>
                <MonthGrid
                  dates={dates}
                  rows={scoreGrid}
                  size="large"
                  endLabel="이번 달"
                />
              </ZoomPan>
            }
          />
        </Panel>
      )}

      <Panel
        title="종목별 최근 수익률"
        note={`${latest ? `${formatDate(latest, true)} ` : ''}수정 종가(배당 포함) 기준 · 점수에는 쓰지 않는 값 · 그날 7일·1개월·6개월 전(휴장이면 그 전 거래일) 종가와 비교 · 날짜가 다른 종목은 칸에 기간을 따로 적어요`}
      >
        <ChartCard
          title="1주 · 1개월 · 6개월"
          inline={<ReturnTable {...recent} size="inline" />}
          large={
            <ZoomPan minWidth={900}>
              <ReturnTable {...recent} size="large" />
            </ZoomPan>
          }
        />
      </Panel>

      <Panel title="종목별 가격 흐름">
        <PriceExplorer
          tickers={performance.tickers}
          initial={
            performance.tickers.some((t) => t.name === heldNow)
              ? (heldNow as string)
              : (performance.tickers[0]?.name ?? '')
          }
        />
      </Panel>
    </>
  );
}

export default function Page({ params }: PageProps<'/strategy/[strategy]'>) {
  return (
    <>
      <Suspense fallback={<AppBar title="전략" back="/" />}>
        {params.then(({ strategy }) => (
          <AppBar title={`${strategy.toUpperCase()} 전략`} back="/" />
        ))}
      </Suspense>
      <main className={page}>
        <Suspense fallback={<Skeleton blocks={[220, 520, 420]} />}>
          {params.then(({ strategy }) => {
            const upper = strategy.toUpperCase();
            if (!isStrategy(upper)) notFound();
            return (
              <>
                <Tabs current={upper} />
                <Content strategy={upper} />
              </>
            );
          })}
        </Suspense>
        <Footer />
      </main>
    </>
  );
}
