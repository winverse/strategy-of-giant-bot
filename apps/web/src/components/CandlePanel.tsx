'use client';

import { useMemo, useState } from 'react';
import { css } from 'styled-system/css';
import { ChartCard } from '@/components/chart/ChartCard';
import {
  type CandleDatum,
  type ChartSpec,
  TimeChart,
} from '@/components/chart/TimeChart';
import { segment, segmentButton } from '@/components/ui';
import type { Interval } from '@/lib/api';

const intervals: { key: Interval; label: string; long: string }[] = [
  { key: 'day', label: '일', long: '일봉' },
  { key: 'week', label: '주', long: '주봉' },
  { key: 'month', label: '월', long: '월봉' },
];

// Bars shown at first: about six months of days, two years of weeks, every month
const visibleBars: Record<Interval, number | undefined> = {
  day: 130,
  week: 104,
  month: undefined,
};

// The detail screen's main chart: candles with volume below, by day, week or
// month. Raw prices (as traded), not adjusted for dividends.
export function CandlePanel({
  ticker,
  candles,
}: {
  ticker: string;
  candles: Record<Interval, CandleDatum[]>;
}) {
  const [interval, setUnit] = useState<Interval>('day');
  const current = intervals.find(({ key }) => key === interval) ?? intervals[0];

  const spec = useMemo<ChartSpec>(
    () => ({
      unit: interval,
      visibleBars: visibleBars[interval],
      minBarPx: 7,
      panes: [
        {
          weight: 4,
          series: [{ type: 'candles', label: '가격', data: candles[interval] }],
        },
        {
          weight: 1,
          label: '거래량',
          series: [
            {
              type: 'volume',
              label: '거래량',
              data: candles[interval].map(({ time, volume }) => ({
                time,
                value: volume,
              })),
            },
          ],
        },
      ],
    }),
    [candles, interval],
  );
  const label = `${ticker} ${current.long} 차트`;

  return (
    <div
      className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
    >
      <fieldset className={segment}>
        <legend className={css({ srOnly: true })}>봉 단위</legend>
        {intervals.map(({ key, label: text, long }) => (
          <button
            key={key}
            type="button"
            aria-pressed={interval === key}
            aria-label={long}
            data-interval={key}
            className={segmentButton}
            onClick={() => setUnit(key)}
          >
            {text}
          </button>
        ))}
      </fieldset>
      <ChartCard
        title={`${current.long} · 실제 거래 가격`}
        note="속이 빈 봉은 오름(빨강), 채운 봉은 내림(파랑) · 배당·분할을 반영하지 않은 원래 가격"
        inline={
          <TimeChart
            key={`inline-${interval}`}
            spec={spec}
            mode="inline"
            height={{ base: 340, lg: 440 }}
            label={label}
          />
        }
        large={
          <TimeChart
            key={`large-${interval}`}
            spec={spec}
            mode="large"
            label={label}
          />
        }
      />
    </div>
  );
}
