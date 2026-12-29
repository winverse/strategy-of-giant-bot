'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { type KeyboardEvent, type PointerEvent, useState } from 'react';
import type { PortfolioPoint, Strategy } from '@/lib/api';
import { formatPercent, formatSigned } from '@/lib/format';
import {
  monthsBack,
  type Period,
  publishedAt,
  returnOver,
  thin,
  type YearReturn,
  yearReturns,
} from '@/lib/period';
import { cn } from '@/lib/utils';

const spans = [
  { label: '1개월', months: 1 },
  { label: '3개월', months: 3 },
  { label: '1년', months: 12 },
  { label: '3년', months: 36 },
  { label: '5년', months: 60 },
];
const whole = '전체';

const chartHeight = 260;
// Room for the highest and lowest labels
const inset = 32;

const formatDay = (date: string) => date.replaceAll('-', '.');

const textTone = (value: number) =>
  value > 0 ? 'text-up-text' : value < 0 ? 'text-down-text' : 'text-ink';

export function StrategyChart({
  strategy,
  points,
}: {
  strategy: Strategy;
  points: PortfolioPoint[];
}) {
  const last = points.length - 1;
  const years = yearReturns(strategy, points);
  const periods = new Map<string, Period>([
    ...spans.flatMap(({ label, months }): [string, Period][] => {
      const period = monthsBack(points, months);
      return period ? [[label, period]] : [];
    }),
    [whole, { from: 0, to: last }],
    ...years.map(({ year, period }): [string, Period] => [
      String(year),
      period,
    ]),
  ]);
  const [picked, setPicked] = useState(periods.has('5년') ? '5년' : whole);
  const [touched, setTouched] = useState<number | null>(null);

  const period = periods.get(picked) ?? { from: 0, to: last };
  const published = publishedAt(strategy, points);
  const shown = touched ?? period.to;
  const value = returnOver(points, period.from, shown);
  const pick = (next: string) => {
    setPicked(next);
    setTouched(null);
  };

  return (
    <>
      <div aria-live="polite" className="mt-6">
        <p
          className={cn(
            'text-32 font-bold leading-[40px] tracking-tight',
            textTone(value),
          )}
        >
          {formatPercent(value)}
        </p>
        <p className="text-16 text-sub">
          {touched !== null
            ? formatDay(points[touched].date)
            : /^\d{4}$/.test(picked)
              ? `${picked}년`
              : picked === whole
                ? `${formatDay(points[0].date)}부터`
                : `${picked} 전보다`}
          {touched === null && period.from + 1 < published && ' · 발표 전 포함'}
        </p>
      </div>
      <Line
        points={points}
        period={period}
        published={published}
        touched={touched}
        onTouch={setTouched}
      />
      <ToggleGroup
        aria-label="기간"
        value={[picked]}
        // Pressing the current choice would clear it: keep it instead
        onValueChange={([next]) => next && pick(next)}
        className="mt-2 flex"
      >
        {[...spans.map(({ label }) => label), whole]
          .filter((label) => periods.has(label))
          .map((label) => (
            <Toggle
              key={label}
              value={label}
              className="h-11 min-w-0 flex-1 rounded-button text-14 text-sub whitespace-nowrap data-pressed:bg-page data-pressed:font-bold data-pressed:text-ink"
            >
              {label}
            </Toggle>
          ))}
      </ToggleGroup>
      {years.length > 0 && (
        <Years years={years} picked={picked} onPick={pick} />
      )}
    </>
  );
}

