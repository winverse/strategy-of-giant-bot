'use client';

import Link from 'next/link';
import { useState } from 'react';
import { css } from 'styled-system/css';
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

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'held', label: '이번 달 보유' },
  { key: 'VAA', label: 'VAA' },
  { key: 'DAA', label: 'DAA' },
  { key: 'HAA', label: 'HAA' },
];

const chip = css({
  height: '36px',
  paddingInline: '3.5',
  borderRadius: '18px',
  fontSize: '14px',
  fontWeight: '600',
  whiteSpace: 'nowrap',
  bg: 'page',
  color: 'sub',
  transition: 'background 120ms ease-out, color 120ms ease-out',
  _hover: { color: 'ink' },
  '&[aria-pressed=true]': { bg: 'ink', color: 'panel' },
});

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
    <div
      className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}
    >
      <fieldset
        className={css({
          display: 'flex',
          gap: '1.5',
          overflowX: 'auto',
          marginInline: '-1',
          paddingInline: '1',
          paddingBlock: '0.5',
          scrollbarWidth: 'none',
        })}
      >
        <legend className={css({ srOnly: true })}>종목 거르기</legend>
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            className={chip}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </fieldset>
      {date && (
        <p className={css({ fontSize: '13px', color: 'sub' })}>
          {formatDate(date)} 종가 · 전날 종가 대비 · 배당을 빼지 않은 실제 가격
        </p>
      )}
      <ul className={css({ display: 'flex', flexDirection: 'column' })}>
        {shown.map((row) => {
          const held = Object.entries(row.held);
          return (
            <li key={row.name}>
              <Link
                href={`/ticker/${row.name}`}
                className={css({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3',
                  minHeight: '68px',
                  paddingBlock: '2.5',
                  paddingInline: '3',
                  marginInline: '-3',
                  borderRadius: 'row',
                  transition: 'background 120ms ease-out',
                  _hover: { bg: 'panelSoft' },
                  _active: { bg: 'page' },
                })}
              >
                <span
                  className={css({
                    flex: '1',
                    minWidth: '0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5',
                  })}
                >
                  <span
                    className={css({
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1.5',
                      flexWrap: 'wrap',
                    })}
                  >
                    <span
                      className={css({
                        fontSize: '16px',
                        fontWeight: '700',
                        letterSpacing: '-0.01em',
                      })}
                    >
                      {row.name}
                    </span>
                    {held.map(([strategy, ratio]) => (
                      <Tag key={strategy} strong>
                        {strategy} {Number(ratio?.toFixed(2))}%
                      </Tag>
                    ))}
                  </span>
                  <span
                    className={css({
                      fontSize: '13px',
                      color: 'sub',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    })}
                  >
                    {row.description}
                  </span>
                </span>
                <span
                  className={css({
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: '0.5',
                    flexShrink: '0',
                  })}
                >
                  <span
                    className={css({ fontSize: '16px', fontWeight: '700' })}
                  >
                    {formatPrice(row.close)}
                  </span>
                  <span
                    className={css({ fontSize: '14px', fontWeight: '600' })}
                  >
                    <Signed value={row.change} />
                    {date && row.date !== date && (
                      <span
                        className={css({
                          display: 'block',
                          fontSize: '11px',
                          fontWeight: '400',
                          color: 'sub',
                          textAlign: 'right',
                        })}
                      >
                        {formatDate(row.date)} 종가
                      </span>
                    )}
                  </span>
                </span>
                <span className={css({ color: 'axis', flexShrink: '0' })}>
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
