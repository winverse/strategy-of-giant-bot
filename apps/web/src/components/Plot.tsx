'use client';

import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { useUi } from '@/components/Settings';
import { Spoken } from '@/components/Spoken';
import { pct } from '@/lib/ui';

export type Series = {
  name: string;
  // For a phone, where the full one does not fit
  short?: string;
  // Percent by day, the same days for every series
  values: number[];
  color: string;
  width?: number;
  dash?: boolean;
  // Named at its end
  label?: boolean;
};

const LABEL = 18;
let pen: CanvasRenderingContext2D | null = null;
const widthOf = (text: string, font: string) => {
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * 8;
  pen.font = `600 13px ${font}`;
  return pen.measureText(text).width;
};

// Nearest 1, 2 or 5 times a power of ten that makes about four grid lines
const stepOf = (span: number) => {
  const raw = span / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((k) => k * power).find((step) => step >= raw) ?? raw;
};

// Lines over the same days. It fills the height it is given, at least `height`
export function Plot({
  dates,
  series,
  height,
  area = false,
  floor = false,
  early = 0,
  onRead,
}: {
  dates: string[];
  series: Series[];
  // Below 700 px, and from there
  height: [number, number];
  area?: boolean;
  // Values never pass zero, so no room is left above it
  floor?: boolean;
  // Days before the strategy was published, shaded
  early?: number;
  onRead?: (index: number | null) => void;
}) {
  const ui = useUi();
  const box = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number; font: string }>();
  const [at, setAt] = useState<number | null>(null);
  const last = useRef(dates.length - 1);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () =>
      setSize({
        w: el.clientWidth,
        h: el.clientHeight,
        font: getComputedStyle(el).fontFamily,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const count = dates.length;
  const read = (index: number | null) => {
    if (index !== null) last.current = index;
    setAt(index);
    onRead?.(index);
  };

  const phone = (size?.w ?? 0) < 520;
  const named = series.filter((s) => s.label);
  const nameOf = (s: Series) =>
    phone
      ? (s.short ?? s.name)
      : `${s.name} ${pct(s.values[s.values.length - 1], 1)}`;
  const right =
    size && named.length
      ? Math.ceil(
          Math.max(...named.map((s) => widthOf(nameOf(s), size.font))),
        ) + 26
      : 52;
  const W = Math.max(1, (size?.w ?? 0) - right);
  const H = (size?.h ?? height[0]) - 26;
  const x = (i: number) => (i / (count - 1 || 1)) * W;

  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const left = event.currentTarget.getBoundingClientRect().left;
    const part = Math.max(0, Math.min(1, (event.clientX - left) / W));
    read(Math.round(part * (count - 1)));
  };
  const key = (event: React.KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      PageDown: -21,
      PageUp: 21,
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const from = Math.min(last.current, count - 1);
    read(Math.max(0, Math.min(count - 1, from + step)));
  };

  useLayoutEffect(() => {
    const el = tip.current;
    if (!el || at === null || !size) return;
    const wide = el.offsetWidth;
    const place = x(at) > W / 2 ? x(at) - wide - 12 : x(at) + 12;
    el.style.left = `${Math.max(0, Math.min(size.w - wide, place))}px`;
  });

  const draw = () => {
    const all = series.flatMap((s) => s.values);
    let high = Math.max(0, ...all);
    let low = Math.min(0, ...all);
    if (!floor) {
      const pad = (high - low) * 0.06 || 1;
      high += pad;
      low -= pad;
    }
    const y = (value: number) =>
      8 + ((high - value) / (high - low || 1)) * (H - 14);
    const skip = Math.max(1, Math.ceil(count / 240));
    const path = (values: number[]) =>
      values
        .map((value, i) =>
          i % skip === 0 || i === count - 1
            ? `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`
            : '',
        )
        .join('');

    const gap = stepOf(high - low || 1);
    const lines: number[] = [];
    for (let v = Math.ceil(low / gap) * gap; v <= high; v += gap)
      lines.push(Number(v.toFixed(6)));

    const long = count > 400;
    const unit = long ? 4 : count > 30 ? 7 : 10;
    const starts = dates.flatMap((date, i) =>
      i && date.slice(0, unit) !== dates[i - 1].slice(0, unit) ? [i] : [],
    );
    const each = Math.ceil(starts.length / (phone ? 5 : 8));
    const ticks = starts
      .filter((i, k) => k % each === 0 && x(i) > 16 && x(i) < W - 16)
      .map((i) => ({
        i,
        text: long
          ? dates[i].slice(0, 4)
          : unit === 7
            ? ui.monthOnly(dates[i])
            : ui.day(dates[i]),
      }));

    // Names stand at their line's end, pushed apart where they would touch
    const ends = named
      .map((s) => ({ s, y: y(s.values[s.values.length - 1]) }))
      .sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k += 1)
      ends[k].y = Math.max(ends[k].y, ends[k - 1].y + LABEL);
    if ((ends[ends.length - 1]?.y ?? 0) > H - 4)
      for (let k = ends.length - 1; k >= 0; k -= 1)
        ends[k].y = Math.min(ends[k].y, (ends[k + 1]?.y ?? H + 14) - LABEL);

    return (
      <>
        {early > 0 && (
          <>
            <span
              className="early"
              style={{ width: x(Math.min(early, count - 1)), height: H }}
            />
            {!floor && <span className="early-tag">{ui.t('early')}</span>}
          </>
        )}
        <svg aria-hidden="true">
          {lines.map((v) => (
            <path
              key={v}
              d={`M0 ${y(v)}H${W}`}
              stroke={v === 0 ? 'var(--axis)' : 'var(--line)'}
              strokeDasharray={v === 0 ? '3 3' : undefined}
            />
          ))}
          {area && (
            <path
              d={`${path(series[0].values)}L${W} ${y(0)}L0 ${y(0)}z`}
              fill={series[0].color}
              opacity=".1"
            />
          )}
          {series.toReversed().map((s) => (
            <path
              key={s.name}
              d={path(s.values)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeLinejoin="round"
              strokeDasharray={s.dash ? '5 4' : undefined}
            />
          ))}
        </svg>
        {ends.map((end) => (
          <span
            key={end.s.name}
            className="tag"
            style={{ left: W + 8, top: end.y }}
          >
            <i className="dot" style={{ background: end.s.color }} />
            {nameOf(end.s)}
          </span>
        ))}
        {lines.map((v) => (
          <span
            key={v}
            className={`grid ${named.length ? 'in' : ''}`}
            style={{
              left: named.length ? 0 : W + 8,
              top: y(v) - (named.length ? 9 : 0),
            }}
          >
            {v < 0 ? '−' : ''}
            {Math.abs(v)}%
          </span>
        ))}
        {ticks.map(({ i, text }) => (
          <span key={i} className="tick" style={{ left: x(i) }}>
            {text}
          </span>
        ))}
        {at !== null && at < count && (
          <>
            <span className="guide" style={{ height: H, left: x(at) }} />
            <div className="tip" ref={tip}>
              <b>{ui.day(dates[at], true)}</b>
              {series
                .toSorted((a, b) => b.values[at] - a.values[at])
                .map((s) => (
                  <div key={s.name}>
                    <span>{s.name}</span>
                    <b>{pct(s.values[at])}</b>
                  </div>
                ))}
            </div>
          </>
        )}
      </>
    );
  };

  return (
    <>
      <div
        ref={box}
        className="plot"
        role="img"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: arrow keys read each day
        tabIndex={0}
        aria-label={series
          .map((s) => `${s.name} ${pct(s.values[s.values.length - 1])}`)
          .join(', ')}
        style={
          {
            '--low': `${height[0]}px`,
            '--tall': `${height[1]}px`,
          } as CSSProperties
        }
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => read(null)}
        onPointerCancel={() => read(null)}
        onKeyDown={key}
        onBlur={() => read(null)}
      >
        {size && draw()}
      </div>
      <Spoken>
        {at !== null &&
          at < count &&
          [
            ui.day(dates[at], true),
            ...series.map((s) => `${s.name} ${pct(s.values[at])}`),
          ].join(', ')}
      </Spoken>
    </>
  );
}
