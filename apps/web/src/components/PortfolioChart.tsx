'use client';

import { useMemo, useState } from 'react';
import { css } from 'styled-system/css';
import { ChartCard } from '@/components/chart/ChartCard';
import { type ChartSpec, TimeChart } from '@/components/chart/TimeChart';
import { segment, segmentButton } from '@/components/ui';
import type { Portfolio } from '@/lib/api';
import { colors } from '@/lib/colors';
import { formatRatio, formatShortDate } from '@/lib/format';

const periods = [
  { key: 'year', label: '1년' },
  { key: 'threeYears', label: '3년' },
  { key: 'fiveYears', label: '5년' },
] as const;

type Period = (typeof periods)[number]['key'];

// The strategy's simulated value over 1, 3 or 5 years, re-indexed to 100 at
// the period's first close, with each month-end rebalance dotted
export function PortfolioChart({ portfolio }: { portfolio: Portfolio }) {
  const [period, setPeriod] = useState<Period>('year');
  const current = periods.find(({ key }) => key === period) ?? periods[0];
  const from = portfolio.trailing[period]?.from;
  const { strategy } = portfolio;

  const spec = useMemo<ChartSpec>(() => {
    const slice = from
      ? portfolio.series.filter(({ date }) => date >= from)
      : [];
    const base = slice[0]?.value ?? 100;
    const rebalances = portfolio.rebalances.filter(
      ({ date }) => from && date >= from,
    );
    const notes: Record<string, string> = {};
    for (const { date, holdings, changed } of rebalances) {
      notes[date] =
        `월말 다시 맞춤${changed ? '' : ' (전 달과 같음)'}\n` +
        holdings
          .map(({ name, ratio }) => `${name} ${formatRatio(ratio)}`)
          .join(', ');
    }
    return {
      unit: 'day',
      notes,
      panes: [
        {
          series: [
            {
              type: 'line',
              label: '모의 가치',
              data: slice.map(({ date, value }) => ({
                time: date,
                value: Number(((value / base) * 100).toFixed(4)),
              })),
              color: colors.ink,
              format: 'index',
              base: 100,
              dots: rebalances.map(({ date }) => date),
            },
          ],
        },
      ],
    };
  }, [portfolio, from]);

  const label = `${strategy} 모의 포트폴리오 ${current.label} 가치`;

  return (
    <div
      className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
    >
      <fieldset className={segment}>
        <legend className={css({ srOnly: true })}>기간</legend>
        {periods.map(({ key, label: text }) => {
          const missing = !portfolio.trailing[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={period === key}
              aria-label={missing ? `${text} 데이터 부족` : `최근 ${text}`}
              data-period={key}
              disabled={missing}
              className={segmentButton}
              onClick={() => setPeriod(key)}
            >
              {text}
            </button>
          );
        })}
      </fieldset>
      <ChartCard
        title={`최근 ${current.label} 가치 (시작 = 100)`}
        note={
          from
            ? `${formatShortDate(from)} 종가를 100으로 · 점 = 월말에 비중을 다시 맞춘 날 · 점선 = 시작 값 100`
            : '데이터 부족'
        }
        inline={
          <TimeChart
            key={`inline-${period}`}
            spec={spec}
            mode="inline"
            height={{ base: 260, lg: 340 }}
            label={label}
          />
        }
        large={
          <TimeChart
            key={`large-${period}`}
            spec={spec}
            mode="large"
            label={label}
          />
        }
      />
    </div>
  );
}
