import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { StrategyCompare } from '@/components/StrategyCompare';
import { getPortfolio, strategies } from '@/lib/api';
import { compareTracks, startIndexes } from '@/lib/compare';
import { formatDate } from '@/lib/format';

const footnote = 'mt-5 text-14 text-sub';

// A ranking of two out of three would mislead, so one failure stops the page
async function Home() {
  const entries = await Promise.all(
    strategies.map(async (strategy) => ({
      strategy,
      result: await getPortfolio(strategy),
    })),
  );
  const failed = entries.flatMap(({ strategy, result }) =>
    result.ok ? [] : [`${strategy}: ${result.message}`],
  );
  if (failed.length > 0) return <ErrorNote message={failed.join(' ')} />;

  const comparison = compareTracks(
    entries.flatMap(({ strategy, result }) =>
      result.ok ? [{ strategy, points: result.data.series }] : [],
    ),
  );
  if (startIndexes(comparison.dates).length < 2) {
    return <ErrorNote message="비교하려면 가격이 1년 넘게 있어야 해요." />;
  }

  return (
    <>
      <StrategyCompare comparison={comparison} />
      <p className={footnote}>
        수수료, 세금, 체결 오차는 계산에 넣지 않았습니다.
        <br />
        {formatDate(comparison.dates[comparison.dates.length - 1], true)} 기준.
        데이터:{' '}
        <a
          href="https://equibles.com"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-3"
        >
          Equibles
        </a>
      </p>
    </>
  );
}

function Loading() {
  return (
    <p role="status" className="py-16 text-16 text-sub">
      가격을 불러오는 중입니다. 하루 첫 요청은 20초쯤 걸릴 수 있습니다.
    </p>
  );
}

export default function Page() {
  return (
    <div className="min-h-dvh bg-panel">
      <main className="mx-auto max-w-160 px-5 pt-3 pb-12">
        <p className="flex min-h-11 items-center text-16 font-bold">
          전략 비교
        </p>
        <Suspense fallback={<Loading />}>
          <Home />
        </Suspense>
      </main>
    </div>
  );
}
