'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { useState } from 'react';
import {
  dashes,
  LineSample,
  spreadLabels,
  strokeOf,
  weekly,
} from '@/components/marks';
import type { Strategy } from '@/lib/api';
import { formatPercent, formatSigned } from '@/lib/format';
import { cn } from '@/lib/utils';
import { shareBeforePublished, type YearResult } from '@/lib/years';

export type StrategyYearly = { strategy: Strategy; years: YearResult[] };
type Line = { strategy: Strategy; result: YearResult };

// The plot, then a strip for the drop's figure, then the months
const plotHeight = 208;
const dropHeight = 24;
const barsHeight = 132;
const labelHeight = 48;

export function StrategyYears({
  strategy,
  all,
}: {
  strategy: Strategy;
  all: StrategyYearly[];
}) {
  const years = all.find((each) => each.strategy === strategy)?.years ?? [];
  const [picked, setPicked] = useState(
    (years.findLast(({ finished }) => finished) ?? years[years.length - 1])
      .year,
  );
  const lines = all.flatMap((each) =>
    each.years
      .filter(({ year }) => year === picked)
      .map((result) => ({ strategy: each.strategy, result })),
  );

  return (
    <>
      <YearLines strategy={strategy} year={picked} lines={lines} />
      <YearBars
        strategy={strategy}
        years={years}
        // One scale for all three, so a bar keeps its length across them
        returns={all.flatMap((each) => each.years.map((year) => year.return))}
        picked={picked}
        onPick={setPicked}
      />
    </>
  );
}

