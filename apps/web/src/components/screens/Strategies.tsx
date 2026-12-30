'use client';

import { useState } from 'react';
import { Choice } from '@/components/Choice';
import { PeriodChoice, When } from '@/components/parts';
import {
  OrderChoice,
  type RankedRow,
  RankNote,
  RankTable,
} from '@/components/RankTable';
import { useUi } from '@/components/Settings';
import { type Order, type Period, rank, startOf } from '@/lib/series';
import type { Ranking } from '@/lib/views';

export type Group = 'all' | 'timing' | 'hold';
export const inGroup = (group: Group, fixed: boolean) =>
  group === 'all' || (group === 'hold') === fixed;

export function GroupChoice({
  value,
  onChange,
}: {
  value: Group;
  onChange: (group: Group) => void;
}) {
  const { t } = useUi();
  return (
    <Choice
      label={t('strategy')}
      value={value}
      options={[
        ['all', t('all')],
        ['timing', t('timing')],
        ['hold', t('hold')],
      ]}
      onChange={onChange}
    />
  );
}

export function StrategiesScreen({ ranking }: { ranking: Ranking }) {
  const { t } = useUi();
  const [period, setPeriod] = useState<Period>('p5y');
  const [order, setOrder] = useState<Order>('byReturn');
  const [group, setGroup] = useState<Group>('all');
  const from = startOf(ranking.dates, period);
  const chosen = ranking.rows.filter(({ kind }) =>
    inGroup(group, kind === 'fixed'),
  );
  const ranked = rank([...chosen, ranking.benchmark], from, order);
  const places = ranked.filter(({ kind }) => kind !== 'benchmark');
  const rows: RankedRow[] = ranked.map((row) =>
    row.kind === 'benchmark' ? row : { ...row, at: places.indexOf(row) + 1 },
  );

  return (
    <section className="panel">
      <div className="headbar">
        <div>
          <h1 className="h2">
            {t('strategies')} <span className="sub">{chosen.length}</span>
          </h1>
          <When asOf={ranking.asOf} plan={ranking.rankDay} />
        </div>
        <PeriodChoice value={period} onChange={setPeriod} />
      </div>
      <div className="headbar">
        <GroupChoice value={group} onChange={setGroup} />
        <OrderChoice value={order} onChange={setOrder} />
      </div>
      {group !== 'hold' && <RankNote ranking={ranking} />}
      <RankTable rows={rows} from={from} order={order} />
    </section>
  );
}