function Line({
  points,
  period,
  published,
  touched,
  onTouch,
}: {
  points: PortfolioPoint[];
  period: Period;
  published: number;
  touched: number | null;
  onTouch: (index: number | null) => void;
}) {
  const { from, to } = period;
  const { high, low, kept: thinned } = thin(points, period, 160);
  // The day being read is on the line, even one the drawing would skip
  const kept =
    touched === null || thinned.includes(touched)
      ? thinned
      : [...thinned, touched].toSorted((a, b) => a - b);
  const base = points[from].value;
  const top = points[high].value;
  const range = top - points[low].value || 1;
  const x = (i: number) => ((i - from) / (to - from || 1)) * 100;
  const y = (value: number) =>
    inset + ((top - value) / range) * (chartHeight - inset * 2);
  const path = (indexes: number[]) =>
    indexes
      .map(
        (i, n) =>
          `${n ? 'L' : 'M'}${x(i).toFixed(2)} ${y(points[i].value).toFixed(1)}`,
      )
      .join('');
  const colorAt = (i: number) =>
    returnOver(points, from, i) < 0
      ? 'var(--color-down-mark)'
      : 'var(--color-up-mark)';
  const color = colorAt(to);
  // Before the strategy was published the line is grey
  const split = Math.min(Math.max(published, from), to);
  const early = kept.filter((i) => i < split);
  const real = kept.filter((i) => i > split);
  const end = touched ?? to;

  const nearest = ({ clientX, currentTarget }: PointerEvent<HTMLElement>) => {
    const box = currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    onTouch(from + Math.round(share * (to - from)));
  };
  const step = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowLeft: end - 1,
      ArrowDown: end - 1,
      ArrowRight: end + 1,
      ArrowUp: end + 1,
      PageDown: end - 21,
      PageUp: end + 21,
      Home: from,
      End: to,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onTouch(Math.min(to, Math.max(from, next)));
  };

  return (
    <div className="-mx-5 mt-2">
      <p id="extremes" className="sr-only">
        최고 {formatDay(points[high].date)}{' '}
        {formatPercent(returnOver(points, from, high))}, 최저{' '}
        {formatDay(points[low].date)}{' '}
        {formatPercent(returnOver(points, from, low))}
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="날짜"
        aria-valuemin={0}
        aria-valuemax={to - from}
        aria-valuenow={end - from}
        aria-valuetext={`${formatDay(points[end].date)} ${formatPercent(returnOver(points, from, end))}${end < split ? ', 발표 전' : ''}`}
        aria-describedby="extremes"
        className="relative mr-3 cursor-crosshair touch-pan-y select-none focus-visible:outline-offset-[-2px]"
        style={{ height: chartHeight }}
        // A finger may be about to scroll the page: wait until it moves
        onPointerDown={(event) =>
          event.pointerType === 'mouse' && nearest(event)
        }
        onPointerMove={nearest}
        onPointerLeave={() => onTouch(null)}
        onPointerCancel={() => onTouch(null)}
        onPointerUp={({ pointerType }) =>
          pointerType !== 'mouse' && onTouch(null)
        }
        onKeyDown={step}
        onBlur={() => onTouch(null)}
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 100 ${chartHeight}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line
            x1={0}
            x2={100}
            y1={y(base)}
            y2={y(base)}
            stroke="var(--color-axis)"
            strokeWidth={1}
            strokeDasharray="2 4"
            vectorEffect="non-scaling-stroke"
          />
          {early.length > 0 && (
            <path
              d={path([...early, split])}
              stroke="var(--color-early)"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {split < to && (
            <path
              d={path([split, ...real])}
              stroke={color}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {split > from && !(high < split) && touched === null && (
          <span
            aria-hidden="true"
            className="absolute px-2 text-14 leading-[20px] text-sub"
            // Above the grey line, clear of the lowest label under it
            style={{
              left: `${Math.max(0, x(split) / 2 - 8)}%`,
              top: Math.max(
                0,
                Math.min(...early.map((i) => y(points[i].value))) - 26,
              ),
            }}
          >
            발표 전
          </span>
        )}
        {touched === null && (
          <>
            <Extreme
              name="최고"
              at={x(high)}
              top={y(top) - 26}
              value={returnOver(points, from, high)}
            />
            <Extreme
              name="최저"
              at={x(low)}
              top={y(points[low].value) + 5}
              value={returnOver(points, from, low)}
            />
          </>
        )}
        {touched !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-early"
            style={{ left: `${x(touched)}%` }}
          />
        )}
        <span
          aria-hidden="true"
          className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-panel"
          style={{
            left: `${x(end)}%`,
            top: y(points[end].value),
            boxSizing: 'content-box',
            background: end < split ? 'var(--color-early)' : colorAt(end),
          }}
        />
      </div>
    </div>
  );
}

// Named at the point itself, kept inside the screen near either edge
function Extreme({
  name,
  at,
  top,
  value,
}: {
  name: string;
  at: number;
  top: number;
  value: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute px-2 text-14 leading-[20px] text-sub whitespace-nowrap',
        at > 80 ? '-translate-x-full' : at > 20 && '-translate-x-1/2',
      )}
      style={{ left: `${at}%`, top }}
    >
      {name} {formatPercent(value)}
    </span>
  );
}

const barsHeight = 120;

function Years({
  years,
  picked,
  onPick,
}: {
  years: YearReturn[];
  picked: string;
  onPick: (year: string) => void;
}) {
  const returns = years.map((each) => each.return);
  const high = Math.max(0, ...returns);
  const low = Math.min(0, ...returns);
  // Room for a figure above the tallest bar and below the deepest
  const scale = (barsHeight - 48) / (high - low || 1);
  const zero = 24 + high * scale;

  return (
    <ToggleGroup
      aria-label="연도"
      value={[picked]}
      onValueChange={([next]) => next && onPick(next)}
      className="mt-8 flex"
    >
      {years.map(({ year, return: result, finished, early }) => {
        const height =
          result === 0
            ? 0
            : Math.max(finished ? 2 : 4, Math.abs(result) * scale);
        const down = result < 0;
        return (
          <Toggle
            key={year}
            value={String(year)}
            aria-label={`${year}년 ${formatPercent(result)}${finished ? '' : ', 진행 중'}${early ? ', 발표 전' : ''}`}
            className="group min-w-0 flex-1 rounded-button text-14 text-sub data-pressed:bg-page data-pressed:font-bold data-pressed:text-ink"
          >
            <span className="relative block" style={{ height: barsHeight }}>
              <span
                className={cn(
                  'absolute inset-x-[26%] rounded-cell',
                  early
                    ? 'border-early bg-early'
                    : down
                      ? 'border-down-mark bg-down-mark'
                      : 'border-up-mark bg-up-mark',
                  !finished && 'border-2 bg-panel',
                )}
                style={{ top: down ? zero : zero - height, height }}
              />
              <span
                className="absolute inset-x-0 text-center leading-[20px]"
                style={{ top: down ? zero + height + 2 : zero - height - 22 }}
              >
                {formatSigned(result, 1)}
              </span>
            </span>
            <span className="grid h-10 place-items-center">{year}</span>
          </Toggle>
        );
      })}
    </ToggleGroup>
  );
}
