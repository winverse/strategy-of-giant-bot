'use client';

import { useMemo, useState } from 'react';
import { css } from 'styled-system/css';
import { ChartCard } from '@/components/chart/ChartCard';
import { type ChartSpec, TimeChart } from '@/components/chart/TimeChart';
import type { TickerPerformance } from '@/lib/api';
import { colors } from '@/lib/colors';
import { formatPercent, formatShortDate } from '@/lib/format';

const chip = css({
  height: '36px',
  paddingInline: '3',
  borderRadius: '18px',
  fontSize: '14px',
  fontWeight: '600',
  whiteSpace: 'nowrap',
  bg: 'page',
  color: 'sub',
  _hover: { color: 'ink' },
  '&[aria-pressed=true]': { bg: 'ink', color: 'panel' },
});

// One ticker at a time: total return (=100 at the start) above, the drop from
// the highest close so far below, on separate panes (never two scales on one)
export function PriceExplorer({
  tickers,
  initial,
}: {
  tickers: TickerPerformance[];
  initial: string;
}) {
  const [name, setName] = useState(initial);
  const ticker = tickers.find((t) => t.name === name) ?? tickers[0];

  const spec = useMemo<ChartSpec>(
    () => ({
      unit: 'day',
      panes: [
        {
          weight: 3,
          label: '총수익 지수 (시작 = 100)',
          series: [
            {
              type: 'line',
              label: '총수익 지수',
              data: ticker.series.map(({ date, index }) => ({
                time: date,
                value: index,
              })),
              color: colors.ink,
              format: 'index',
              base: 100,
            },
          ],
        },
        {
          weight: 1.4,
          label: '고점 대비 하락 (%)',
          series: [
            {
              type: 'area',
              label: '고점 대비',
              data: ticker.series.map(({ date, drawdown }) => ({
                time: date,
                value: drawdown,
              })),
              color: colors.downMark,
              format: 'percent',
            },
          ],
        },
      ],
    }),
    [ticker],
  );

  if (!ticker) return null;
  const first = ticker.series[0]?.date;
  const label = `${ticker.name} 총수익 지수와 고점 대비 하락`;

  return (
    <div
      className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}
    >
      <fieldset
        className={css({
          display: 'flex',
          gap: '1.5',
          flexWrap: 'wrap',
        })}
      >
        <legend className={css({ srOnly: true })}>종목 고르기</legend>
        {tickers.map((t) => (
          <button
            key={t.name}
            type="button"
            className={chip}
            aria-pressed={t.name === ticker.name}
            onClick={() => setName(t.name)}
          >
            {t.name}
          </button>
        ))}
      </fieldset>
      <ChartCard
        title={`${ticker.name} 총수익과 고점 대비 하락`}
        note={`수정 종가(배당 포함) · ${first ? `${formatShortDate(first)} = 100` : ''} · 주마다 마지막 종가 · 최대 하락 ${formatPercent(ticker.maxDrawdown.drawdown)} (${formatShortDate(ticker.maxDrawdown.date)})`}
        inline={
          <TimeChart
            key={`inline-${ticker.name}`}
            spec={spec}
            mode="inline"
            height={{ base: 320, lg: 400 }}
            label={label}
          />
        }
        large={
          <TimeChart
            key={`large-${ticker.name}`}
            spec={spec}
            mode="large"
            label={label}
          />
        }
      />
    </div>
  );
}
