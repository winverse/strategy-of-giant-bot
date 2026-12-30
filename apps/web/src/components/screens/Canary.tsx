'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { Bird, Warning } from '@/components/icons';
import { Names, Tile, When } from '@/components/parts';
import { useUi } from '@/components/Settings';
import { Spoken } from '@/components/Spoken';
import type { Gauge } from '@/lib/api';
import { UNEMPLOYMENT } from '@/lib/strategies';
import { signed, usd } from '@/lib/ui';
import type { CanaryView } from '@/lib/views';
import type { Word } from '@/lib/words';

function Arc({ from, to, color }: { from: number; to: number; color: string }) {
  return (
    to > from && (
      <path
        d="M20 100A80 80 0 0 1 180 100"
        pathLength="100"
        fill="none"
        stroke={`var(--${color})`}
        strokeWidth="16"
        strokeDasharray={`${to - from} 200`}
        strokeDashoffset={-from}
      />
    )
  );
}

function Dial({ view }: { view: CanaryView }) {
  const { t } = useUi();
  const flee = view.history[view.history.length - 1].defense;
  const all = view.rows.length;
  const out = view.rows.filter(({ defense }) => defense === 100).length;
  const stay = view.rows.filter(({ defense }) => defense === 0).length;

  return (
    <div className="gauge">
      <div className="dial">
        <svg viewBox="0 0 200 112" aria-hidden="true">
          <Arc from={0} to={flee} color="flee" />
          <Arc from={flee} to={100} color="stay" />
        </svg>
        <p>
          <span>{t('flee')}</span>
          <b>{flee}%</b>
        </p>
      </div>
      <dl>
        {(
          [
            ['flee', flee],
            ['stay', 100 - flee],
          ] as const
        ).map(([word, value]) => (
          <div key={word}>
            <dt>
              <i style={{ background: `var(--${word})` }} />
              {t(word)}
            </dt>
            <dd>{value}%</dd>
          </div>
        ))}
        <p className="b">
          {t('fleeCount', { n: all, a: out, b: all - out - stay, c: stay })}
        </p>
        <p className="sub">{t('gaugeNote', { n: all })}</p>
      </dl>
    </div>
  );
}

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

const AXIS = 36;
function Months({ history }: { history: CanaryView['history'] }) {
  const ui = useUi();
  const count = history.length;
  const { at, props } = useReading(count, (part, el) =>
    Math.floor(
      ((part * el.clientWidth - AXIS) / (el.clientWidth - AXIS)) * count,
    ),
  );
  const tip = useTip(at === null ? null : (at + 0.5) / count);

  return (
    <>
      <div
        className="months"
        role="img"
        aria-label={history
          .map(({ month, defense }) => `${ui.month(month)} ${defense}%`)
          .join(', ')}
        {...props}
      >
        {[100, 50, 0].map((v) => (
          <span key={v} className="line" style={{ bottom: 24 + v * 1.6 }}>
            <em>{v}%</em>
          </span>
        ))}
        <div className="cols">
          {history.map(({ month, defense }, i) => (
            <i
              key={month}
              className={i === at ? 'on' : undefined}
              style={{ height: defense * 1.6 }}
            />
          ))}
        </div>
        {history.map(
          ({ month }, i) =>
            (count - 1 - i) % 6 === 0 && (
              <span
                key={month}
                className="tick"
                style={{
                  left: `calc(${AXIS}px + (100% - ${AXIS}px) * ${(i + 0.5) / count})`,
                }}
              >
                {ui.month(month)}
              </span>
            ),
        )}
        {at !== null && (
          <div className="tip" ref={tip}>
            <b>{ui.month(history[at].month)}</b>
            <div>
              <span>{ui.t('flee')}</span>
              <b>{history[at].defense}%</b>
            </div>
            <div>
              <span>{ui.t('stay')}</span>
              <b>{100 - history[at].defense}%</b>
            </div>
          </div>
        )}
      </div>
      <Spoken>
        {at !== null &&
          `${ui.month(history[at].month)}, ${ui.t('flee')} ${history[at].defense}%`}
      </Spoken>
    </>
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
function GaugeChart({ gauge }: { gauge: Gauge }) {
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
            opacity=".55"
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
  const { id, rows, isRisky } = gauge;
  const [date, value, threshold] = rows[rows.length - 1];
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
      <p>
        <b>{text.value(value)}</b>
        <span className="sub">{t(beside, { v: text.value(threshold) })}</span>
      </p>
      <GaugeChart gauge={gauge} />
      <p className="ends sub">
        <span>{ui.month(rows[0][0])}</span>
        <span>{id === 'jobs' ? ui.month(date) : ui.day(date)}</span>
      </p>
      <p className="uses">
        {gauge.usedBy.map((name) => (
          <Link key={name} href={`${ui.path(name)}?detail=rules`}>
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
      <div className="half">
        <section className="panel">
          <div className="headbar">
            <div>
              <h1 className="h2">{t('canary')}</h1>
              <When asOf={view.asOf} />
            </div>
          </div>
          <Dial view={view} />
        </section>
        <section className="panel">
          <h2 className="h2" style={{ marginBottom: 12 }}>
            {t('fleeHistory')}
          </h2>
          <Months history={view.history} />
        </section>
      </div>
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
