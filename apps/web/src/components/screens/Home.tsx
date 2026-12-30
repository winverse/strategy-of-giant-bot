'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Names,
  Pct,
  PeriodChoice,
  Spark,
  Tile,
  When,
} from '@/components/parts';
import { Plot } from '@/components/Plot';
import { OrderChoice, RankNote, RankTable } from '@/components/RankTable';
import { useUi } from '@/components/Settings';
import { toLine } from '@/lib/lines';
import { type Order, type Period, rank, startOf } from '@/lib/series';
import { usd } from '@/lib/ui';
import type { HomeView } from '@/lib/views';
import type { Word } from '@/lib/words';

// Two names too long for the strip
const stripNames: Record<string, Word> = { VEA: 'dev', TLT: 'longBond' };

export function HomeScreen({
  ranking,
  strip,
  defense,
  leaving,
  mostHeld,
  takes,
}: HomeView) {
  const ui = useUi();
  const { t, lang } = ui;
  const [period, setPeriod] = useState<Period>('p5y');
  const [order, setOrder] = useState<Order>('byReturn');
  const { dates, rows, benchmark } = ranking;
  const from = startOf(dates, period);
  const ranked = rank(rows, from, order);
  const top = [
    ...ranked.slice(0, 3).map((row, i) => ({ ...row, at: i + 1 })),
    ...rank([benchmark], from, order),
  ];

  return (
    <>
      <section className="panel">
        <When asOf={ranking.asOf} plan={ranking.rankDay} />
        <div className="strip">
          {strip.map(({ name, price, change, recent }) => (
            <Link key={name} href={ui.path(name)}>
              <Spark
                values={recent}
                width={52}
                style={{ width: 40, height: 32 }}
              />
              <span className="names">
                <b>
                  {name in stripNames ? t(stripNames[name]) : ui.about(name)}
                </b>
                <span className="price">{usd(price)}</span>
                <span>
                  <small>{t('oneDay')}</small> <Pct value={change} />
                </span>
              </span>
            </Link>
          ))}
          {/* On a phone the tab below is the watchlist's */}
          <Link className="only-m all" href={`/${lang}/etf`}>
            {t('allEtfs')}
          </Link>
        </div>
      </section>

      <div className="two first">
        <section className="panel fill">
          <div className="headbar">
            <h1 className="h2">{t('top3')}</h1>
            <PeriodChoice value={period} onChange={setPeriod} />
          </div>
          <RankNote ranking={ranking} />
          <Plot
            dates={dates.slice(from)}
            series={top.map((row, i) => toLine(ui, row, from, i))}
            height={[280, 340]}
          />
        </section>
        <div className="col side">
          <section className="panel">
            <Link
              className="row between"
              href={`/${lang}/canary`}
              style={{ minHeight: 'var(--tap)' }}
            >
              <h2 className="h2">{t('canary')}</h2>
              <b className="gone">{t('fleeAt', { v: defense })}</b>
            </Link>
            <div className="mini">
              {ranked
                .filter(({ kind }) => kind === 'signal')
                .slice(0, 4)
                .map(({ name }) => (
                  <Link key={name} href={ui.path(name)}>
                    <b>{ui.label(name)}</b>
                    <span className="meter">
                      <i style={{ width: `${leaving[name]}%` }} />
                    </span>
                    <span>{leaving[name]}%</span>
                  </Link>
                ))}
            </div>
          </section>
          <section className="panel grow">
            <Link
              className="row between"
              href={`/${lang}/month`}
              style={{ minHeight: 'var(--tap)' }}
            >
              <h2 className="h2">{t('mostHeld')}</h2>
              <span className="sub">{t('viewAll')}</span>
            </Link>
            {mostHeld.map(({ name, price, change }) => (
              <Link key={name} className="item" href={ui.path(name)}>
                <Tile name={name} />
                <Names name={name} />
                <span className="num">
                  <b>{usd(price)}</b>
                  <Pct value={change} />
                </span>
              </Link>
            ))}
          </section>
        </div>
      </div>

      {takes.takes.length > 0 && (
        <section className="panel">
          <h2 className="h2">{t('aiNote')}</h2>
          <div className="says">
            {takes.takes.map((take) => (
              <figure key={take.author}>
                <figcaption>{take.author}</figcaption>
                <blockquote>{take[lang]}</blockquote>
              </figure>
            ))}
          </div>
          <p className="sub">{t('aiFrom', { d: ui.day(takes.date) })}</p>
        </section>
      )}

      <section className="panel">
        <div className="headbar">
          <h2 className="h2">
            {t('ranking')} <span className="sub">{t(period)}</span>
          </h2>
          <OrderChoice value={order} onChange={setOrder} />
        </div>
        <RankTable rows={top} from={from} order={order} />
        <Link className="more" href={`/${lang}/strategies`}>
          {t('allStrategies', { n: rows.length })}
        </Link>
      </section>
    </>
  );
}
