'use client';

import { Slider } from '@base-ui/react/slider';
import Link from 'next/link';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import type { Strategy } from '@/lib/api';
import {
  type Comparison,
  compareOutcomes,
  drawdownsFrom,
  firstMonthAfterHaa,
  type Measure,
  measureFrom,
  type Outcome,
  startIndexes,
} from '@/lib/compare';
import { formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

const measures: { value: Measure; label: string }[] = [
  { value: 'return', label: '수익' },
  { value: 'drawdown', label: '낙폭' },
  { value: 'recovery', label: '회복 기간' },
];

// [clearly ahead, only just ahead]
const verdicts: Record<Measure, [string, string]> = {
  return: ['가장 많이 벌었습니다', '조금 더 많이 벌었습니다'],
  drawdown: ['가장 덜 떨어졌습니다', '조금 덜 떨어졌습니다'],
  recovery: ['가장 짧게 물렸습니다', '조금 더 짧게 물렸습니다'],
};

const losses: [string, string] = ['가장 덜 잃었습니다', '조금 덜 잃었습니다'];

// A strategy keeps its place and its line, whoever leads
const rows: Strategy[] = ['HAA', 'DAA', 'VAA'];
const dashes: Record<Strategy, string | undefined> = {
  HAA: undefined,
  DAA: '7 4',
  VAA: '1.5 4',
};

const plotHeight = 208;
const rowHeight = 60;
const labelHeight = 48;
// The plot on the left, names and figures on the right
const grid = 'grid grid-cols-[minmax(0,1fr)_88px] gap-x-3';

const formatMonth = (date: string) =>
  `${Number(date.slice(0, 4))}년 ${Number(date.slice(5, 7))}월`;

const formatOutcome = (outcome: Outcome, measure: Measure) =>
  measure === 'recovery'
    ? `${outcome.recovery.toLocaleString('ko-KR')}일${outcome.ongoing ? '째' : ''}`
    : formatPercent(outcome[measure]);

const strokeOf = (leads: boolean) =>
  leads ? 'var(--color-ink)' : 'var(--color-sub)';

export function StrategyCompare({ comparison }: { comparison: Comparison }) {
  const { dates } = comparison;
  const starts = startIndexes(dates);
  const outcomes = starts.map((start) => measureFrom(comparison, start));
  const fair = Math.max(
    0,
    starts.findIndex((i) => dates[i] >= firstMonthAfterHaa),
  );

  const [measure, setMeasure] = useState<Measure>('return');
  const [picked, setPicked] = useState(fair);

  const last = dates.length - 1;
  const start = starts[picked];
  const { ranked, leaders, close } = compareOutcomes(outcomes[picked], measure);
  // px for each percent: the deepest drop fills its row and no more
  const drawdownScale =
    (rowHeight - 12) / Math.max(15, ...ranked.map(({ drawdown }) => -drawdown));
  const unsettled = ranked.some(
    ({ strategy, ongoing }) => ongoing && leaders.includes(strategy),
  );
  const x = (index: number) => (index / last) * 100;
  const haaPublished = x(starts[fair]);

  const winners = outcomes.map(
    (each) => compareOutcomes(each, measure).leaders,
  );
  const fairCount = starts.length - fair;
  const wins = (strategy: Strategy) =>
    winners.slice(fair).filter((each) => each.includes(strategy)).length;
  const mostWins = Math.max(...rows.map(wins));
  const shared = winners.slice(fair).some((each) => each.length > 1);

  const years = dates.flatMap((date, i) =>
    date.slice(0, 4) !== dates[i - 1]?.slice(0, 4) && x(i) > 6
      ? [{ year: date.slice(0, 4), at: x(i) }]
      : [],
  );

  return (
    <>
      <ChoiceGroup
        variant="tab"
        label="비교 기준"
        choices={measures}
        value={measure}
        onChange={setMeasure}
      />

      <div aria-live="polite" aria-atomic="true" className="mt-5">
        <h1 className="text-24 font-bold leading-[32px] tracking-snug min-h-16 max-[359px]:min-h-24">
          <span className="text-start">{formatMonth(dates[start])}</span>에
          시작했다면
          <br />
          {leaders.join('·')}가{' '}
          {leaders.length > 1
            ? '함께 1위입니다'
            : (measure === 'return' && ranked[0].return < 0
                ? losses
                : verdicts[measure])[close ? 1 : 0]}
        </h1>
        <p className="mt-1 text-16 text-sub">
          {measure === 'recovery' && unsettled
            ? '아직 회복 전이라 순위가 바뀔 수 있습니다'
            : picked < fair
              ? 'HAA는 발표 전 성과를 나중에 계산했습니다'
              : '비용을 넣지 않은 모의 계산'}
        </p>
      </div>

      <div className={cn(grid, 'mt-4')}>
        <div className="relative" style={{ height: plotHeight + 32 }}>
          <Shade width={haaPublished} height={plotHeight} />
          {picked === 0 && fair > 0 && (
            <span className="absolute left-1.5 top-1 text-14 text-sub whitespace-nowrap">
              HAA 발표 전
            </span>
          )}
          {measure === 'return' ? (
            <ReturnLines
              comparison={comparison}
              start={start}
              leaders={leaders}
            />
          ) : (
            rows.map((strategy, row) => (
              <Plot
                key={strategy}
                last={last}
                height={rowHeight}
                style={{ top: 28 + row * rowHeight }}
              >
                <line
                  x1={start}
                  x2={last}
                  y1={0.5}
                  y2={0.5}
                  stroke="var(--color-sub)"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={
                    measure === 'drawdown'
                      ? drawdownArea(comparison, strategy, start, drawdownScale)
                      : underwaterBar(outcomes[picked], strategy)
                  }
                  fill={strokeOf(leaders.includes(strategy))}
                />
              </Plot>
            ))
          )}
          {years.map(({ year, at }, i) => (
            <span
              key={year}
              className={cn(
                'absolute bottom-0 -translate-x-1/2 text-14 text-sub',
                // Too close together on the narrowest phones
                i % 2 === 1 && 'max-[359px]:hidden',
                Math.abs(at - x(start)) < 9 && 'invisible',
              )}
              style={{ left: `${at}%` }}
            >
              {year}
            </span>
          ))}
          <StartLine at={x(start)} />
        </div>
        <Labels
          outcomes={measure === 'return' ? ranked : byRow(ranked)}
          tops={
            measure === 'return'
              ? returnTops(comparison, start, ranked)
              : rows.map((_, row) => 22 + row * rowHeight)
          }
          measure={measure}
          leaders={leaders}
        />
      </div>

      <div className={cn(grid, 'relative items-center')}>
        <Slider.Root
          value={start}
          onValueChange={(value, { reason }) =>
            setPicked(
              reason === 'keyboard'
                ? stepMonth(starts, picked, value)
                : reason === 'input-change'
                  ? nudgeMonth(starts, picked, value)
                  : nearestMonth(starts, value),
            )
          }
          min={0}
          max={starts[starts.length - 1]}
          style={{ width: `${x(starts[starts.length - 1])}%` }}
        >
          <Slider.Control className="flex h-11 cursor-grab touch-pan-y items-center select-none data-dragging:cursor-grabbing">
            <Slider.Track className="h-0.5 w-full bg-sub">
              <Slider.Thumb
                aria-label="시작한 달"
                getAriaValueText={() => formatMonth(dates[start])}
                className="grid size-11 place-items-center rounded-full outline-offset-[-6px] has-focus-visible:outline-2 has-focus-visible:outline-start"
              >
                <span className="size-5.5 rounded-full bg-start" />
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
        <span className="absolute right-0 text-14 text-sub">
          {formatMonth(dates[starts[starts.length - 1]])}까지
        </span>
      </div>

      <h2 className="mt-5 pt-5 border-t border-line text-16 font-bold">
        {fair > 0 ? 'HAA 발표 뒤 ' : ''}시작한 달 {fairCount}개의 1위
        {shared && ' (공동 1위 포함)'}
      </h2>
      <ul className="relative mt-2">
        {rows.map((strategy) => (
          <li key={strategy} className={cn(grid, 'h-7 items-end')}>
            <span className="relative h-full border-b border-line">
              <Shade width={haaPublished} height={28} />
              {winners.map(
                (each, i) =>
                  each.includes(strategy) && (
                    <span
                      key={starts[i]}
                      className={cn(
                        'absolute bottom-0 h-4.5',
                        i === picked
                          ? 'bg-start'
                          : i < fair
                            ? 'bg-weight2'
                            : 'bg-ink',
                      )}
                      style={{
                        left: `${x(starts[i])}%`,
                        width: `${(x(starts[starts.length - 1]) / starts.length) * 0.72}%`,
                      }}
                    />
                  ),
              )}
            </span>
            <span
              className={cn(
                'text-16',
                wins(strategy) === mostWins && 'font-bold',
              )}
            >
              {strategy} {wins(strategy)}
              <span className="sr-only">번</span>
            </span>
          </li>
        ))}
        <li
          aria-hidden="true"
          className={cn(grid, 'absolute inset-0 pointer-events-none')}
        >
          <span className="relative">
            <StartLine at={x(start)} />
          </span>
        </li>
      </ul>
    </>
  );
}

// The slider runs over trading days, so its thumb sits under the start line;
// it only stops on the first day of a month
const nearestMonth = (starts: number[], value: number) =>
  starts.reduce(
    (best, start, i) =>
      Math.abs(start - value) < Math.abs(starts[best] - value) ? i : best,
    0,
  );

// Arrow keys go one month, Page keys a year, Home and End to the ends
const stepMonth = (starts: number[], picked: number, value: number) => {
  const end = starts.length - 1;
  if (value <= 0) return 0;
  if (value >= starts[end]) return end;
  const moved = value - starts[picked];
  const months = Math.sign(moved) * (Math.abs(moved) > 1 ? 12 : 1);

  return Math.min(end, Math.max(0, picked + months));
};

// Screen readers change the input itself, often by a single day
const nudgeMonth = (starts: number[], picked: number, value: number) => {
  const near = nearestMonth(starts, value);
  return near === picked
    ? stepMonth(
        starts,
        picked,
        starts[picked] + Math.sign(value - starts[picked]),
      )
    : near;
};

const byRow = (outcomes: Outcome[]) =>
  rows.flatMap((strategy) =>
    outcomes.filter((outcome) => outcome.strategy === strategy),
  );

function Shade({ width, height }: { width: number; height: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute left-0 top-0 bg-page"
      style={{ width: `${width}%`, height }}
    />
  );
}

function StartLine({ at }: { at: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-start"
      style={{ left: `${at}%` }}
    />
  );
}

// Stretches to the column: x is a day, y is a px. Text stays outside, so it
// never scales with the plot.
function Plot({
  last,
  height,
  style,
  children,
}: {
  last: number;
  height: number;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${last} ${height}`}
      preserveAspectRatio="none"
      className="absolute left-0 w-full overflow-visible"
      style={{ height, ...style }}
    >
      {children}
    </svg>
  );
}

// Percent since the start -> px from the top, one scale for all strategies
const returnScale = ({ tracks }: Comparison, start: number) => {
  const all = tracks.flatMap(({ values }) =>
    values.slice(start).map((value) => (value / values[start] - 1) * 100),
  );
  const low = Math.min(...all);
  const high = Math.max(...all);
  const top = 28;

  return (value: number) =>
    top + ((high - value) / (high - low || 1)) * (plotHeight - top - 4);
};

// Beside each line's end, pushed apart so the labels never overlap
const returnTops = (
  comparison: Comparison,
  start: number,
  ranked: Outcome[],
) => {
  const y = returnScale(comparison, start);
  const tops: number[] = [];
  for (const outcome of ranked) {
    tops.push(
      Math.max(y(outcome.return) - 12, (tops.at(-1) ?? -99) + labelHeight),
    );
  }
  // Then back up from the bottom, moving only the ones in the way
  let limit = plotHeight + 24 - labelHeight;
  for (let i = tops.length - 1; i >= 0; i--) {
    tops[i] = Math.min(tops[i], limit);
    limit = tops[i] - labelHeight;
  }

  return tops;
};

// The low and the high of every five days, and the last day: daily steps blur
// the dashes, and plain sampling would skip a crash
const weekly = (values: number[], start: number) => {
  const last = values.length - 1;
  const days = new Set([start]);
  for (let from = start; from <= last; from += 5) {
    let low = from;
    let high = from;
    for (let i = from; i < from + 5 && i <= last; i++) {
      if (values[i] < values[low]) low = i;
      if (values[i] > values[high]) high = i;
    }
    days.add(Math.min(low, high)).add(Math.max(low, high));
  }

  return [...days.add(last)];
};

function ReturnLines({
  comparison,
  start,
  leaders,
}: {
  comparison: Comparison;
  start: number;
  leaders: Strategy[];
}) {
  const last = comparison.dates.length - 1;
  const y = returnScale(comparison, start);
  const zero = y(0);
  // The leader is drawn last, on top
  const tracks = comparison.tracks.toSorted(
    (a, b) =>
      Number(leaders.includes(a.strategy)) -
      Number(leaders.includes(b.strategy)),
  );

  return (
    <>
      <Plot last={last} height={plotHeight} style={{ top: 0 }}>
        <line
          x1={0}
          x2={last}
          y1={zero}
          y2={zero}
          stroke="var(--color-axis)"
          vectorEffect="non-scaling-stroke"
        />
        {tracks.map(({ strategy, values }) => {
          const leads = leaders.includes(strategy);
          return (
            <path
              key={strategy}
              d={weekly(values, start)
                .map(
                  (i, n) =>
                    `${n ? 'L' : 'M'}${i} ${y((values[i] / values[start] - 1) * 100).toFixed(1)}`,
                )
                .join('')}
              fill="none"
              stroke={strokeOf(leads)}
              strokeWidth={leads ? 2.5 : 1.5}
              strokeDasharray={dashes[strategy]}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </Plot>
      <span
        className="absolute right-0 text-14 text-sub"
        style={{ top: zero + 2 }}
      >
        본전
      </span>
    </>
  );
}

const drawdownArea = (
  { dates, tracks }: Comparison,
  strategy: Strategy,
  start: number,
  scale: number,
) => {
  const values = tracks.find((track) => track.strategy === strategy)?.values;
  if (!values) return '';
  const points = drawdownsFrom(values, start).map(
    (value, i) => `${start + i} ${(-value * scale).toFixed(1)}`,
  );

  return `M${start} 0L${points.join('L')}L${dates.length - 1} 0Z`;
};

const underwaterBar = (outcomes: Outcome[], strategy: Strategy) => {
  const span = outcomes.find(
    (outcome) => outcome.strategy === strategy,
  )?.underwater;

  return span ? `M${span.from} 4H${span.to}V28H${span.from}Z` : '';
};

function Labels({
  outcomes,
  tops,
  measure,
  leaders,
}: {
  outcomes: Outcome[];
  tops: number[];
  measure: Measure;
  leaders: Strategy[];
}) {
  return (
    <ul className="relative">
      {outcomes.map((outcome, i) => {
        const { strategy } = outcome;
        const leads = leaders.includes(strategy);
        return (
          <li
            key={strategy}
            className="absolute left-0 w-full"
            style={{ top: tops[i] }}
          >
            <Link
              href={`/strategy/${strategy}`}
              className={cn('block min-h-11', leads && 'font-bold')}
            >
              <span className="flex items-center gap-1.5 text-16 leading-[22px]">
                {measure === 'return' && (
                  <svg aria-hidden="true" width="24" height="4">
                    <line
                      x1="0"
                      x2="24"
                      y1="2"
                      y2="2"
                      stroke={strokeOf(leads)}
                      strokeWidth={leads ? 2.5 : 1.5}
                      strokeDasharray={dashes[strategy]}
                    />
                  </svg>
                )}
                <span className="underline decoration-axis underline-offset-4">
                  {strategy}
                </span>
              </span>
              <span className="block text-18 leading-[22px] whitespace-nowrap">
                {formatOutcome(outcome, measure)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
