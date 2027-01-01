'use client';

import Link from 'next/link';
import { type CSSProperties, Fragment, useState } from 'react';
import { Candles, type Tool } from '@/components/Candles';
import { Chips, Choice } from '@/components/Choice';
import { Credit, Names, Pct, Tile } from '@/components/parts';
import { useUi } from '@/components/Settings';
import { BackButton } from '@/components/Shell';
import { HeartButton, WatchRow } from '@/components/Watch';
import type { Quote } from '@/lib/api';
import { kindOf, kinds } from '@/lib/etfs';
import type { Unit } from '@/lib/indicators';
import { type Period, startOf } from '@/lib/series';
import { share, signed, toneOf, usd } from '@/lib/ui';
import type { EtfView } from '@/lib/views';
import type { Word } from '@/lib/words';

export function EtfsScreen({ quotes }: { quotes: Quote[] }) {
  const ui = useUi();
  return (
    <>
      <div className="headbar only-by">
        <h1 className="h2">{ui.t('etf')}</h1>
        <Credit />
      </div>
      {kinds.map((kind) => (
        <section key={kind} className="panel">
          <h2 className="h2" style={{ marginBottom: 4 }}>
            {ui.t(kind)}
          </h2>
          <div className="grid2">
            {quotes
              .filter(({ name }) => kindOf(name) === kind)
              .map(({ name, price, change, recent }) => (
                <WatchRow key={name} name={name} recent={recent}>
                  <b>{usd(price)}</b>
                  <Pct value={change} />
                </WatchRow>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}

const shownHolders = 5;
const changePeriods: Period[] = ['p1m', 'p6m', 'ytd', 'p1y'];

export function Side({ view }: { view: EtfView }) {
  const ui = useUi();
  const { t } = ui;
  const { candles, price } = view;
  const year = candles.slice(-252);
  const high = Math.max(...year.map((bar) => bar.high));
  const low = Math.min(...year.map((bar) => bar.low));
  const dates = candles.map(({ time }) => time);

  return (
    <div className="col">
      <section className="panel">
        <h2 className="h2">{t('heldBy')}</h2>
        {view.holders.slice(0, shownHolders).map((holder) => (
          <Link key={holder.name} className="item" href={ui.path(holder.name)}>
            <Tile name={holder.name} />
            <Names name={holder.name}>
              {holder.measure && holder.score !== null
                ? `${t(`u_${holder.measure}` as Word)} ${signed(holder.score, ui.unit(holder.measure))}`
                : ui.planDay(holder.plan)}
            </Names>
            <span className="num">
              {holder.ratio ? (
                <b>{share(holder.ratio)}</b>
              ) : (
                <span className="sub">{t('heldNone')}</span>
              )}
            </span>
          </Link>
        ))}
      </section>
      <section className="panel">
        <h2 className="h2">{t('range52')}</h2>
        <div className="range">
          <span>
            <i
              style={{
                left: `${((price - low) / (high - low || 1)) * 100}%`,
              }}
            />
          </span>
          <p>
            <b>{usd(low)}</b>
            <b>{usd(high)}</b>
          </p>
        </div>
      </section>
      <section className="panel grow">
        <h2 className="h2">{t('changes')}</h2>
        <dl className="moves">
          {changePeriods.map((period) => {
            const before = candles[startOf(dates, period)].close;
            return (
              <div key={period}>
                <dt>{t(period)}</dt>
                <dd>
                  <Pct value={(price / before - 1) * 100} />
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
    </div>
  );
}

// A narrow screen starts at the latest months
const toEnd = (box: HTMLDivElement | null) => {
  if (box) box.scrollLeft = box.scrollWidth;
};

// How much of it each strategy held month by month, in percent
export function Past({ view }: { view: EtfView }) {
  const ui = useUi();
  const past = view.holders.filter(
    ({ fixed, months }) => fixed || months.some((ratio) => ratio > 0),
  );
  if (!past.length) return null;

  return (
    <section className="panel">
      <h2 className="h2" style={{ marginBottom: 12 }}>
        {ui.t('heldHistory')} (%)
      </h2>
      <div className="cells" ref={toEnd}>
        {past.map(({ name, months }) => (
          <Fragment key={name}>
            <b>
              {ui.label(name)}
              <span className="sr">
                {months
                  .map(
                    (ratio, i) => `${ui.month(view.months[i])} ${share(ratio)}`,
                  )
                  .join(', ')}
              </span>
            </b>
            {months.map((ratio, i) => (
              <i
                key={view.months[i]}
                title={`${ui.month(view.months[i])} ${ui.label(name)} ${share(ratio)}`}
                aria-hidden="true"
                className={ratio ? 'on' : undefined}
                style={{ '--share': ratio / 100 } as CSSProperties}
              >
                {ratio > 0 && Math.round(ratio)}
              </i>
            ))}
          </Fragment>
        ))}
        <span />
        {view.months.map((month, i) => (
          <em key={month}>{i % 3 === 0 && ui.month(month)}</em>
        ))}
      </div>
    </section>
  );
}

export function EtfScreen({ view }: { view: EtfView }) {
  const ui = useUi();
  const { t } = ui;
  const [unit, setUnit] = useState<Unit>('day');
  const [tools, setTools] = useState<Tool[]>(['ma']);
  const { name, price, change } = view;
  const move = price - price / (1 + change / 100);

  return (
    <>
      <header className="title">
        <BackButton />
        <Tile name={name} />
        <div>
          <h1>{name}</h1>
          <p className="sub">{ui.about(name)}</p>
        </div>
        <HeartButton name={name} />
      </header>
      <div className="two">
        <section className="panel fill">
          <div className="headbar">
            <div>
              <p className="big">{usd(price)}</p>
              <p className={`b ${toneOf(change)}`}>
                {move > 0.004 ? '+' : move < -0.004 ? '−' : ''}
                {usd(Math.abs(move))} (<Pct value={change} />)
              </p>
              <Credit />
            </div>
            <Choice
              label={t('chart')}
              value={unit}
              options={[
                ['day', t('day')],
                ['week', t('week')],
                ['month', t('monthly')],
              ]}
              onChange={setUnit}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <Chips
              label={t('chart')}
              value={tools}
              options={[
                ['ma', t('ma')],
                ['bb', t('bb')],
                ['rsi', 'RSI'],
                ['macd', 'MACD'],
              ]}
              onChange={setTools}
            />
          </div>
          <Candles candles={view.candles} unit={unit} tools={tools} />
        </section>
        <Side view={view} />
      </div>
      <Past view={view} />
    </>
  );
}
