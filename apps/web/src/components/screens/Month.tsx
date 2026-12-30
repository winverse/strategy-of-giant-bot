'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Arrow } from '@/components/icons';
import { Pct, Stack, Tile, When } from '@/components/parts';
import {
  type Group,
  GroupChoice,
  inGroup,
} from '@/components/screens/Strategies';
import { useUi } from '@/components/Settings';
import type { Holding } from '@/lib/api';
import { kindOf, kinds } from '@/lib/etfs';
import { share, toneOf } from '@/lib/ui';
import type { MonthView } from '@/lib/views';

function Row({ row }: { row: MonthView['rows'][number] }) {
  const ui = useUi();
  const { t } = ui;
  return (
    <li className={`mrow ${row.fixed ? 'same' : ''}`}>
      <Link className="row who" href={ui.path(row.name)}>
        <span className="names">
          <b>{ui.label(row.name)}</b>
          <span>{ui.planDay(row.plan)}</span>
        </span>
        <span className="mode">{!row.fixed && t(row.mode)}</span>
      </Link>
      <div className="was">
        <small>{t('lastMonth')}</small>
        {row.fixed ? (
          <span className="sub">{t('noChange')}</span>
        ) : (
          <Stack holdings={row.before} />
        )}
      </div>
      <span className="to">{!row.fixed && <Arrow />}</span>
      <div className="holds">
        <small>{t('now')}</small>
        {row.now.map(({ name, ratio }) => (
          <Link key={name} className="hold" href={ui.path(name)}>
            <Tile name={name} />
            <span className="names">
              <b>
                {name} <em>{share(ratio)}</em>
              </b>
              <span>{ui.about(name)}</span>
            </span>
          </Link>
        ))}
      </div>
      <div className="so">
        <small>{t('monthRet')}</small>
        <b className={toneOf(row.value)}>
          <Pct value={row.value} />
        </b>
      </div>
    </li>
  );
}

const mixOf = (holdings: Holding[]) =>
  kinds
    .map((kind) => ({
      kind,
      ratio: holdings
        .filter(({ name }) => kindOf(name) === kind)
        .reduce((sum, { ratio }) => sum + ratio, 0),
    }))
    .filter(({ ratio }) => ratio > 0);

// The last 12 months by kind of asset, one column a month
function MixMap({ mixes }: { mixes: MonthView['mixes'] }) {
  const ui = useUi();
  return (
    <div className="mixmap">
      {mixes.map(({ name, months }) => (
        <Link key={name} href={`${ui.path(name)}?detail=history`}>
          <b>{ui.label(name)}</b>
          {months.map(({ month, holdings }) => {
            const mix = mixOf(holdings);
            const text = `${ui.month(month)} · ${mix.map(({ kind, ratio }) => `${ui.t(kind)} ${share(ratio)}`).join(', ')}`;
            return (
              <span key={month} className="mixcol" title={text}>
                {mix.map(({ kind, ratio }) => (
                  <i
                    key={kind}
                    style={{
                      flex: `${ratio} 1 0`,
                      background: `var(--${kind})`,
                    }}
                  />
                ))}
                <span className="sr">{text}</span>
              </span>
            );
          })}
        </Link>
      ))}
      <p aria-hidden="true">
        <b />
        {mixes[0].months.map(({ month }) => (
          <span key={month}>
            {ui.lang === 'ko'
              ? Number(month.slice(5, 7))
              : ui.monthOnly(month)[0]}
          </span>
        ))}
      </p>
    </div>
  );
}

export function MonthScreen({ view }: { view: MonthView }) {
  const { t } = useUi();
  const [group, setGroup] = useState<Group>('all');
  const half = Math.ceil(view.mixes.length / 2);
  const shown = kinds.filter((kind) =>
    view.mixes.some(({ months }) =>
      months.some(({ holdings }) =>
        holdings.some(({ name }) => kindOf(name) === kind),
      ),
    ),
  );

  return (
    <>
      <section className="panel">
        <div className="headbar">
          <div>
            <h1 className="h2">{t('month')}</h1>
            <When asOf={view.asOf} />
          </div>
          <GroupChoice value={group} onChange={setGroup} />
        </div>
        <p className="mhead" aria-hidden="true">
          <span>{t('strategy')}</span>
          <span>{t('lastMonth')}</span>
          <span />
          <span>{t('now')}</span>
          <span>{t('monthRet')}</span>
        </p>
        <ul>
          {view.rows
            .filter(({ fixed }) => inGroup(group, fixed))
            .map((row) => (
              <Row key={row.name} row={row} />
            ))}
        </ul>
      </section>
      {group !== 'hold' && (
        <section className="panel">
          <h2 className="h2">{t('mixYear')}</h2>
          <p className="kinds">
            {shown.map((kind) => (
              <span key={kind}>
                <i className="dot" style={{ background: `var(--${kind})` }} />
                {t(kind)}
              </span>
            ))}
          </p>
          <div className="maps">
            <MixMap mixes={view.mixes.slice(0, half)} />
            <MixMap mixes={view.mixes.slice(half)} />
          </div>
        </section>
      )}
    </>
  );
}
