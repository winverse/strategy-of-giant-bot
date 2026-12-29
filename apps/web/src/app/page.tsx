import Link from 'next/link';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/Skeleton';
import { portfolioRule, StrategyReturns } from '@/components/StrategyReturns';
import { type TickerRow, TickerList } from '@/components/TickerList';
import { AppBar, caption, Footer, Panel, page, Tag } from '@/components/ui';
import {
  getOverview,
  type Overview,
  type Strategy,
  strategies,
} from '@/lib/api';
import { formatDate, formatRatio } from '@/lib/format';
import { modeLabel } from '@/lib/labels';
import { mostCommon } from '@/lib/latest';

const homeGrid =
  'grid gap-3 md:gap-5 grid-cols-1 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] items-start';

// Fetched on the Next server for each request; a strategy that fails shows
// its own error and the rest still render
async function Home() {
  const entries = await Promise.all(
    strategies.map(async (strategy) => ({
      strategy,
      result: await getOverview(strategy),
    })),
  );
  const loaded = entries.flatMap(({ strategy, result }) =>
    result.ok ? [{ strategy, data: result.data }] : [],
  );
  const baseDate = loaded[0]?.data.allocation.baseDate;

  const rows = new Map<string, TickerRow>();
  for (const { strategy, data } of loaded) {
    for (const ticker of data.performance.tickers) {
      const row = rows.get(ticker.name) ?? {
        name: ticker.name,
        description: ticker.description,
        close: ticker.latest.close,
        change: ticker.latest.change,
        date: ticker.latest.date,
        strategies: [],
        held: {},
      };
      row.strategies.push(strategy);
      const held = data.allocation.holdings.find(
        ({ name }) => name === ticker.name,
      );
      if (held) row.held[strategy] = held.ratio;
      rows.set(ticker.name, row);
    }
  }
  const tickerRows = [...rows.values()].sort(
    (a, b) =>
      Number(Object.keys(b.held).length > 0) -
      Number(Object.keys(a.held).length > 0),
  );
  const latestDate = mostCommon(tickerRows.map(({ date }) => date));

  return (
    <div className={homeGrid}>
      <div className="lg:sticky lg:top-18">
        <Panel
          title="이번 달 전략"
          note={
            baseDate
              ? `${formatDate(baseDate, true)} 월말 종가로 고른 배분이에요`
              : undefined
          }
        >
          <ul className="flex flex-col gap-3">
            {entries.map(({ strategy, result }) => (
              <li key={strategy}>
                {result.ok ? (
                  <StrategyRow strategy={strategy} data={result.data} />
                ) : (
                  <ErrorNote message={`${strategy}: ${result.message}`} />
                )}
              </li>
            ))}
          </ul>
          <p className={caption}>{portfolioRule}</p>
        </Panel>
      </div>
      <Panel title="종목">
        <TickerList rows={tickerRows} date={latestDate} />
      </Panel>
    </div>
  );
}

function StrategyRow({
  strategy,
  data,
}: {
  strategy: Strategy;
  data: Overview;
}) {
  const { allocation, portfolio } = data;
  return (
    <Link
      href={`/strategy/${strategy}`}
      className="flex flex-col gap-3 p-4 md:p-5 rounded-row bg-panel-soft border border-line transition-colors duration-120 ease-out hover:bg-page"
    >
      <span className="flex items-center gap-2">
        <span className="text-20 font-extrabold tracking-tight">
          {strategy}
        </span>
        <Tag strong>{modeLabel[allocation.mode]}</Tag>
        <span className="flex-1 min-w-0 text-14 font-semibold truncate">
          {allocation.holdings
            .map(({ name, ratio }) => `${name} ${formatRatio(ratio)}`)
            .join(' · ')}
        </span>
        <span className="text-sub">
          <Icon name="next" size={18} />
        </span>
      </span>
      <StrategyReturns portfolio={portfolio} />
      <span className="text-12 text-sub">
        모의 수익률
        {portfolio.asOf ? ` · ${formatDate(portfolio.asOf)} 종가까지` : ''}
      </span>
    </Link>
  );
}

export default function Page() {
  return (
    <>
      <AppBar title="거인의 전략" />
      <main className={page}>
        <Suspense fallback={<Skeleton />}>
          <Home />
        </Suspense>
        <Footer />
      </main>
    </>
  );
}
