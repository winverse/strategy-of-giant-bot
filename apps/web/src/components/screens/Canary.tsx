'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { Bird, Warning } from '@/components/icons';
import { Names, PeriodChoice, Stack, Tile, When } from '@/components/parts';
import { useSettings, useUi } from '@/components/Settings';
import { Spoken } from '@/components/Spoken';
import type { Gauge } from '@/lib/api';
import { CAUTION, FALL, soften, spellsOf } from '@/lib/caution';
import { type Period, startOf } from '@/lib/series';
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

// Heights of the price above and the share in defense under it
const HIGH = 180;
const LOW = 96;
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

// The S&P 500 with the careful days behind it, over the share in defense that
// makes them careful
function CarefulChart({
  dates,
  flee,
  spy,
}: {
  dates: string[];
  flee: number[];
  spy: number[];
}) {
  const ui = useUi();
  const { t } = ui;
  const count = dates.length;
  const { at, props } = useReading(count, (part) =>
    Math.round(part * (count - 1)),
  );
  const part = (i: number) => i / (count - 1);
  const tip = useTip(at === null ? null : part(at));
  const high = Math.max(...spy);
  const low = Math.min(...spy);
  const ySpy = (value: number) =>
    8 + ((high - value) / (high - low || 1)) * (HIGH - 16);
  const yShare = (share: number) => 2 + (1 - share / 100) * (LOW - 4);
  const line = (values: number[], place: (value: number) => number) =>
    values
      .map(
        (value, i) =>
          `${i ? 'L' : 'M'}${(part(i) * 1000).toFixed(1)} ${place(value).toFixed(1)}`,
      )
      .join('');
  // The latest day has no next one to reach to, so it takes the step before it
  const spells = spellsOf(flee).map(({ from, to }) => ({
    from: Math.min(from, count - 2),
    to: Math.min(to, count - 1),
  }));
  const ticks = ticksOf(dates);
  const last = Math.round(flee[count - 1]);

  return (
    <>
      <div
        className="careful"
        role="img"
        aria-label={`S&P 500 ${usd(spy[count - 1])}, ${t('inDefense')} ${last}%`}
      >
        <div className="field" {...props}>
          {spells.map(({ from, to }) => (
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
            viewBox={`0 0 1000 ${HIGH}`}
            preserveAspectRatio="none"
            style={{ height: HIGH }}
            aria-hidden="true"
          >
            <path className="draw" d={line(spy, ySpy)} stroke="var(--text)" />
          </svg>
          <p className="name">
            <span className="sub">{t('inDefense')}</span>{' '}
            <b className="is-sell">{last}%</b>
          </p>
          <div className="under">
            <svg
              viewBox={`0 0 1000 ${LOW}`}
              preserveAspectRatio="none"
              style={{ height: LOW }}
              aria-hidden="true"
            >
              <path
                d={`M0 ${yShare(CAUTION)}H1000`}
                stroke="var(--sub)"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                className="draw"
                // Corners rounded by a few days over years; the tip has the
                // figures
                d={line(soften(flee, Math.round(count / 300)), yShare)}
                stroke="var(--flee)"
              />
            </svg>
            <div className="side-axis" aria-hidden="true">
              {[100, CAUTION, 0].map((v) => (
                <span key={v} style={{ top: yShare(v) }}>
                  {v}%
                </span>
              ))}
            </div>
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
                  <span>S&P 500 (SPY)</span>
                  <b>{usd(spy[at])}</b>
                </div>
                <div>
                  <span>{t('inDefense')}</span>
                  <b>{Math.round(flee[at])}%</b>
                </div>
              </div>
            </>
          )}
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
          `${ui.day(dates[at], true)}, S&P 500 ${usd(spy[at])}, ${t('inDefense')} ${Math.round(flee[at])}%`}
      </Spoken>
    </>
  );
}

// What to do now, and how often the days like this went wrong
function Verdict({ view }: { view: CanaryView }) {
  const ui = useUi();
  const { t } = ui;
  const { careful, falls, dates, asOf } = view;
  const rates = (
    [
      ['usual', falls.usual, !careful],
      ['careful', falls.careful, careful],
    ] as const
  ).flatMap(([side, rate, now]) =>
    rate === null ? [] : [{ side, rate, now }],
  );

  return (
    <section className="panel">
      <When asOf={asOf} />
      <div className="verdict">
        <div>
          <h1>
            {t('nowIs')}{' '}
            <span className={careful ? 'is-sell' : undefined}>
              {t(careful ? 'careful' : 'usual')}
            </span>
          </h1>
          <p>{t(careful ? 'carefulDo' : 'usualDo', { v: FALL })}</p>
        </div>
        <div>
          <h2>{t('fellOften', { v: FALL })}</h2>
          <dl className="odds">
            {rates.map(({ side, rate, now }) => (
              <div key={side} className={now ? 'on' : undefined}>
                <dt>{t(`${side}Days`)}</dt>
                <dd>
                  <span aria-hidden="true">
                    <i style={{ width: `${rate}%` }} />
                  </span>
                  <b>{rate}%</b>
                </dd>
              </div>
            ))}
          </dl>
          <p className="sub">
            {t('fellNote', {
              // The first is the last close of the year before
              a: dates[1].slice(0, 4),
              b: asOf.slice(0, 4),
            })}
          </p>
        </div>
      </div>
    </section>
  );
}

function History({ view }: { view: CanaryView }) {
  const { t } = useUi();
  const [period, setPeriod] = useState<Period>('p1y');
  const { dates, flee, spy } = view;
  const from = startOf(dates, period);

  return (
    <section className="panel">
      <div className="headbar">
        <h2 className="h2">{t('carefulChart')}</h2>
        <PeriodChoice value={period} onChange={setPeriod} />
      </div>
      <CarefulChart
        dates={dates.slice(from)}
        flee={flee.slice(from)}
        spy={spy.slice(from)}
      />
      <p className="row sub key">
        <span className="row">
          <i className="zone" />
          {t('carefulFrom', { v: CAUTION })}
        </span>
      </p>
      <p className="sub hint0">{t('gaugeNote', { n: view.rows.length })}</p>
    </section>
  );
}

// A strategy trades on its own day whatever the canary says
const nearest = 3;
function NextDays({ days }: { days: CanaryView['days'] }) {
  const ui = useUi();
  const { t } = ui;
  const { watched } = useSettings();
  const byDay = days.toSorted((a, b) => a.next.localeCompare(b.next));
  const mine = byDay.filter(({ name }) => watched.includes(name));
  const shown = mine.length ? mine : byDay.slice(0, nearest);

  return (
    <section className="panel">
      <h2 className="h2">{t(mine.length ? 'myDays' : 'nextDays')}</h2>
      <ul className="soon">
        {shown.map(({ name, holdings, next }) => (
          <li key={name}>
            <Link className="row" href={ui.path(name)}>
              <Tile name={name} />
              <Names name={name} />
            </Link>
            <Stack holdings={holdings} />
            <b>{ui.day(next)}</b>
          </li>
        ))}
      </ul>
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
                {ui.score(bird.score, bird.measure)}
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
      <Verdict view={view} />
      <History view={view} />
      <NextDays days={view.days} />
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
