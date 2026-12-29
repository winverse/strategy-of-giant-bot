'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { Icon } from '@/components/Icon';
import { Signed, Tag } from '@/components/ui';
import type { Strategy } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/format';

export type TickerRow = {
  name: string;
  description?: string;
  close: number;
  change: number | null;
  date: string;
  strategies: Strategy[];
  // Held this month: strategy -> percent
  held: Partial<Record<Strategy, number>>;
};

type Filter = 'all' | 'held' | Strategy;

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'held', label: '이번 달 보유' },
  { value: 'VAA', label: 'VAA' },
  { value: 'DAA', label: 'DAA' },
  { value: 'HAA', label: 'HAA' },
];

// The watchlist: every ticker the strategies use, with its last price and
// the day's change (raw prices, as traded)
export function TickerList({
  rows,
  date,
}: {
  rows: TickerRow[];
  date?: string;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = rows.filter((row) =>
    filter === 'all'
      ? true
      : filter === 'held'
        ? Object.keys(row.held).length > 0
        : row.strategies.includes(filter),
  );

  return (
    <div className="flex flex-col gap-3">
      <ChoiceGroup
        variant="chip"
        label="종목 거르기"
        choices={filters}
        value={filter}
        onChange={setFilter}
        className="-mx-1 scrollbar-none overflow-x-auto px-1 py-0.5"
      />
      {date && (
        <p className="text-13 text-sub">
          {formatDate(date)} 종가 · 전날 종가 대비 · 배당을 빼지 않은 실제 가격
        </p>
      )}
      <ul className="flex flex-col">
        {shown.map((row) => {
          const held = Object.entries(row.held);
          return (
            <li key={row.name}>
              <Link
                href={`/ticker/${row.name}`}
                className="flex items-center gap-3 min-h-17 py-2.5 px-3 -mx-3 rounded-row transition-colors duration-120 ease-out hover:bg-panel-soft active:bg-page"
              >
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-16 font-bold tracking-snug">
                      {row.name}
                    </span>
                    {held.map(([strategy, ratio]) => (
                      <Tag key={strategy} strong>
                        {strategy} {Number(ratio?.toFixed(2))}%
                      </Tag>
                    ))}
                  </span>
                  <span className="text-13 text-sub truncate">
                    {row.description}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-0.5 shrink-0">
                  <span className="text-16 font-bold">
                    {formatPrice(row.close)}
                  </span>
                  <span className="text-14 font-semibold">
                    <Signed value={row.change} />
                    {date && row.date !== date && (
                      <span className="block text-11 font-normal text-sub text-right">
                        {formatDate(row.date)} 종가
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-axis shrink-0">
                  <Icon name="next" size={18} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
