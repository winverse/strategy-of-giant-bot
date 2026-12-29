'use client';

import { useState } from 'react';
import {
  formatDay,
  Line,
  PeriodPicker,
  periodsOf,
  whole,
} from '@/components/PriceLine';
import type { PortfolioPoint, Strategy } from '@/lib/api';
import { formatPercent, formatPrice, formatRatio } from '@/lib/format';
import { dateTicks, type HeldSpan, ratioOn } from '@/lib/holding';
import { returnOver } from '@/lib/period';
import { cn } from '@/lib/utils';

export type Track = {
  strategy: Strategy;
  spans: HeldSpan[];
  // Percent this month's allocation gives the ticker
  now: number;
};

const formatChange = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatPrice(Math.abs(value))}`;

export function TickerChart({
  points,
  tracks,
}: {
  points: PortfolioPoint[];
  tracks: Track[];
}) {
  const periods = new Map(periodsOf(points));
  const [picked, setPicked] = useState(periods.has('5년') ? '5년' : whole);
  const [touched, setTouched] = useState<number | null>(null);

  const period = periods.get(picked) ?? { from: 0, to: points.length - 1 };
  const { from, to } = period;
  const shown = touched ?? to;
  const rate = returnOver(points, from, shown);
  const at = (day: number) =>
    ((Math.min(to, Math.max(from, day)) - from) / (to - from || 1)) * 100;
  const ratios = tracks.map(({ strategy, spans, now }) => ({
    strategy,
    ratio: touched === null ? now : ratioOn(spans, touched),
  }));
  const held = ratios
    .map(({ strategy, ratio }) => `${strategy} ${formatRatio(ratio)}`)
    .join(', ');

  return (
    <>
      {/* The chart itself speaks while a day is being read */}
      <div
        aria-live={touched === null ? 'polite' : 'off'}
        className="tabular-nums"
      >
        <p className="text-32 font-bold leading-[40px] tracking-tight">
          {formatPrice(points[shown].value)}
        </p>
        <p
          className={cn(
            'text-16 font-bold',
            rate > 0 ? 'text-up-text' : rate < 0 && 'text-down-text',
          )}
        >
          {formatChange(points[shown].value - points[from].value)} (
          {formatPercent(rate)})
        </p>
        <p className="text-16 text-sub">
          {touched !== null
            ? `${formatDay(points[from].date)} ~ ${formatDay(points[touched].date)}`
            : picked === whole
              ? `${formatDay(points[0].date)}부터`
              : `${picked} 전보다`}
        </p>
        {held && <p className="sr-only">보유 {held}</p>}
      </div>
      <Line
        points={points}
        period={period}
        touched={touched}
        onTouch={setTouched}
        format={(i) => formatPrice(points[i].value)}
        spoken={[formatPercent(rate), held].filter(Boolean).join(', ')}
      >
        <div aria-hidden="true" className="pt-1">
          {tracks.map(({ strategy, spans }, row) => {
            const { ratio } = ratios[row];
            return (
              <div key={strategy} className="pb-3">
                <p
                  className={cn(
                    'flex justify-between pr-2 pl-5 text-16 leading-[22px] text-sub tabular-nums',
                    ratio > 0 && 'font-bold text-ink',
                  )}
                >
                  <span>{strategy}</span>
                  {ratio > 0 && <span>{formatRatio(ratio)}</span>}
                </p>
                <div className="relative mt-1 h-2.5 bg-page">
                  {spans
                    .filter((span) => span.to > from && span.from < to)
                    .map((span) => (
                      <span
                        key={span.from}
                        className="absolute inset-y-0 bg-ink"
                        style={{
                          left: `${at(span.from)}%`,
                          width: `${at(span.to) - at(span.from)}%`,
                        }}
                      />
                    ))}
                </div>
              </div>
            );
          })}
          <div className="relative h-5 text-14 leading-[20px] text-sub">
            {dateTicks(points, period).map(({ at: share, label }) => (
              <span
                key={share}
                className="absolute -translate-x-1/2"
                style={{ left: `${share * 100}%` }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </Line>
      <PeriodPicker
        periods={periods}
        picked={picked}
        onPick={(next) => {
          setPicked(next);
          setTouched(null);
        }}
      />
    </>
  );
}
