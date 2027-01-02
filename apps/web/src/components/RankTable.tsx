'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Choice } from '@/components/Choice';
import { Names, Pct, Spark, Stack, Tile } from '@/components/parts';
import { useUi } from '@/components/Settings';
import { HeartButton } from '@/components/Watch';
import type { Order } from '@/lib/series';
import { pct } from '@/lib/ui';
import type { Ranking, RankRow } from '@/lib/views';

export type RankedRow = RankRow & {
  total: number;
  fall: number;
  // Its place; the benchmark has none
  at?: number;
};

export function OrderChoice({
  value,
  onChange,
}: {
  value: Order;
  onChange: (order: Order) => void;
}) {
  const { t } = useUi();
  return (
    <Choice
      label={t('ranking')}
      value={value}
      options={[
        ['byReturn', t('byReturn')],
        ['byFall', t('byFall')],
      ]}
      onChange={onChange}
    />
  );
}

export function RankNote({ ranking }: { ranking: Ranking }) {
  const ui = useUi();
  return (
    ranking.differs && (
      <p className="sub caution">
        {ui.t('rankNote', { d: ui.planDay(ranking.rankDay) })}
      </p>
    )
  );
}

export function RankTable({
  rows,
  from,
  order,
}: {
  rows: RankedRow[];
  from: number;
  order: Order;
}) {
  const ui = useUi();
  const { t } = ui;
  const router = useRouter();

  return (
    <table className="table">
      <thead>
        <tr>
          <th>
            <span className="sr">{t('ranking')}</span>
          </th>
          <th className="l">{t('strategy')}</th>
          <th>{t('ret')}</th>
          <th className="hide-t hide-m">{t('rebalance')}</th>
          <th className="hide-t">{t('trend')}</th>
          <th>{t('fall')}</th>
          <th>{t('now')}</th>
          <th>
            <span className="sr">{t('watch')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const base = row.kind === 'benchmark';
          const who = (
            <>
              <Tile name={row.name} />
              <Names name={row.name}>{base ? t('benchmark') : undefined}</Names>
            </>
          );
          return (
            // The name inside is a link; the row only widens it for a pointer
            <tr
              key={row.name}
              className={base ? 'base' : undefined}
              onClick={(event) => {
                if (!base && !(event.target as HTMLElement).closest('a,button'))
                  router.push(ui.path(row.name));
              }}
            >
              <td className="l b">{row.at}</td>
              <td className="l">
                {base ? (
                  <span className="row">{who}</span>
                ) : (
                  <Link
                    className="row"
                    href={ui.path(row.name)}
                    style={{ minHeight: 56 }}
                  >
                    {who}
                  </Link>
                )}
              </td>
              <td>
                <Pct value={row.total} boxed />
                {order === 'byFall' && (
                  <span className="only-m sub">
                    {t('fall')} {pct(row.fall, 1)}
                  </span>
                )}
              </td>
              <td className="hide-t hide-m sub">{ui.planDay(row.plan)}</td>
              <td className="hide-t hide-m">
                <Spark values={row.line.slice(from)} />
              </td>
              <td className="hide-m">{pct(row.fall)}</td>
              <td className="hide-m">
                <Stack holdings={row.holdings} />
              </td>
              <td className="hide-m">
                {!base && <HeartButton name={row.name} />}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
