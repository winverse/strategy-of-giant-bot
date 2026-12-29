import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { strategyOrder } from '@/components/marks';
import { Footnote, Loading, Screen } from '@/components/screen';
import { TickerChart } from '@/components/TickerChart';
import { getCandles, getPortfolio, getScores } from '@/lib/api';
import { heldSpans } from '@/lib/holding';

export const generateMetadata = async ({
  params,
}: PageProps<'/ticker/[ticker]'>): Promise<Metadata> => ({
  title: (await params).ticker.toUpperCase(),
});

async function Detail({ ticker }: { ticker: string }) {
  if (!/^[A-Z]{1,6}$/.test(ticker)) notFound();
  const [candles, ...entries] = await Promise.all([
    getCandles(ticker, 'day'),
    ...strategyOrder.map(async (strategy) => {
      const [scores, portfolio] = await Promise.all([
        getScores(strategy),
        getPortfolio(strategy),
      ]);
      return { strategy, scores, portfolio };
    }),
  ]);
  if (!candles.ok) {
    if (candles.message.includes('400')) notFound();
    return <ErrorNote message={candles.message} />;
  }
  const failed = entries.flatMap(({ strategy, scores, portfolio }) => {
    const missing = [scores, portfolio].find(({ ok }) => !ok);
    return missing && !missing.ok ? [`${strategy}: ${missing.message}`] : [];
  });
  if (failed.length > 0) return <ErrorNote message={failed.join(' ')} />;

  // Holdings are known from the first month-end bought; so are the days shown
  const known = entries.flatMap(({ portfolio }) =>
    portfolio.ok ? (portfolio.data.rebalances[0]?.date ?? []) : [],
  );
  const start = known.toSorted().at(-1) ?? '';
  const points = candles.data.candles
    .filter(({ time }) => time >= start)
    .map(({ time, close }) => ({ date: time, value: close }));
  if (points.length < 2) {
    return <ErrorNote message="그릴 가격이 아직 없어요." />;
  }

  // Only the strategies that may buy this ticker
  const tracks = entries.flatMap(({ strategy, scores, portfolio }) => {
    if (!scores.ok || !portfolio.ok) return [];
    const compares = scores.data.some(
      ({ group, tickers }) =>
        group !== 'canary' && tickers.some(({ name }) => name === ticker),
    );
    if (!compares) return [];
    const { rebalances } = portfolio.data;
    const now = (rebalances.at(-1)?.holdings ?? [])
      .filter(({ name }) => name === ticker)
      .reduce((sum, { ratio }) => sum + ratio, 0);

    return [{ strategy, spans: heldSpans(ticker, rebalances, points), now }];
  });

  return (
    <>
      <h1 className="mt-3 text-18 font-bold">
        {ticker}{' '}
        <span className="text-16 font-normal text-sub">
          {candles.data.description}
        </span>
      </h1>
      <TickerChart points={points} tracks={tracks} />
      <Footnote asOf={points[points.length - 1].date} />
    </>
  );
}

export default function Page({ params }: PageProps<'/ticker/[ticker]'>) {
  return (
    <Screen>
      <Link
        href="/month"
        className="-ml-1.5 inline-flex min-h-11 items-center gap-1 text-16"
      >
        <Icon name="back" size={20} />
        이번 달 종목
      </Link>
      <Suspense fallback={<Loading />}>
        {params.then(({ ticker }) => (
          <Detail ticker={ticker.toUpperCase()} />
        ))}
      </Suspense>
    </Screen>
  );
}
