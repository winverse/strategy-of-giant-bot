import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { strategyOrder } from '@/components/marks';
import { Footnote, Loading, Screen } from '@/components/screen';
import { type Rival, StrategyChart } from '@/components/StrategyChart';
import {
  benchmarkName,
  getBenchmark,
  getPortfolio,
  isStrategy,
  type Strategy,
} from '@/lib/api';
import { onDays } from '@/lib/period';

export const generateMetadata = async ({
  params,
}: PageProps<'/strategy/[strategy]'>): Promise<Metadata> => ({
  title: `${(await params).strategy.toUpperCase()} 수익`,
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
          {strategy}
        </Link>
      ))}
    </nav>
  );
}

async function Chart({ strategy }: { strategy: Strategy }) {
  const [result, benchmark, ...entries] = await Promise.all([
    getPortfolio(strategy),
    getBenchmark(),
    ...strategyOrder
      .filter((name) => name !== strategy)
      .map(async (name) => ({ name, result: await getPortfolio(name) })),
  ]);
  if (!result.ok) return <ErrorNote message={result.message} />;
  const { series, asOf } = result.data;
  if (series.length < 2) {
    return <ErrorNote message="그릴 가격이 아직 없어요." />;
  }

  // One that failed or lacks a day is left out: this strategy still shows
  const rivals: Rival[] = [
    ...entries.map(({ name, result }) => ({
      name,
      points: result.ok ? result.data.series : [],
    })),
    {
      name: benchmarkName as typeof benchmarkName,
      points: benchmark.ok ? benchmark.data.series : [],
    },
  ].flatMap(({ name, points }): Rival[] => {
    const own = onDays(points, series);
    return own ? [{ name, points: own }] : [];
  });

  return (
    <>
      <StrategyChart
        key={strategy}
        strategy={strategy}
        points={series}
        rivals={rivals}
      />
      <Footnote asOf={asOf} simulated />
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
              <h1 className="sr-only">{upper} 수익</h1>
              <Tabs current={upper} />
              <Suspense fallback={<Loading />}>
                <Chart strategy={upper} />
              </Suspense>
            </>
          );
        })}
      </Suspense>
    </Screen>
  );
}
