'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { Bird, Warning } from '@/components/icons';
import { Names, Pct, PeriodChoice, Tile, When } from '@/components/parts';
import { useUi } from '@/components/Settings';
import { Spoken } from '@/components/Spoken';
import type { Gauge } from '@/lib/api';
import { crossesOf, leadsOf, markedOf, soften } from '@/lib/crosses';
import { type Period, returnOf, startOf } from '@/lib/series';
import { UNEMPLOYMENT } from '@/lib/strategies';
import { signed, usd } from '@/lib/ui';
import type { CanaryView } from '@/lib/views';
import type { Word } from '@/lib/words';

// Keeps a tip inside its box, on the side with more room
const useTip = (x: number | null) => {
  const tip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = tip.current;
    const box = el?.parentElement;
    if (!el || !box || x === null) return;
    const wide = el.offsetWidth;
    const at = x * box.clientWidth;
    const place = x > 0.5 ? at - wide - 14 : at + 14;
    el.style.left = `${Math.max(0, Math.min(box.clientWidth - wide, place))}px`;
  });
  return tip;
};

const arrows: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  PageDown: -21,
  PageUp: 21,
};
// Pointer and arrow keys over `count` places. `placeOf` turns the pointer's
// share of the width into one of them
const useReading = (
  count: number,
  placeOf: (part: number, el: Element) => number,
) => {
  const [at, setAt] = useState<number | null>(null);
  const last = useRef(count - 1);
  const read = (place: number) => {
    last.current = Math.max(0, Math.min(count - 1, place));
    setAt(last.current);
  };
  const point = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    read(placeOf((event.clientX - box.left) / box.width, event.currentTarget));
  };
  const hide = () => setAt(null);

  return {
    at,
    props: {
      tabIndex: 0,
      onPointerMove: point,
      onPointerDown: point,
      onPointerLeave: hide,
      onPointerCancel: hide,
      onBlur: hide,
      onKeyDown: (event: React.KeyboardEvent) => {
        const step = arrows[event.key];
        if (!step) return;
        event.preventDefault();
        read(at === null ? last.current : last.current + step);
      },
    } as const,
  };
};

const HIGH = 200;
const LOW = 110;
const percent = (part: number) => `${(part * 100).toFixed(2)}%`;
// A year or month where it starts, no more than fit
const ticksOf = (dates: string[]) => {
  const long = dates.length > 400;
  const unit = long ? 4 : dates.length > 30 ? 7 : 10;
  const starts = dates.flatMap((date, i) =>
    i && date.slice(0, unit) !== dates[i - 1].slice(0, unit) ? [i] : [],
  );
  const each = Math.ceil(starts.length / 6);
  return { long, unit, at: starts.filter((_, k) => k % each === 0) };
};