function YearLines({
  strategy,
  year,
  lines,
}: {
  strategy: Strategy;
  year: number;
  lines: Line[];
}) {
  const values = lines.flatMap(({ result }) =>
    result.points.map(({ value }) => value),
  );
  const high = Math.max(...values);
  const low = Math.min(...values);
  const early = shareBeforePublished(strategy, year);
  // The label for the time before publication stays clear of the lines
  const top = early > 0 ? 28 : 8;
  const y = (value: number) =>
    top + ((high - value) / (high - low || 1)) * (plotHeight - top - 4);
  const own = lines.find((line) => line.strategy === strategy)?.result;
  const ranked = lines.toSorted((a, b) => b.result.return - a.result.return);
  const tops = spreadLabels(
    ranked.map(({ result }) => y(result.return) - 12),
    labelHeight,
    plotHeight + 12,
  );
  if (!own) return null;

  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)_88px] gap-x-3">
      <p aria-live="polite" className="sr-only">
        {year}년{early > 0 && ` ${strategy} 발표 전 ${early * 12}개월 포함`},{' '}
        {ranked
          .map(
            (line) => `${line.strategy} ${formatPercent(line.result.return)}`,
          )
          .join(', ')}
        , {strategy} 최대 낙폭 {formatPercent(own.drawdown)}
      </p>
      <div
        className="relative"
        style={{ height: plotHeight + dropHeight + 24 }}
      >
        <span
          aria-hidden="true"
          className="absolute left-0 top-0 bg-page"
          style={{ width: `${early * 100}%`, height: plotHeight }}
        />
        {early > 0 && (
          <span className="absolute left-1.5 top-1 text-14 text-sub whitespace-nowrap">
            발표 전
          </span>
        )}
        <svg
          aria-hidden="true"
          viewBox={`0 0 1 ${plotHeight}`}
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-0 w-full overflow-visible"
          style={{ height: plotHeight }}
        >
          <line
            x1={0}
            x2={1}
            y1={y(0)}
            y2={y(0)}
            stroke="var(--color-axis)"
            vectorEffect="non-scaling-stroke"
          />
          {own.drawdown < 0 && (
            <g stroke="var(--color-down-mark)" strokeWidth={1.5}>
              <line
                x1={own.peak.at}
                x2={own.low.at}
                y1={y(own.peak.value)}
                y2={y(own.peak.value)}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={own.low.at}
                x2={own.low.at}
                y1={y(own.peak.value)}
                y2={plotHeight + 4}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )}
          {lines
            // Its own line is drawn last, on top
            .toSorted(
              (a, b) =>
                Number(a.strategy === strategy) -
                Number(b.strategy === strategy),
            )
            .map(({ strategy: each, result }) => (
              <path
                key={each}
                d={yearPath(result)
                  .map((i, n) => {
                    const { at, value } = result.points[i];
                    return `${n ? 'L' : 'M'}${at.toFixed(4)} ${y(value).toFixed(1)}`;
                  })
                  .join('')}
                fill="none"
                stroke={strokeOf(each === strategy)}
                strokeWidth={each === strategy ? 2.5 : 1.5}
                strokeDasharray={dashes[each]}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
        </svg>
        {own.drawdown < 0 && (
          <span
            aria-hidden="true"
            className={cn(
              'absolute px-0.5 text-14 leading-[18px] text-down-text whitespace-nowrap',
              own.low.at > 0.5 ? '-translate-x-full' : 'translate-x-1',
            )}
            style={{
              left: `${own.low.at * 100}%`,
              top: plotHeight + 3,
            }}
          >
            {formatPercent(own.drawdown)}
          </span>
        )}
        {[1, 4, 7, 10].map((month) => (
          <span
            key={month}
            className="absolute bottom-0 text-14 text-sub"
            style={{ left: `${((month - 1) / 12) * 100}%` }}
          >
            {month}월
          </span>
        ))}
      </div>
      <ul className="relative">
        {ranked.map(({ strategy: each, result }, i) => (
          <li
            key={each}
            className={cn('absolute', each === strategy && 'font-bold')}
            style={{ top: tops[i] }}
          >
            <span className="flex items-center gap-1.5 text-16 leading-[22px]">
              <LineSample strategy={each} strong={each === strategy} />
              {each}
            </span>
            <span className="block text-18 leading-[22px] whitespace-nowrap">
              {formatPercent(result.return)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The bracket meets the line only if its two ends are on it
const yearPath = ({ points, peak, low }: YearResult) =>
  [
    ...new Set([
      ...weekly(points.map(({ value }) => value)),
      points.indexOf(peak),
      points.indexOf(low),
    ]),
  ].toSorted((a, b) => a - b);

function YearBars({
  strategy,
  years,
  returns,
  picked,
  onPick,
}: {
  strategy: Strategy;
  years: YearResult[];
  returns: number[];
  picked: number;
  onPick: (year: number) => void;
}) {
  const high = Math.max(0, ...returns);
  const low = Math.min(0, ...returns);
  // Room for a figure above the tallest bar and below the deepest
  const scale = (barsHeight - 48) / (high - low || 1);
  const zero = 24 + high * scale;

  return (
    <ToggleGroup
      aria-label="연도"
      value={[String(picked)]}
      // Pressing the current year would clear it: keep it instead
      onValueChange={([next]) => next && onPick(Number(next))}
      className="mt-6 flex border-t border-line pt-5"
    >
      {years.map(({ year, return: result, finished }) => {
        // A hollow bar needs 4px to show both its edges
        const height =
          result === 0
            ? 0
            : Math.max(finished ? 2 : 4, Math.abs(result) * scale);
        const early = shareBeforePublished(strategy, year);
        const down = result < 0;
        return (
          <Toggle
            key={year}
            value={String(year)}
            aria-label={`${year}년 ${formatPercent(result)}${finished ? '' : ', 진행 중'}`}
            className="group min-w-0 flex-1 text-14 text-sub data-pressed:font-bold data-pressed:text-ink"
          >
            <span className="relative block" style={{ height: barsHeight }}>
              {early === 1 && <span className="absolute inset-0 bg-page" />}
              {height > 0 && (
                <span
                  className={cn(
                    'absolute inset-x-[22%]',
                    down ? 'border-down-mark' : 'border-up-mark',
                    finished
                      ? down
                        ? 'bg-down-mark'
                        : 'bg-up-mark'
                      : 'border-2 bg-panel',
                  )}
                  style={{ top: down ? zero : zero - height, height }}
                />
              )}
              <span
                className="absolute inset-x-0 h-px bg-sub"
                style={{ top: zero }}
              />
              <span
                className="absolute inset-x-0 text-center leading-[20px]"
                style={{ top: down ? zero + height + 2 : zero - height - 22 }}
              >
                {formatSigned(result, 1)}
              </span>
            </span>
            <span className="grid h-11 place-items-center">
              <span className="border-b-2 border-transparent px-1 text-16 group-data-pressed:border-ink">
                {year}
              </span>
            </span>
          </Toggle>
        );
      })}
    </ToggleGroup>
  );
}
