'use client';

import {
  CandlestickSeries,
  createChart,
  HistogramSeries,
  LineSeries,
  LineStyle,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import { useSettings, useUi } from '@/components/Settings';
import type { Candle } from '@/lib/api';
import {
  average,
  bollinger,
  convergence,
  joinCandles,
  strength,
  type Unit,
} from '@/lib/indicators';

// TradingView Lightweight Charts™, Copyright (c) 2025 TradingView, Inc.
// https://www.tradingview.com/
export type Tool = 'ma' | 'bb' | 'rsi' | 'macd';

const averages = [
  [5, '#0d9488'],
  [20, '#7c3aed'],
  [60, '#d97706'],
  [120, '#854d0e'],
] as const;
const bandColor = '#64748b';

export function Candles({
  candles,
  unit,
  tools,
}: {
  candles: Candle[];
  unit: Unit;
  tools: Tool[];
}) {
  const { updown } = useSettings();
  const ui = useUi();
  const box = useRef<HTMLDivElement>(null);
  const rows = joinCandles(candles, unit);
  const shown = averages.filter(([days]) => rows.length > days);
  const under = tools.filter((tool) => tool === 'rsi' || tool === 'macd');

  // biome-ignore lint/correctness/useExhaustiveDependencies: updown changes the colours read from the page
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const style = getComputedStyle(document.documentElement);
    const color = (name: string) => style.getPropertyValue(name).trim();
    const up = color('--up-mark');
    const down = color('--down-mark');
    const bars = joinCandles(candles, unit);
    const closes = bars.map(({ close }) => close);

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        // The logo links to them, which the licence asks for
        attributionLogo: true,
        background: { color: 'transparent' },
        textColor: color('--sub'),
        fontFamily: color('--font'),
        fontSize: 12,
        panes: { separatorColor: color('--line'), enableResize: false },
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: color('--line') },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderColor: color('--line'), rightOffset: 2 },
      localization: {
        locale: ui.lang === 'ko' ? 'ko-KR' : 'en-US',
        dateFormat: ui.lang === 'ko' ? 'yyyy.MM.dd' : 'MMM dd, yyyy',
      },
      crosshair: { mode: 0 },
      handleScale: { mouseWheel: false },
      handleScroll: { mouseWheel: false, vertTouchDrag: false },
    });
    chart
      .addSeries(CandlestickSeries, {
        upColor: up,
        downColor: down,
        wickUpColor: up,
        wickDownColor: down,
        borderVisible: false,
      })
      .setData(bars);

    const quiet = { lastValueVisible: false, priceLineVisible: false };
    chart
      .addSeries(HistogramSeries, {
        ...quiet,
        priceScaleId: 'volume',
        priceFormat: { type: 'volume' },
      })
      .setData(
        bars.map(({ time, open, close, volume }) => ({
          time,
          value: volume,
          color: `${close >= open ? up : down}55`,
        })),
      );
    chart
      .priceScale('volume')
      .applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
    chart
      .priceScale('right')
      .applyOptions({ scaleMargins: { top: 0.12, bottom: 0.2 } });

    const points = (values: (number | null)[]) =>
      values.flatMap((value, i) =>
        value === null ? [] : [{ time: bars[i].time, value }],
      );
    const line = (values: (number | null)[], stroke: string, pane = 0) => {
      const series = chart.addSeries(
        LineSeries,
        {
          ...quiet,
          color: stroke,
          lineWidth: pane ? 2 : 1,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      series.setData(points(values));
      return series;
    };
    const mark = {
      color: color('--axis'),
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
    } as const;

    if (tools.includes('ma'))
      for (const [days, stroke] of averages)
        if (bars.length > days) line(average(closes, days), stroke);
    if (tools.includes('bb')) {
      const { upper, middle, lower } = bollinger(closes);
      line(upper, bandColor);
      line(middle, '#a8b2bf');
      line(lower, bandColor);
    }
    let pane = 0;
    if (tools.includes('rsi')) {
      pane += 1;
      const series = line(strength(closes), '#7c3aed', pane);
      for (const price of [70, 30])
        series.createPriceLine({
          ...mark,
          price,
          axisLabelVisible: true,
          title: price === 70 ? 'RSI 14' : '',
        });
    }
    if (tools.includes('macd')) {
      pane += 1;
      const macd = convergence(closes);
      chart.addSeries(HistogramSeries, quiet, pane).setData(
        points(macd.bars).map((point) => ({
          ...point,
          color: `${point.value >= 0 ? up : down}88`,
        })),
      );
      line(macd.line, color('--ink'), pane);
      line(macd.signal, '#d97706', pane).createPriceLine({
        ...mark,
        price: 0,
        axisLabelVisible: false,
        title: 'MACD 12, 26, 9',
      });
    }
    for (const [i, part] of chart.panes().entries())
      part.setStretchFactor(i ? 1 : 3.4);

    const count = el.clientWidth < 500 ? 60 : 130;
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(-1, bars.length - count),
      to: bars.length + 1,
    });

    return () => chart.remove();
  }, [candles, unit, tools, ui.lang, updown]);

  return (
    <div className={`lw m${under.length}`}>
      <div ref={box} className="absolute inset-0" />
      <div className="legend">
        {tools.includes('ma') &&
          shown.map(([days, stroke]) => (
            <span key={days} style={{ color: stroke }}>
              {ui.t('ma')} {days}
            </span>
          ))}
        {tools.includes('bb') && (
          <span style={{ color: bandColor }}>{ui.t('bb')} 20, 2</span>
        )}
      </div>
    </div>
  );
}
