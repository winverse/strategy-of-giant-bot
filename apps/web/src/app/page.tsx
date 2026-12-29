import Link from 'next/link';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Footnote, Loading, Screen } from '@/components/screen';
import { StrategyCompare } from '@/components/StrategyCompare';
import {
  benchmarkName,
  getBenchmark,
  getPortfolio,
  type Portfolio,
  strategies,
} from '@/lib/api';
import { compareTracks, startIndexes } from '@/lib/compare';

// The series reaches further back, for the yearly screen
const lastFiveYears = ({ series, trailing }: Portfolio) => {
  const from = trailing.fiveYears?.from ?? '';
  return series.filter(({ date }) => date >= from);
};

// A ranking with a strategy missing would mislead, so one failure stops the page
async function Home() {
  const [benchmark, ...entries] = await Promise.all([
    getBenchmark(),
    ...strategies.map(async (strategy) => ({
      strategy,
      result: await getPortfolio(strategy),
    })),
  ]);
  const failed = [
    ...entries.flatMap(({ strategy, result }) =>
      result.ok ? [] : [`${strategy}: ${result.message}`],
    ),
    ...(benchmark.ok ? [] : [`${benchmarkName}: ${benchmark.message}`]),
  ];
  if (!benchmark.ok || failed.length > 0)
    return <ErrorNote message={failed.join(' ')} />;

  // Only the days every line has are kept, so the strategies set the start
  const comparison = compareTracks([
    ...entries.flatMap(({ strategy, result }) =>
      result.ok ? [{ name: strategy, points: lastFiveYears(result.data) }] : [],
    ),
    { name: benchmarkName, points: benchmark.data.series },
  ]);
  if (startIndexes(comparison.dates).length < 2) {
    return <ErrorNote message="비교하려면 가격이 1년 넘게 있어야 해요." />;
  }

  return (
    <>
      <StrategyCompare comparison={comparison} />
      <Footnote
        asOf={comparison.dates[comparison.dates.length - 1]}
        simulated
      />
    </>
  );
}

export default function Page() {
  return (
    <Screen>
      <div className="flex items-center justify-between text-16">
        <p className="font-bold">전략 비교</p>
        <Link
          href="/month"
          className="flex min-h-11 items-center underline decoration-axis underline-offset-4"
        >
          이번 달 종목
        </Link>
      </div>
      <Suspense fallback={<Loading />}>
        <Home />
      </Suspense>
    </Screen>
  );
}
