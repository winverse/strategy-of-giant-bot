import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { strategyOrder } from '@/components/marks';
import { Footnote, Loading, Screen } from '@/components/screen';
import { type Allocation, getAllocation } from '@/lib/api';
import { formatDate, formatRatio } from '@/lib/format';
import {
  nextMonth,
  type Side,
  sideLabel,
  sideShares,
  toParts,
} from '@/lib/month';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: '이번 달 종목' };

// Offense is filled and defense is hollow, in the bar and in its label
const sideMark: Record<Side, string> = {
  offense: 'bg-ink border-ink',
  defense: 'bg-panel border-sub',
};

async function Month() {
  const results = await Promise.all(strategyOrder.map(getAllocation));
  const failed = results.flatMap((result, i) =>
    result.ok ? [] : [`${strategyOrder[i]}: ${result.message}`],
  );
  if (failed.length > 0) return <ErrorNote message={failed.join(' ')} />;

  const allocations = results.flatMap((result) =>
    result.ok ? [result.data] : [],
  );
  const baseDates = new Set(allocations.map(({ baseDate }) => baseDate));
  const [baseDate] = baseDates;
  const sameDate = baseDates.size === 1;

  return (
    <>
      <div className="mt-3 mb-4 flex items-center justify-between">
        <h1 className="text-24 font-bold leading-[32px] tracking-snug">
          {sameDate && baseDate ? `${nextMonth(baseDate)}월` : '이번 달'}
        </h1>
        <p aria-hidden="true" className="flex gap-3 text-16">
          {(['offense', 'defense'] as const).map((side) => (
            <span key={side} className="flex items-center gap-1.5">
              <span className={cn('size-3 border', sideMark[side])} />
              {sideLabel[side]}
            </span>
          ))}
        </p>
      </div>
      {allocations.map((allocation) => (
        <StrategyMonth
          key={allocation.strategy}
          allocation={allocation}
          dated={!sameDate}
        />
      ))}
      <Footnote asOf={sameDate ? baseDate : null} />
    </>
  );
}

function StrategyMonth({
  allocation,
  dated,
}: {
  allocation: Allocation;
  dated: boolean;
}) {
  const { strategy, baseDate } = allocation;
  const parts = toParts(allocation);
  const sides = sideShares(parts);

  return (
    <section aria-label={strategy} className="border-t border-line pt-3 pb-5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-18 font-bold">
          <Link
            href={`/strategy/${strategy}`}
            className="flex min-h-11 min-w-11 items-center underline decoration-axis underline-offset-4"
          >
            {strategy}
          </Link>
        </h2>
        {sides.length > 1 && (
          <p className="text-16">
            {sides
              .map(({ side, ratio }) => `${sideLabel[side]} ${ratio}%`)
              .join(' · ')}
          </p>
        )}
      </div>
      <ul className="flex gap-0.5">
        {parts.map(({ name, description, ratio, side }) => (
          <li
            key={`${side}-${name}`}
            className="min-w-11"
            style={{ flex: `${ratio} 1 0` }}
          >
            <Link
              href={`/ticker/${name}`}
              className={cn(
                'flex h-12 items-center justify-center border text-16 underline underline-offset-4',
                sideMark[side],
                side === 'offense' && 'text-panel',
              )}
            >
              {name}
              <span className="sr-only">
                {' '}
                {description} {sideLabel[side]} {formatRatio(ratio)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {dated && baseDate && (
        <p className="text-14 text-sub">{formatDate(baseDate)} 기준</p>
      )}
    </section>
  );
}

export default function Page() {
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
        <Month />
      </Suspense>
    </Screen>
  );
}
