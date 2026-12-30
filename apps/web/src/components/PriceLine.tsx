'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type SVGProps,
  useRef,
} from 'react';
import type { PortfolioPoint } from '@/lib/api';
import {
  daysBack,
  monthsBack,
  type Period,
  returnOver,
  thin,
  yearToDate,
} from '@/lib/period';

type Find = (points: PortfolioPoint[]) => Period | undefined;

const week = '5일';
const thisYear = '올해';
const whole = '최대';

// The periods and the order Google Finance uses, without its single day: there
// is one close a day
const spans: [string, Find][] = [
  [week, (points) => daysBack(points, 5)],
  ['1개월', (points) => monthsBack(points, 1)],
  ['6개월', (points) => monthsBack(points, 6)],
  [thisYear, yearToDate],
  ['1년', (points) => monthsBack(points, 12)],
  ['5년', (points) => monthsBack(points, 60)],
  [whole, (points) => ({ from: 0, to: points.length - 1 })],
];

const chartHeight = 260;
// Room for the highest and lowest labels
const inset = 32;

export const formatDay = (date: string) => date.replaceAll('-', '.');

// Each period the prices reach back to, by its name on the screen
export const periodsOf = (points: PortfolioPoint[]): [string, Period][] =>
  spans.flatMap(([label, find]): [string, Period][] => {
    const period = find(points);
    return period ? [[label, period]] : [];
  });

export const firstPick = (periods: Map<string, Period>) =>
  periods.has('5년') ? '5년' : whole;

// What a picked period or year is measured from, in words
export const sinceWhen = (picked: string, points: PortfolioPoint[]) => {
  if (picked === whole) return `${formatDay(points[0].date)}부터`;
  if (picked === week) return '5거래일 전보다';
  // Named by its number, true even before the new year's first close
  if (picked === thisYear) return `${points.at(-1)?.date.slice(0, 4)}년`;
  return /^\d{4}$/.test(picked) ? `${picked}년` : `${picked} 전보다`;
};

