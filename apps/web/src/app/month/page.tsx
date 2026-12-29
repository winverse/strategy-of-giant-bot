import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { Credit, footnote, Loading, Screen } from '@/components/screen';
import { type Allocation, getAllocation, type Strategy } from '@/lib/api';
import { formatDate, formatRatio } from '@/lib/format';
import {
  monthHeadline,
  monthReason,
  nextMonth,
  type Side,
  sideLabel,
  sideShares,
  toParts,
} from '@/lib/month';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: '이번 달 종목' };

// The same order as the home screen
const order: Strategy[] = ['HAA', 'DAA', 'VAA'];

// Offense is filled and defense is hollow, in the bar and in its label
const sideMark: Record<Side, string> = {
  offense: 'bg-ink border-ink',
  defense: 'bg-panel border-sub',
};

async function Month() {
  const results = await Promise.all(order.map(getAllocation));
  const failed = results.flatMap((result, i) =>
    result.ok ? [] : [`${order[i]}: ${result.message}`],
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
      <h1 className="mt-5 text-24 font-bold leading-[32px] tracking-snug">
        {monthHeadline(allocations)}
      </h1>
      <p className="mt-1 mb-6 text-16 text-sub">
        {sameDate && baseDate
          ? `${formatDate(baseDate)} 종가로 정했고, ${nextMonth(baseDate)}월 말에 다시 정합니다`
          : '전략마다 정한 날이 다릅니다'}
      </p>
      {allocations.map((allocation) => (
        <StrategyMonth
          key={allocation.strategy}
          allocation={allocation}
          dated={!sameDate}
        />
      ))}
      <p className={cn(footnote, 'mt-0 pt-5 border-t border-line')}>
        규칙대로 계산한 구성이며 투자 권유가 아닙니다.
        <br />
        <Credit />
      </p>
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
    <section aria-label={strategy} className="border-t border-line pt-3 pb-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-18 font-bold">
          <Link
            href={`/strategy/${strategy}`}
            className="flex min-h-11 min-w-11 items-center underline decoration-axis underline-offset-4"
          >
            {strategy}
          </Link>
        </h2>
        <p className="flex gap-3 text-16">
          {sides.map(({ side, ratio }) => (
            <span key={side} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn('size-3 border', sideMark[side])}
              />
              {sideLabel[side]} {ratio}%
            </span>
          ))}
        </p>
      </div>
      <div aria-hidden="true" className="flex h-4 gap-0.5">
        {parts.map(({ name, ratio, side }) => (
          <span
            key={`${side}-${name}`}
            className={cn('border', sideMark[side])}
            style={{ flex: `${ratio} 1 0` }}
          />
        ))}
      </div>
      <ul className="mt-1 grid grid-cols-2 gap-x-3">
        {parts.map(({ name, description, ratio, side }) => (
          <li
            key={`${side}-${name}`}
            className={cn(parts.length === 1 && 'col-span-2')}
          >
            <Link
              href={`/ticker/${name}`}
              className="flex min-h-11 flex-wrap items-center gap-x-2 py-1 text-16 leading-[20px]"
            >
              {sides.length > 1 && (
                <span
                  aria-hidden="true"
                  className={cn('size-3 border', sideMark[side])}
                />
              )}
              <span className="font-bold underline decoration-axis underline-offset-4">
                {name}
              </span>
              <span>{description}</span>
              <span className="sr-only">
                {sideLabel[side]} {formatRatio(ratio)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-16 text-sub">
        {dated && baseDate && `${formatDate(baseDate)} 종가 기준. `}
        {monthReason(allocation)}
      </p>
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
