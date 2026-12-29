import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { css } from 'styled-system/css';
import { CandlePanel } from '@/components/CandlePanel';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/Skeleton';
import {
  AppBar,
  caption,
  Footer,
  Panel,
  page,
  Signed,
  Tag,
} from '@/components/ui';
import { getCandles, getOverview, type Interval, strategies } from '@/lib/api';
import {
  direction,
  formatDate,
  formatPrice,
  formatRatio,
  formatShortDate,
} from '@/lib/format';
import { groupsText, uniqueTickers } from '@/lib/tickers';

const intervals: Interval[] = ['day', 'week', 'month'];

const bigNumber = css({
  fontSize: { base: '32px', md: '40px' },
  fontWeight: '800',
  letterSpacing: '-0.03em',
  lineHeight: '1.15',
});

async function Detail({ ticker }: { ticker: string }) {
  if (!/^[A-Z]{1,6}$/.test(ticker)) notFound();
  const [candles, overviews] = await Promise.all([
    Promise.all(intervals.map((interval) => getCandles(ticker, interval))),
    Promise.all(
      strategies.map(async (strategy) => ({
        strategy,
        result: await getOverview(strategy),
      })),
    ),
  ]);
  const [day, week, month] = candles;
  if (!day.ok) {
    if (day.message.includes('400')) notFound();
    return <ErrorNote message={day.message} />;
  }
  if (!week.ok || !month.ok) {
    return (
      <ErrorNote
        message={
          week.ok ? (month as { message: string }).message : week.message
        }
      />
    );
  }

  const last = day.data.candles.at(-1);
  const previous = day.data.candles.at(-2);
  const diff = last && previous ? last.close - previous.close : null;

  const usage = overviews.flatMap(({ strategy, result }) => {
    if (!result.ok) return [];
    const info = uniqueTickers(result.data.scores).find(
      ({ name }) => name === ticker,
    );
    if (!info) return [];
    const score = result.data.scores
      .flatMap(({ tickers }) => tickers)
      .find(({ name }) => name === ticker);
    return [
      {
        strategy,
        groups: info.groups,
        score: score?.momentumScore,
        held: result.data.allocation.holdings.find(
          ({ name }) => name === ticker,
        )?.ratio,
        baseDate: result.data.allocation.baseDate,
        performance: result.data.performance.tickers.find(
          ({ name }) => name === ticker,
        ),
      },
    ];
  });
  const performance = usage.find((u) => u.performance)?.performance;
  const heldBy = usage.filter(({ held }) => held !== undefined);

  return (
    <>
      <Panel label={`${ticker} 가격`}>
        <div
          className={css({
            display: 'flex',
            flexDirection: 'column',
            gap: '1',
          })}
        >
          <h1
            className={css({
              display: 'flex',
              alignItems: 'baseline',
              gap: '2',
              flexWrap: 'wrap',
            })}
          >
            <span
              className={css({
                fontSize: { base: '22px', md: '26px' },
                fontWeight: '800',
              })}
            >
              {ticker}
            </span>
            <span className={css({ fontSize: '15px', color: 'sub' })}>
              {day.data.description}
            </span>
          </h1>
          {last && (
            <>
              <p className={bigNumber}>{formatPrice(last.close)}</p>
              <p
                className={css({
                  fontSize: { base: '16px', md: '18px' },
                  fontWeight: '600',
                  display: 'flex',
                  gap: '2',
                  flexWrap: 'wrap',
                })}
              >
                <span className={css({ color: 'sub', fontWeight: '500' })}>
                  전날보다
                </span>
                {diff !== null && (
                  <span
                    className={css({
                      color:
                        direction(diff) === 'up'
                          ? 'upText'
                          : direction(diff) === 'down'
                            ? 'downText'
                            : 'ink',
                    })}
                  >
                    {diff > 0 ? '+' : diff < 0 ? '−' : ''}
                    {formatPrice(Math.abs(diff))}
                  </span>
                )}
                <Signed value={last.change} />
              </p>
              <p className={caption}>
                {formatDate(last.to, true)} 종가 · 배당·분할을 반영하지 않은
                실제 거래 가격
              </p>
            </>
          )}
          <div
            className={css({
              display: 'flex',
              gap: '1.5',
              flexWrap: 'wrap',
              marginTop: '2',
            })}
          >
            {heldBy.length ? (
              heldBy.map(({ strategy, held }) => (
                <Tag key={strategy} strong>
                  이번 달 {strategy} 보유 {formatRatio(held ?? 0)}
                </Tag>
              ))
            ) : (
              <Tag>이번 달 어느 전략도 보유하지 않아요</Tag>
            )}
          </div>
        </div>
        <CandlePanel
          ticker={ticker}
          candles={{
            day: day.data.candles,
            week: week.data.candles,
            month: month.data.candles,
          }}
        />
      </Panel>
      {performance && (
        <Panel
          title="최근 수익률"
          note={`${formatDate(performance.latest.date, true)} 수정 종가 기준(배당 포함), 그날로부터 7일·1개월·6개월 전 종가와 비교`}
        >
          <dl
            className={css({
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '3',
            })}
          >
            {(
              [
                ['week', '1주'],
                ['month', '1개월'],
                ['sixMonths', '6개월'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <dt className={css({ fontSize: '14px', color: 'sub' })}>
                  {label}
                </dt>
                <dd>
                  <Signed
                    value={performance.trailing[key].rateOfReturn}
                    className={css({
                      display: 'block',
                      fontSize: { base: '22px', md: '28px' },
                      fontWeight: '700',
                      letterSpacing: '-0.03em',
                    })}
                  />
                  <span className={css({ fontSize: '12px', color: 'sub' })}>
                    {formatShortDate(performance.trailing[key].from)}부터
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}
      <Panel
        title="전략별 모멘텀 점수"
        note="이번 달 배분을 정한 점수예요. 월말 수정 종가(배당 포함)로 계산해요."
      >
        <ul className={css({ display: 'flex', flexDirection: 'column' })}>
          {usage.map(({ strategy, groups, score, held, baseDate }) => (
            <li key={strategy}>
              <Link
                href={`/strategy/${strategy}`}
                className={css({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3',
                  minHeight: '68px',
                  paddingInline: '3',
                  marginInline: '-3',
                  borderRadius: 'row',
                  _hover: { bg: 'panelSoft' },
                })}
              >
                <span className={css({ flex: '1', minWidth: '0' })}>
                  <span
                    className={css({
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1.5',
                    })}
                  >
                    <span
                      className={css({ fontSize: '16px', fontWeight: '700' })}
                    >
                      {strategy}
                    </span>
                    {held !== undefined ? (
                      <Tag strong>보유 {formatRatio(held)}</Tag>
                    ) : (
                      <Tag>보유 안 함</Tag>
                    )}
                  </span>
                  <span
                    className={css({
                      display: 'block',
                      fontSize: '13px',
                      color: 'sub',
                    })}
                  >
                    {groupsText(groups)} 자산
                    {baseDate
                      ? ` · ${formatShortDate(baseDate)} 월말 기준`
                      : ''}
                  </span>
                </span>
                <span className={css({ textAlign: 'right' })}>
                  <span
                    className={css({
                      display: 'block',
                      fontSize: '12px',
                      color: 'sub',
                    })}
                  >
                    점수
                  </span>
                  <Signed
                    value={score}
                    percent={false}
                    className={css({ fontSize: '18px', fontWeight: '700' })}
                  />
                </span>
                <span className={css({ color: 'axis' })}>
                  <Icon name="next" size={18} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

export default function Page({ params }: PageProps<'/ticker/[ticker]'>) {
  return (
    <>
      <Suspense fallback={<AppBar title="종목" back="/" />}>
        {params.then(({ ticker }) => (
          <AppBar title={ticker.toUpperCase()} back="/" />
        ))}
      </Suspense>
      <main className={page}>
        <Suspense fallback={<Skeleton blocks={[620, 200, 260]} />}>
          {params.then(({ ticker }) => (
            <Detail ticker={decodeURIComponent(ticker).toUpperCase()} />
          ))}
        </Suspense>
        <Footer />
      </main>
    </>
  );
}