export function PeriodPicker({
  periods,
  picked,
  onPick,
}: {
  periods: Map<string, Period>;
  picked: string;
  onPick: (label: string) => void;
}) {
  return (
    <ToggleGroup
      aria-label="기간"
      value={[picked]}
      // Pressing the current choice would clear it: keep it instead
      onValueChange={([next]) => next && onPick(next)}
      // Seven targets of 44px need the page's margins on the narrowest phones
      className="mt-2 flex max-[359px]:-mx-4"
    >
      {spans
        .map(([label]) => label)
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
  );
}

export type Other = {
  name: string;
  points: PortfolioPoint[];
  stroke: SVGProps<SVGPathElement>;
};

// A price or a value over one period, as wide as the screen. `format` says a day's
// figure in words; `children` sit under the line on the same days.
export function Line({
  points,
  period,
  published = 0,
  touched,
  onTouch,
  format,
  spoken,
  others = [],
  children,
}: {
  points: PortfolioPoint[];
  period: Period;
  // Before this day the line is grey
  published?: number;
  touched: number | null;
  onTouch: (index: number | null) => void;
  format: (index: number) => string;
  // What else to say about the day being read
  spoken?: string;
  // Lines to compare with, on the same days, all starting where this one does
  others?: Other[];
  children?: ReactNode;
}) {
  const { from, to } = period;
  const { high, low, kept: thinned } = thin(points, period, 160);
  // The day being read is on the line, even one the drawing would skip
  const kept =
    touched === null || thinned.includes(touched)
      ? thinned
      : [...thinned, touched].toSorted((a, b) => a - b);
  const base = points[from].value;
  const compared = others.map(({ points: own, ...other }) => {
    const drawn = thin(own, period, 160);
    const scaled = (i: number) => (own[i].value / own[from].value) * base;
    return { ...other, ...drawn, scaled };
  });
  const comparing = compared.length > 0;
  const top = Math.max(
    points[high].value,
    ...compared.map((other) => other.scaled(other.high)),
  );
  const bottom = Math.min(
    points[low].value,
    ...compared.map((other) => other.scaled(other.low)),
  );
  const range = top - bottom || 1;
  const x = (i: number) => ((i - from) / (to - from || 1)) * 100;
  const y = (value: number) =>
    inset + ((top - value) / range) * (chartHeight - inset * 2);
  const path = (indexes: number[], heightOf = (i: number) => points[i].value) =>
    indexes
      .map(
        (i, n) =>
          `${n ? 'L' : 'M'}${x(i).toFixed(2)} ${y(heightOf(i)).toFixed(1)}`,
      )
      .join('');
  const colorAt = (i: number) => {
    const change = returnOver(points, from, i);
    if (change === 0) return 'var(--color-ink)';
    return change < 0 ? 'var(--color-down-mark)' : 'var(--color-up-mark)';
  };
  const color = colorAt(to);
  // Before the strategy was published the line is grey
  const split = Math.min(Math.max(published, from), to);
  const early = kept.filter((i) => i < split);
  const real = kept.filter((i) => i > split);
  const end = touched ?? to;

  // Where a finger came down, until it turns out to move sideways
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const nearest = ({ clientX, currentTarget }: PointerEvent<HTMLElement>) => {
    const box = currentTarget.getBoundingClientRect();
    if (!box.width) return;
    const share = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    onTouch(from + Math.round(share * (to - from)));
  };
  const press = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') nearest(event);
    else if (event.isPrimary)
      pressed.current = { x: event.clientX, y: event.clientY };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary) return;
    const start = pressed.current;
    if (start) {
      const across = Math.abs(event.clientX - start.x);
      // Up or down, or not far enough yet: the page may be about to scroll
      if (across < 4 || across <= Math.abs(event.clientY - start.y)) return;
      pressed.current = null;
    }
    nearest(event);
  };
  const release = ({ isPrimary }: PointerEvent<HTMLElement>) => {
    if (!isPrimary) return;
    pressed.current = null;
    onTouch(null);
  };
  const step = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onTouch(null);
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
        최고 {formatDay(points[high].date)} {format(high)}, 최저{' '}
        {formatDay(points[low].date)} {format(low)}
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="날짜"
        aria-valuemin={0}
        aria-valuemax={to - from}
        aria-valuenow={end - from}
        aria-valuetext={`${formatDay(points[end].date)} ${format(end)}${end < split ? ', 발표 전' : ''}${spoken ? `, ${spoken}` : ''}`}
        aria-describedby="extremes"
        className="relative mr-3 cursor-crosshair touch-pan-y select-none focus-visible:outline-offset-[-2px]"
        onPointerDown={press}
        onPointerMove={move}
        onPointerLeave={release}
        onPointerCancel={release}
        onPointerUp={(event) => event.pointerType !== 'mouse' && release(event)}
        onKeyDown={step}
        onBlur={() => onTouch(null)}
      >
        <div className="relative" style={{ height: chartHeight }}>
          <svg
            aria-hidden="true"
            viewBox={`0 0 100 ${chartHeight}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            fill="none"
            strokeWidth={comparing ? 2.5 : 2}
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
            {compared.map(({ name, kept: days, scaled, stroke }) => (
              <path
                key={name}
                d={path(days, scaled)}
                {...stroke}
                vectorEffect="non-scaling-stroke"
              />
            ))}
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
          {split > from &&
            !(high < split) &&
            touched === null &&
            !comparing && (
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
          {touched === null && !comparing && (
            <>
              <Extreme
                name="최고"
                at={x(high)}
                top={y(points[high].value) - 26}
                value={format(high)}
              />
              <Extreme
                name="최저"
                at={x(low)}
                top={y(points[low].value) + 5}
                value={format(low)}
              />
            </>
          )}
          <span
            aria-hidden="true"
            className="absolute z-10 size-2.5 -translate-1/2 rounded-full border-2 border-panel"
            style={{
              left: `${x(end)}%`,
              top: y(points[end].value),
              boxSizing: 'content-box',
              background: end < split ? 'var(--color-early)' : colorAt(end),
            }}
          />
        </div>
        {children}
        {touched !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-early"
            style={{ left: `${x(touched)}%` }}
          />
        )}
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
  value: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="absolute px-2 text-14 leading-[20px] text-sub whitespace-nowrap"
      // Centred in the middle, flush with the screen at either end
      style={{ left: `${at}%`, top, transform: `translateX(${-at}%)` }}
    >
      {name} {value}
    </span>
  );
}
