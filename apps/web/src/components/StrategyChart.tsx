'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { useState } from 'react';
import { LineSample, strokeOf } from '@/components/marks';
import {
  formatDay,
  Line,
  PeriodPicker,
  periodsOf,
  whole,
} from '@/components/PriceLine';
import { isStrategy, type PortfolioPoint, type Strategy } from '@/lib/api';
import type { LineName } from '@/lib/compare';
import { formatPercent, formatSigned } from '@/lib/format';
import {
  type Period,
  publishedAt,
  returnOver,
  type YearReturn,
  yearReturns,
} from '@/lib/period';
import { cn } from '@/lib/utils';

const textTone = (value: number) =>
  value > 0 ? 'text-up-text' : value < 0 ? 'text-down-text' : 'text-ink';

export type Rival = { name: LineName; points: PortfolioPoint[] };

export function StrategyChart({
  strategy,
  points,
  rivals,
}: {
  strategy: Strategy;
  points: PortfolioPoint[];
  // The other strategies and the fixed mix, on the same days as points
  rivals: Rival[];
}) {
  const last = points.length - 1;
  const years = yearReturns(strategy, points);
  const periods = new Map<string, Period>([
    ...periodsOf(points),
    ...years.map(({ year, period }): [string, Period] => [
      String(year),
      period,
    ]),
  ]);
  const [picked, setPicked] = useState(periods.has('5년') ? '5년' : whole);
  const [touched, setTouched] = useState<number | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);

  const period = periods.get(picked) ?? { from: 0, to: last };
  const published = publishedAt(strategy, points);
  const shown = touched ?? period.to;
  const value = returnOver(points, period.from, shown);
  const others = rivals.filter(({ name }) => chosen.includes(name));
  const figureOf = (own: PortfolioPoint[]) =>
    formatPercent(returnOver(own, period.from, shown));
  // Names the ones on the chart that were published after the period began
  const early = [{ name: strategy as LineName, points }, ...others].flatMap(
    ({ name, points: own }) =>
      isStrategy(name) && period.from + 1 < publishedAt(name, own)
        ? [name]
        : [],
  );
  const pick = (next: string) => {
    setPicked(next);
    setTouched(null);
  };

  return (
    <>
      {/* The chart itself speaks while a day is being read */}
      <div aria-live={touched === null ? 'polite' : 'off'} className="mt-6">
        <p
          className={cn(
            'text-32 font-bold leading-[40px] tracking-tight tabular-nums',
            textTone(value),
          )}
        >
          {formatPercent(value)}
        </p>
        <p className="text-16 text-sub tabular-nums">
          {touched !== null
            ? `${formatDay(points[period.from].date)} ~ ${formatDay(points[touched].date)}`
            : /^\d{4}$/.test(picked)
              ? `${picked}년`
              : picked === whole
                ? `${formatDay(points[0].date)}부터`
                : `${picked} 전보다`}
          {touched === null &&
            early.length > 0 &&
            ` · ${early[0] === strategy ? '' : `${early[0]} `}발표 전 포함`}
        </p>
      </div>
      <Line
        points={points}
        period={period}
        published={published}
        touched={touched}
        onTouch={setTouched}
        format={(i) => formatPercent(returnOver(points, period.from, i))}
        spoken={others
          .map(({ name, points: own }) => `${name} ${figureOf(own)}`)
          .join(', ')}
        others={others.map(({ name, points: own }) => ({
          name,
          points: own,
          stroke: strokeOf(name, false),
        }))}
      />
      <PeriodPicker periods={periods} picked={picked} onPick={pick} />
      {rivals.length > 0 && (
        <ToggleGroup
          multiple
          aria-label="비교"
          value={chosen}
          onValueChange={setChosen}
          className="mt-4 flex"
        >
          {rivals.map(({ name, points: own }) => (
            <Toggle
              key={name}
              value={name}
              className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center rounded-button text-14 leading-[20px] text-sub tabular-nums data-pressed:bg-page data-pressed:text-ink"
            >
              <span className="grid h-3 place-items-center">
                <LineSample name={name} strong={false} />
              </span>
              <span>{name}</span>
              <span className={cn(!chosen.includes(name) && 'invisible')}>
                {figureOf(own)}
              </span>
            </Toggle>
          ))}
        </ToggleGroup>
      )}
      {years.length > 0 && (
        <Years years={years} picked={picked} onPick={pick} />
      )}
    </>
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
            : Math.max(finished ? 2 : 6, Math.abs(result) * scale);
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