// Stepping aside against buying, day by day, over the S&P 500 in the same days
function Crossing({
  dates,
  flee,
  leads,
  spy,
  crosses,
}: {
  dates: string[];
  flee: number[];
  leads: boolean[];
  spy: number[];
  crosses: number[];
}) {
  const ui = useUi();
  const { t } = ui;
  const count = dates.length;
  const { at, props } = useReading(count, (part) =>
    Math.round(part * (count - 1)),
  );
  const part = (i: number) => i / (count - 1);
  const tip = useTip(at === null ? null : part(at));
  const x = (i: number) => (part(i) * 1000).toFixed(1);
  const high = Math.max(...spy);
  const low = Math.min(...spy);
  const ySpy = (value: number) =>
    8 + ((high - value) / (high - low || 1)) * (LOW - 16);
  const y = (share: number) => HIGH - (share / 100) * HIGH;
  const line = (values: number[], place: (value: number) => number) =>
    values
      .map((value, i) => `${i ? 'L' : 'M'}${x(i)} ${place(value).toFixed(1)}`)
      .join('');
  // Corners rounded by under a hundredth of the width; the tip has the figures
  const soft = soften(flee, Math.min(10, Math.round(count / 120)));
  const softLeads = leadsOf(soft);
  const softCrosses = crossesOf(softLeads);
  // Between the two lines, in the colour of the one on top
  const areas = [0, ...softCrosses].map((from, k) => {
    const to = softCrosses[k] ?? count - 1;
    const days = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const side = (value: (i: number) => number, all: number[]) =>
      all.map((i) => `${x(i)} ${y(value(i)).toFixed(1)}`).join('L');
    return {
      from,
      flee: softLeads[from],
      d: `M${side((i) => soft[i], days)}L${side((i) => 100 - soft[i], days.toReversed())}z`,
    };
  });
  // A dot sits where the drawn lines meet. A lead of a few days is rounded off
  // the lines; the bands and the list below still have it
  const dots = markedOf(crosses, count).flatMap((cross) => {
    const near = softCrosses.filter((i) => Math.abs(i - cross) <= 12);
    return near.length
      ? [
          {
            cross,
            at: near.reduce((a, b) =>
              Math.abs(b - cross) < Math.abs(a - cross) ? b : a,
            ),
          },
        ]
      : [];
  });

  // Stretches where stepping aside leads
  const edges = [0, ...crosses, count - 1];
  const zones = edges.slice(1).flatMap((to, k) => {
    const from = edges[k];
    return to > from && leads[from] ? [{ from, to }] : [];
  });
  const ticks = ticksOf(dates);
  const last = flee[count - 1];

  return (
    <>
      <div
        className="crossing"
        role="img"
        aria-label={`${t('fleeLine')} ${Math.round(last)}%, ${t('stayLine')} ${100 - Math.round(last)}%`}
      >
        <div className="field" {...props}>
          <svg
            viewBox={`0 0 1000 ${HIGH}`}
            preserveAspectRatio="none"
            style={{ height: HIGH }}
            aria-hidden="true"
          >
            {areas.map(({ from, flee: leading, d }) => (
              <path
                key={from}
                d={d}
                fill={`var(--${leading ? 'flee' : 'stay'})`}
                opacity=".13"
              />
            ))}
            <path
              d={`M0 ${HIGH / 2}H1000`}
              stroke="var(--axis)"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <path
              className="draw"
              d={line(soft, (v) => y(100 - v))}
              stroke="var(--stay)"
            />
            <path className="draw" d={line(soft, y)} stroke="var(--flee)" />
          </svg>
          {dots.map(({ cross, at: place }) => (
            <i
              key={cross}
              className={`dotted ${leads[cross] ? 'flee' : 'stay'}`}
              style={{ left: percent(part(place)), top: HIGH / 2 }}
            />
          ))}
          <p className="sub name">S&P 500 (SPY)</p>
          <div className="under">
            {zones.map(({ from, to }) => (
              <i
                key={from}
                className="zoned"
                style={{
                  left: percent(part(from)),
                  width: percent(part(to) - part(from)),
                }}
              />
            ))}
            <svg
              viewBox={`0 0 1000 ${LOW}`}
              preserveAspectRatio="none"
              style={{ height: LOW }}
              aria-hidden="true"
            >
              <path className="draw" d={line(spy, ySpy)} stroke="var(--text)" />
            </svg>
          </div>
          {at !== null && (
            <>
              <span
                className="guide"
                style={{ height: '100%', left: percent(part(at)) }}
              />
              <div className="tip" ref={tip}>
                <b>{ui.day(dates[at], true)}</b>
                <div>
                  <span>{t('fleeLine')}</span>
                  <b>{Math.round(flee[at])}%</b>
                </div>
                <div>
                  <span>{t('stayLine')}</span>
                  <b>{100 - Math.round(flee[at])}%</b>
                </div>
                <div>
                  <span>SPY</span>
                  <b>{usd(spy[at])}</b>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="side-axis" aria-hidden="true">
          {[100, 50, 0].map((v) => (
            <span key={v} style={{ top: y(v) }}>
              {v}%
            </span>
          ))}
        </div>
        <div className="when-axis" aria-hidden="true">
          {ticks.at
            .filter((i) => part(i) > 0.03 && part(i) < 0.96)
            .map((i) => (
              <span key={i} style={{ left: percent(part(i)) }}>
                {ticks.long
                  ? dates[i].slice(0, 4)
                  : ticks.unit === 7
                    ? ui.monthOnly(dates[i])
                    : ui.day(dates[i])}
              </span>
            ))}
        </div>
      </div>
      <Spoken>
        {at !== null &&
          `${ui.day(dates[at], true)}, ${t('fleeLine')} ${Math.round(flee[at])}%, SPY ${usd(spy[at])}`}
      </Spoken>
    </>
  );
}

const shownCrosses = 6;
function History({ view }: { view: CanaryView }) {
  const ui = useUi();
  const { t } = ui;
  const [period, setPeriod] = useState<Period>('p5y');
  const { dates, flee, spy } = view;
  const end = dates.length - 1;
  const from = startOf(dates, period);
  const leads = leadsOf(flee);
  const all = crossesOf(leads);
  const inside = all.filter((i) => i > from);
  const now = Math.round(flee[end]);
  const latest = all[all.length - 1];
  const total = view.rows.length;
  const out = view.rows.filter(({ defense }) => defense === 100).length;
  const stay = view.rows.filter(({ defense }) => defense === 0).length;

  return (
    <section className="panel">
      <div className="headbar">
        <div>
          <h1 className="h2">{t('canary')}</h1>
          <When asOf={view.asOf} />
        </div>
        <PeriodChoice value={period} onChange={setPeriod} />
      </div>
      <div className="versus">
        {(
          [
            ['flee', now],
            ['stay', 100 - now],
          ] as const
        ).map(([side, share]) => (
          <p key={side}>
            <span>
              <i style={{ background: `var(--${side})` }} />
              {t(side)}
            </span>
            <b
              className={share >= 50 ? 'most' : undefined}
              style={{ color: `var(--${side}-on)` }}
            >
              {share}%
            </b>
          </p>
        ))}
        {latest !== undefined && (
          <p className="b last">
            {t(flee[latest] > 50 ? 'fleeSince' : 'staySince', {
              d: ui.day(dates[latest], true),
            })}
          </p>
        )}
      </div>
      <Crossing
        dates={dates.slice(from)}
        flee={flee.slice(from)}
        leads={leads.slice(from)}
        spy={spy.slice(from)}
        crosses={inside.map((i) => i - from)}
      />
      <p className="row sub key">
        <span className="row">
          <i className="zone" />
          {t('fleeZone')}
        </span>
      </p>
      <h2 className="h3 turns-head">{t('crosses', { n: inside.length })}</h2>
      {inside.length ? (
        <ul className="turns">
          {inside
            .slice(-shownCrosses)
            .reverse()
            .map((i) => {
              const next = all[all.indexOf(i) + 1];
              const toFlee = flee[i] > 50;
              return (
                <li key={i}>
                  <span className="sub">{ui.day(dates[i], true)}</span>
                  <b>
                    <i
                      style={{
                        background: `var(--${toFlee ? 'flee' : 'stay'})`,
                      }}
                    />
                    {t(toFlee ? 'toFlee' : 'toStay')}
                  </b>
                  <span>
                    <span className="sub">
                      {t(next === undefined ? 'spySince' : 'spyUntil')}
                    </span>{' '}
                    <Pct value={returnOf(spy, i, next ?? end)} />
                  </span>
                </li>
              );
            })}
        </ul>
      ) : (
        <p className="sub">{t('noCross')}</p>
      )}
      <p className="sub counted">
        {t('fleeCount', { n: total, a: out, b: total - out - stay, c: stay })}
        <br />
        {t('gaugeNote', { n: total })}
      </p>
    </section>
  );
}

const useGaugeText = ({ id }: Gauge) => {
  const ui = useUi();
  return {
    value: (value: number) => {
      if (id === 'spy') return usd(value);
      if (id === 'jobs') return `${value.toFixed(1)}%`;
      return signed(value, id === 'edge' ? ui.t('points') : '');
    },
    day: (date: string) =>
      id === 'jobs' ? ui.month(date) : ui.day(date, true),
  };
};

// A line, the threshold that turns it, and the risky side between them filled.
// The drawing is stretched to its box, so it needs no measuring
function GaugeChart({ gauge, turn }: { gauge: Gauge; turn?: number }) {
  const { t } = useUi();
  const text = useGaugeText(gauge);
  const { rows, risky, id } = gauge;
  const count = rows.length;
  const { at, props } = useReading(count, (part) =>
    Math.round(part * (count - 1)),
  );
  const tip = useTip(at === null ? null : at / (count - 1));
  const compared = id === 'jobs' || id === 'spy';

  const all = rows.flatMap(([, value, threshold]) => [value, threshold]);
  const high = Math.max(...all);
  const low = Math.min(...all);
  const x = (i: number) => ((i / (count - 1)) * 1000).toFixed(1);
  const y = (value: number) =>
    (5 + ((high - value) / (high - low || 1)) * 86).toFixed(1);
  const line = (pick: (row: Gauge['rows'][number]) => number) =>
    rows.map((row, i) => `${i ? 'L' : 'M'}${x(i)} ${y(pick(row))}`).join('');
  const back = rows
    .map(([, , threshold], i) => `L${x(i)} ${y(threshold)}`)
    .reverse()
    .join('');
  const worse = risky === 'above' ? Math.max : Math.min;

  return (
    <>
      <div
        className="gchart"
        role="img"
        aria-label={`${t(`g_${id}`)} ${text.value(rows[count - 1][1])}`}
        {...props}
      >
        <svg
          viewBox="0 0 1000 96"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d={`${line(([, value, threshold]) => worse(value, threshold))}${back}z`}
            fill="var(--flee)"
            opacity=".3"
          />
          <path
            d={line(([, , threshold]) => threshold)}
            fill="none"
            stroke="var(--sub)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={line(([, value]) => value)}
            fill="none"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {turn !== undefined && (
          <i
            className={`dotted ${gauge.isRisky ? 'flee' : 'stay'}`}
            style={{
              left: `${(turn / (count - 1)) * 100}%`,
              top: Number(y(rows[turn][1])),
            }}
          />
        )}
        {at !== null && (
          <>
            <span
              className="guide"
              style={{ height: 96, left: `${(at / (count - 1)) * 100}%` }}
            />
            <div className="tip" ref={tip}>
              <b>{text.day(rows[at][0])}</b>
              <div>
                {compared && <span>{t(`g_${id}`)}</span>}
                <b>{text.value(rows[at][1])}</b>
              </div>
              {compared && (
                <div>
                  <span>{t('g_avg')}</span>
                  <b>{text.value(rows[at][2])}</b>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <Spoken>
        {at !== null &&
          [
            text.day(rows[at][0]),
            text.value(rows[at][1]),
            ...(compared ? [`${t('g_avg')} ${text.value(rows[at][2])}`] : []),
          ].join(', ')}
      </Spoken>
    </>
  );
}

function GaugeCard({ gauge }: { gauge: Gauge }) {
  const ui = useUi();
  const { t } = ui;
  const text = useGaugeText(gauge);
  const { id, rows, isRisky, since } = gauge;
  const [date, value, threshold] = rows[rows.length - 1];
  const turn = since ? rows.findIndex(([day]) => day === since) : undefined;
  const beside =
    id === 'jobs' ? 'g_avg12' : id === 'spy' ? 'g_avg200' : 'g_zero';

  return (
    <div className="market">
      <div className="row between">
        <h3>{t(`g_${id}`)}</h3>
        <span className="state">
          {isRisky ? <Warning /> : <Bird />}
          {t(isRisky ? 'birdOff' : 'birdOn')}
        </span>
      </div>
      {turn !== undefined && (
        <p className="sub turned">
          {t('since', { d: text.day(rows[turn][0]) })}
        </p>
      )}
      <p>
        <b>{text.value(value)}</b>
        <span className="sub">{t(beside, { v: text.value(threshold) })}</span>
      </p>
      <GaugeChart gauge={gauge} turn={turn} />
      <p className="ends sub">
        <span>{ui.month(rows[0][0])}</span>
        <span>{id === 'jobs' ? ui.month(date) : ui.day(date)}</span>
      </p>
      <p className="uses">
        {gauge.usedBy.map((name) => (
          <Link key={name} href={`${ui.path(name)}/rules`}>
            {ui.label(name)}
          </Link>
        ))}
      </p>
    </div>
  );
}

function Coal({ row }: { row: CanaryView['rows'][number] }) {
  const ui = useUi();
  const { t } = ui;
  return (
    <li className="coal">
      <Link className="row" href={ui.path(row.name)}>
        <Tile name={row.name} />
        <Names name={row.name} />
      </Link>
      <div className={`birds ${row.birds.length > 4 ? 'many' : ''}`}>
        {row.birds.map((bird) => {
          const jobs = bird.name === UNEMPLOYMENT;
          const inside = (
            <>
              {bird.fine ? <Bird /> : <Warning />}
              <b>{jobs ? t('ue') : bird.name}</b>
              <span>
                <em>{t(`b_${bird.measure}` as Word)}</em>{' '}
                {signed(bird.score, ui.unit(bird.measure))}
              </span>
              <span className="sr">{t(bird.fine ? 'birdOn' : 'birdOff')}</span>
            </>
          );
          const className = `bird ${bird.fine ? '' : 'off'}`;
          return jobs ? (
            <span key={bird.name} className={className}>
              {inside}
            </span>
          ) : (
            <Link
              key={bird.name}
              className={className}
              href={ui.path(bird.name)}
            >
              {inside}
            </Link>
          );
        })}
      </div>
      <p className="sub">{t(`c_${row.name}` as Word)}</p>
      <div className="leave">
        <b>{t('fleeAt', { v: row.defense })}</b>
        <span className="sub">{t('basis', { d: ui.day(row.date) })}</span>
        <span className="meter">
          <i style={{ width: `${row.defense}%` }} />
        </span>
      </div>
    </li>
  );
}

export function CanaryScreen({ view }: { view: CanaryView }) {
  const { t } = useUi();
  return (
    <>
      <History view={view} />
      <section className="panel">
        <h2 className="h2">{t('market')}</h2>
        <p className="sub hint0">{t('marketNote')}</p>
        <p className="row sub key">
          <span className="row">
            <i className="dash" />
            {t('g_line')}
          </span>
          <span className="row">
            <i className="zone" />
            {t('g_risk')}
          </span>
        </p>
        <div className="gauges">
          {view.gauges.map((gauge) => (
            <GaugeCard key={gauge.id} gauge={gauge} />
          ))}
        </div>
      </section>
      <section className="panel">
        <h2 className="h2">{t('birds')}</h2>
        <p className="row sub key">
          <span className="row">
            <Bird />
            {t('birdOn')}
          </span>
          <span className="row">
            <Warning />
            {t('birdOff')}
          </span>
        </p>
        <ul>
          {view.rows.map((row) => (
            <Coal key={row.name} row={row} />
          ))}
        </ul>
      </section>
    </>
  );
}
