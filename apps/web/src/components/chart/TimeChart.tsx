'use client';

import type {
  IChartApi,
  ISeriesApi,
  MouseEventParams,
  SeriesType,
  Time,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';
import { colors } from '@/lib/colors';
import {
  formatPercent,
  formatPrice,
  formatShortDate,
  formatSigned,
  formatVolume,
} from '@/lib/format';
import { useRegisterControls, type ViewControls } from './controls';

// Charts over time, drawn by TradingView Lightweight Charts (Apache-2.0; its
// attribution logo stays on, see the page footer). Specs are plain data so a
// server component can build them.

export type Format = 'price' | 'percent' | 'index' | 'score' | 'volume';

export type TimePoint = { time: string; value: number };

export type CandleDatum = {
  time: string;
  from: string;
  to: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number | null;
  inProgress: boolean;
};

export type SeriesSpec =
  | { type: 'candles'; label: string; data: CandleDatum[] }
  | {
      type: 'line' | 'area';
      label: string;
      data: TimePoint[];
      color: string;
      format: Format;
      // Dashed reference line (100 for an index, 0 for a return)
      base?: number;
      // Dots on these dates, e.g. month-end rebalances
      dots?: string[];
    }
  // Bars coloured by sign (red above zero, blue below); position also tells it
  | { type: 'signed'; label: string; data: TimePoint[]; format: Format }
  | { type: 'volume'; label: string; data: TimePoint[] };

export type PaneSpec = {
  series: SeriesSpec[];
  weight?: number;
  label?: string;
};

export type ChartSpec = {
  panes: PaneSpec[];
  // Bars shown from the right end at first (and after reset); all when unset
  visibleBars?: number;
  // What a date means on this chart: a daily close, a week, a month
  unit: 'day' | 'week' | 'month';
  // Extra lines in the tooltip for some dates
  notes?: Record<string, string>;
  // Show no more bars than leave each this many pixels (candles stay legible)
  minBarPx?: number;
};

const formatValue = (value: number, format: Format) => {
  switch (format) {
    case 'price':
      return formatPrice(value);
    case 'percent':
      return formatPercent(value);
    case 'index':
      return value.toFixed(2);
    case 'score':
      return formatSigned(value);
    case 'volume':
      return formatVolume(value);
  }
};

const timeText = (time: Time) =>
  typeof time === 'string'
    ? time
    : typeof time === 'number'
      ? new Date(time * 1000).toISOString().slice(0, 10)
      : `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`;

const unitText = (date: string, unit: ChartSpec['unit']) => {
  const [y, m, d] = date.split('-').map(Number);
  if (unit === 'month') return `${y}년 ${m}월`;
  if (unit === 'week') return `${y}년 ${m}월 ${d}일 주`;
  return `${y}년 ${m}월 ${d}일`;
};

type Row = { label: string; value: string; tone?: 'up' | 'down' };
type Tip = { x: number; title: string; rows: Row[]; note?: string };

const tone = (value: number | null | undefined) =>
  value === null || value === undefined || value === 0
    ? undefined
    : value > 0
      ? 'up'
      : 'down';

export function TimeChart({
  spec,
  mode,
  height,
  label,
}: {
  spec: ChartSpec;
  mode: 'inline' | 'large';
  // Inline height in px (the large view fills the sheet)
  height?: { base: number; lg: number };
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [controls, setControls] = useState<ViewControls | null>(null);

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    let chart: IChartApi | undefined;
    let disposed = false;

    import('lightweight-charts').then((lwc) => {
      if (disposed) return;
      const large = mode === 'large';
      chart = lwc.createChart(container, {
        autoSize: true,
        layout: {
          background: { type: lwc.ColorType.Solid, color: colors.panel },
          textColor: colors.sub,
          fontFamily:
            "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', sans-serif",
          fontSize: large ? 13 : 12,
          attributionLogo: true,
          panes: { separatorColor: colors.line, enableResize: false },
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { color: colors.line },
        },
        rightPriceScale: { borderVisible: false },
        timeScale: {
          borderVisible: false,
          // Room on the right for the last bar's "in progress" mark
          rightOffset: 3,
          // Below the default 0.5px so five years of daily closes fit a
          // phone-width chart whole (candles keep their own minBarPx)
          minBarSpacing: 0.1,
          fixLeftEdge: true,
          lockVisibleTimeRangeOnResize: true,
          tickMarkFormatter: (time: Time, type: number) => {
            const [y, m, d] = timeText(time).split('-').map(Number);
            if (type === 0) return `${y}`;
            if (type === 1) return m === 1 ? `${y}` : `${m}월`;
            return `${d}일`;
          },
        },
        localization: {
          locale: 'ko-KR',
          timeFormatter: (time: Time) => formatShortDate(timeText(time)),
        },
        crosshair: {
          mode: lwc.CrosshairMode.Magnet,
          vertLine: { color: colors.sub, style: lwc.LineStyle.Dashed },
          horzLine: { color: colors.sub, style: lwc.LineStyle.Dashed },
        },
        handleScroll: large
          ? {
              mouseWheel: false,
              pressedMouseMove: true,
              horzTouchDrag: true,
              vertTouchDrag: false,
            }
          : false,
        handleScale: large
          ? { mouseWheel: true, pinch: true, axisPressedMouseMove: true }
          : false,
      });
      const api = chart;

      const all: { spec: SeriesSpec; series: ISeriesApi<SeriesType> }[] = [];

      spec.panes.forEach((pane, paneIndex) => {
        for (const s of pane.series) {
          const fmt = (format: Format) => ({
            type: 'custom' as const,
            formatter: (value: number) => formatValue(value, format),
            // Axis ticks without decimals when every tick is whole
            tickmarksFormatter: (values: number[]) => {
              const whole = values.every((v) => Number.isInteger(v));
              return values.map((v) =>
                whole && format !== 'volume'
                  ? formatValue(v, format).replace(/\.00(?=%|$)/, '')
                  : formatValue(v, format),
              );
            },
            minMove: 0.01,
          });
          let series: ISeriesApi<SeriesType>;

          if (s.type === 'candles') {
            series = api.addSeries(
              lwc.CandlestickSeries,
              {
                // Up: hollow body with a red outline. Down: filled blue.
                upColor: 'rgba(0,0,0,0)',
                borderUpColor: colors.upMark,
                wickUpColor: colors.upMark,
                downColor: colors.downMark,
                borderDownColor: colors.downMark,
                wickDownColor: colors.downMark,
                borderVisible: true,
                priceFormat: fmt('price'),
                priceLineVisible: false,
                // The default label takes the hollow body's empty fill
                lastValueVisible: false,
              },
              paneIndex,
            );
            series.setData(
              s.data.map(({ time, open, high, low, close }) => ({
                time,
                open,
                high,
                low,
                close,
              })),
            );
            const last = s.data.at(-1);
            if (last) {
              series.createPriceLine({
                price: last.close,
                color: (last.change ?? 0) < 0 ? colors.downMark : colors.upText,
                lineWidth: 1,
                lineStyle: lwc.LineStyle.Dotted,
                axisLabelVisible: true,
              });
            }
            if (last?.inProgress) {
              lwc.createSeriesMarkers(series, [
                {
                  time: last.time,
                  position: 'aboveBar',
                  shape: 'circle',
                  color: colors.sub,
                  text: '진행 중',
                  size: 0.6,
                },
              ]);
            }
          } else if (s.type === 'volume') {
            series = api.addSeries(
              lwc.HistogramSeries,
              {
                color: colors.volume,
                priceFormat: fmt('volume'),
                priceLineVisible: false,
                lastValueVisible: false,
              },
              paneIndex,
            );
            series.setData(s.data);
          } else if (s.type === 'signed') {
            series = api.addSeries(
              lwc.HistogramSeries,
              {
                priceFormat: fmt(s.format),
                priceLineVisible: false,
                lastValueVisible: false,
                base: 0,
              },
              paneIndex,
            );
            series.setData(
              s.data.map(({ time, value }) => ({
                time,
                value,
                color: value >= 0 ? colors.upMark : colors.downMark,
              })),
            );
            series.createPriceLine({
              price: 0,
              color: colors.ink,
              lineWidth: 1,
              lineStyle: lwc.LineStyle.Solid,
              axisLabelVisible: false,
            });
          } else {
            const options = {
              color: s.color,
              lineWidth: 2 as const,
              priceFormat: fmt(s.format),
              priceLineVisible: false,
              crosshairMarkerRadius: 5,
            };
            series =
              s.type === 'area'
                ? api.addSeries(
                    lwc.AreaSeries,
                    {
                      ...options,
                      lineColor: s.color,
                      topColor: `${s.color}10`,
                      bottomColor: `${s.color}40`,
                      invertFilledArea: true,
                    },
                    paneIndex,
                  )
                : api.addSeries(lwc.LineSeries, options, paneIndex);
            series.setData(s.data);
            if (s.base !== undefined) {
              series.createPriceLine({
                price: s.base,
                color: colors.sub,
                lineWidth: 1,
                lineStyle: lwc.LineStyle.Dashed,
                axisLabelVisible: false,
              });
            }
            if (s.dots?.length) {
              lwc.createSeriesMarkers(
                series,
                s.dots.map((time) => ({
                  time,
                  position: 'inBar' as const,
                  shape: 'circle' as const,
                  color: s.color,
                  size: 0.8,
                })),
              );
            }
          }
          all.push({ spec: s, series });
        }
      });

      const panes = api.panes();
      spec.panes.forEach((pane, index) => {
        panes[index]?.setStretchFactor(pane.weight ?? 1);
        if (pane.label && panes[index]) {
          lwc.createTextWatermark(panes[index], {
            horzAlign: 'left',
            vertAlign: 'top',
            lines: [
              {
                text: pane.label,
                color: colors.sub,
                fontSize: large ? 13 : 12,
              },
            ],
          });
        }
      });

      const count = Math.max(
        ...spec.panes.flatMap((p) => p.series.map((s) => s.data.length)),
      );
      const reset = () => {
        const fits = spec.minBarPx
          ? Math.floor(container.clientWidth / spec.minBarPx)
          : count;
        const bars = Math.min(spec.visibleBars ?? count, fits);
        if (bars < count || spec.minBarPx) {
          api.timeScale().setVisibleLogicalRange({
            from: count - bars - 0.5,
            to: count + 2.5,
          });
        } else {
          api.timeScale().fitContent();
        }
        for (const { series } of all) {
          series.priceScale().applyOptions({ autoScale: true });
        }
      };
      // The visible range, for a reader or a test to check zoom and pan
      const showRange = () => {
        const range = api.timeScale().getVisibleLogicalRange();
        if (range) {
          container.dataset.range = `${range.from.toFixed(1)}..${range.to.toFixed(1)}`;
        }
      };
      api.timeScale().subscribeVisibleLogicalRangeChange(showRange);
      reset();
      showRange();

      api.subscribeCrosshairMove((param: MouseEventParams) => {
        if (!param.time || !param.point) {
          setTip(null);
          return;
        }
        const date = timeText(param.time);
        const rows: Row[] = [];
        let title = unitText(date, spec.unit);
        for (const { spec: s, series } of all) {
          if (s.type === 'candles') {
            const candle = s.data.find((c) => c.time === date);
            if (!candle) continue;
            if (spec.unit !== 'day') {
              title = `${unitText(date, spec.unit)} (${formatShortDate(candle.from)}–${formatShortDate(candle.to)})`;
            }
            if (candle.inProgress) title += ' · 진행 중';
            rows.push(
              { label: '시가', value: formatPrice(candle.open) },
              { label: '고가', value: formatPrice(candle.high) },
              { label: '저가', value: formatPrice(candle.low) },
              { label: '종가', value: formatPrice(candle.close) },
              {
                label: '전 봉 대비',
                value:
                  candle.change === null ? '—' : formatPercent(candle.change),
                tone: tone(candle.change),
              },
            );
            continue;
          }
          const datum = param.seriesData.get(series) as
            | { value?: number }
            | undefined;
          if (datum?.value === undefined) continue;
          const format = s.type === 'volume' ? 'volume' : s.format;
          rows.push({
            label: s.label,
            value: formatValue(datum.value, format),
            tone:
              format === 'percent' || format === 'score'
                ? tone(datum.value)
                : undefined,
          });
        }
        setTip({ x: param.point.x, title, rows, note: spec.notes?.[date] });
      });

      if (large) {
        setControls({
          reset,
          zoom: (factor: number) => {
            const range = api.timeScale().getVisibleLogicalRange();
            if (!range) return;
            const centre = (range.from + range.to) / 2;
            const half = (range.to - range.from) / 2 / factor;
            api.timeScale().setVisibleLogicalRange({
              from: centre - half,
              to: centre + half,
            });
          },
        });
      }
    });

    return () => {
      disposed = true;
      chart?.remove();
      setControls(null);
    };
  }, [spec, mode]);

  useRegisterControls(mode === 'large' ? controls : null);

  const style = useMemo(
    () =>
      mode === 'large'
        ? { position: 'absolute' as const, inset: 0 }
        : undefined,
    [mode],
  );

  return (
    <div className={css({ position: 'relative', minWidth: '0' })} style={style}>
      <div
        ref={box}
        role="img"
        aria-label={label}
        data-chart={mode}
        className={
          mode === 'inline'
            ? css({
                width: '100%',
                height: 'var(--h-base)',
                lg: { height: 'var(--h-lg)' },
              })
            : css({ width: '100%', height: '100%', touchAction: 'none' })
        }
        style={
          height
            ? ({
                '--h-base': `${height.base}px`,
                '--h-lg': `${height.lg}px`,
              } as React.CSSProperties)
            : undefined
        }
      />
      {tip && (
        <div
          role="status"
          className={css({
            position: 'absolute',
            top: '2',
            zIndex: '3',
            pointerEvents: 'none',
            bg: 'panel',
            borderRadius: '12px',
            boxShadow: '0 4px 16px rgb(16 20 28 / 0.14)',
            border: '1px solid',
            borderColor: 'line',
            paddingInline: '3',
            paddingBlock: '2',
            fontSize: '13px',
            minWidth: '150px',
            maxWidth: '240px',
          })}
          style={
            tip.x > (box.current?.clientWidth ?? 0) / 2
              ? { left: Math.max(8, tip.x - 250) }
              : {
                  left: Math.min(
                    tip.x + 16,
                    (box.current?.clientWidth ?? 0) - 160,
                  ),
                }
          }
        >
          <p className={css({ fontWeight: '700', marginBottom: '1' })}>
            {tip.title}
          </p>
          <dl
            className={css({
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              columnGap: '3',
              rowGap: '0.5',
            })}
          >
            {tip.rows.map((row) => (
              <div key={row.label} className={css({ display: 'contents' })}>
                <dt className={css({ color: 'sub' })}>{row.label}</dt>
                <dd
                  className={css({
                    textAlign: 'right',
                    fontWeight: '600',
                    color:
                      row.tone === 'up'
                        ? 'upText'
                        : row.tone === 'down'
                          ? 'downText'
                          : 'ink',
                  })}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
          {tip.note && (
            <p
              className={css({
                marginTop: '1.5',
                paddingTop: '1.5',
                borderTop: '1px solid',
                borderColor: 'line',
                color: 'ink',
                whiteSpace: 'pre-line',
              })}
            >
              {tip.note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
