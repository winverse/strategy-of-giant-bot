import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { LineSample, strategyOrder } from '@/components/marks';
import { Footnote, Loading, Screen } from '@/components/screen';
import { StrategyYears } from '@/components/StrategyYears';
import { getPortfolio, isStrategy, type Strategy } from '@/lib/api';
import { compareTracks } from '@/lib/compare';
import { yearResults } from '@/lib/years';

export const generateMetadata = async ({
  params,
}: PageProps<'/strategy/[strategy]'>): Promise<Metadata> => ({
  title: `${(await params).strategy.toUpperCase()} 해마다`,
});

function Tabs({ current }: { current: Strategy }) {
  return (
    <nav aria-label="전략" className="flex border-b border-line">
      {strategyOrder.map((strategy) => (
        <Link
          key={strategy}
          href={`/strategy/${strategy}`}
          replace
          aria-current={strategy === current ? 'page' : undefined}
          className="-mb-px flex h-11 flex-1 items-center justify-center gap-1.5 border-b-2 border-transparent text-16 text-sub aria-[current=page]:border-ink aria-[current=page]:font-bold aria-[current=page]:text-ink"
        >
          <LineSample strategy={strategy} strong={strategy === current} />
          {strategy}
        </Link>
      ))}
    </nav>
  );
}

async function Years({ strategy }: { strategy: Strategy }) {
  const results = await Promise.all(strategyOrder.map(getPortfolio));
  const failed = results.flatMap((result, i) =>
    result.ok ? [] : [`${strategyOrder[i]}: ${result.message}`],
  );
  if (failed.length > 0) return <ErrorNote message={failed.join(' ')} />;

  // The days all three have, as on the home screen
  const { dates, tracks } = compareTracks(
    results.flatMap((result, i) =>
      result.ok
        ? [{ strategy: strategyOrder[i], points: result.data.series }]
        : [],
    ),
  );
  const all = tracks.map((track) => ({
    strategy: track.strategy,
    years: yearResults(
      dates.map((date, i) => ({ date, value: track.values[i] })),
    ),
  }));
  if (all.some(({ years }) => years.length === 0)) {
    return <ErrorNote message="해를 넘긴 가격이 아직 없어요." />;
  }

  return (
    <>
      <StrategyYears strategy={strategy} all={all} />
      <Footnote asOf={dates[dates.length - 1]} simulated />
    </>
  );
}

export default function Page({ params }: PageProps<'/strategy/[strategy]'>) {
  return (
    <Screen>
      <Link
        href="/"
        className="-ml-1.5 inline-flex min-h-11 items-center gap-1 text-16"
      >
        <Icon name="back" size={20} />
        전략 비교
      </Link>
      <Suspense fallback={<Loading />}>
        {params.then(({ strategy }) => {
          const upper = strategy.toUpperCase();
          if (!isStrategy(upper)) notFound();
          return (
            <>
              <h1 className="sr-only">{upper} 해마다 수익</h1>
              <Tabs current={upper} />
              <Suspense fallback={<Loading />}>
                <Years strategy={upper} />
              </Suspense>
            </>
          );
        })}
      </Suspense>
    </Screen>
  );
}
