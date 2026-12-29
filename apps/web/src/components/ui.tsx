import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/Icon';
import { direction, formatPercent, formatSigned } from '@/lib/format';

export const page =
  'max-w-295 mx-auto px-0 md:px-6 pb-12 flex flex-col gap-3 md:gap-5 *:min-w-0';

// A white block on the grey page: full width with 16px insides on a phone,
// a rounded panel from tablet up
export const panel =
  'bg-panel px-4 md:px-7 py-5 md:py-7 rounded-none md:rounded-panel flex flex-col gap-5 md:gap-6 min-w-0';

export const sectionTitle = 'text-20 md:text-22 font-bold tracking-tight';

export const caption = 'text-13 text-sub leading-relaxed';

export function Panel({
  title,
  note,
  children,
  label,
}: {
  title?: string;
  note?: ReactNode;
  children: ReactNode;
  label?: string;
}) {
  return (
    <section className={panel} aria-label={title ? undefined : label}>
      {title && (
        <div>
          <h2 className={sectionTitle}>{title}</h2>
          {note && <p className={cn(caption, 'mt-1')}>{note}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

const tone = {
  up: 'text-up-text',
  down: 'text-down-text',
  flat: 'text-ink',
};

// A signed figure in the up or down colour; the + or − sign always shows
export function Signed({
  value,
  percent = true,
  digits = 2,
  className,
}: {
  value: number | null | undefined;
  percent?: boolean;
  digits?: number;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return <span className={cn('text-sub', className)}>—</span>;
  }
  return (
    <span className={cn(tone[direction(value)], className)}>
      {percent ? formatPercent(value, digits) : formatSigned(value, digits)}
    </span>
  );
}

export function Tag({
  children,
  strong,
}: {
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center h-6 px-2 rounded-sm text-12 font-semibold whitespace-nowrap',
        strong ? 'bg-ink text-panel' : 'bg-page text-sub',
      )}
    >
      {children}
    </span>
  );
}

// The bar across the top: a back link on inner pages, the title, a date
export function AppBar({
  title,
  back,
  aside,
}: {
  title: string;
  back?: string;
  aside?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 bg-[rgb(255_255_255_/_0.94)] border-b border-line md:bg-[rgb(242_243_246_/_0.94)] md:border-b-0">
      <div className="max-w-295 mx-auto h-14 px-4 md:px-6 flex items-center gap-2">
        {back && (
          <Link
            href={back}
            aria-label="뒤로"
            className="inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-md text-ink hover:bg-line"
          >
            <Icon name="back" size={22} />
          </Link>
        )}
        <span className="text-18 font-bold tracking-tight flex-1 min-w-0 truncate">
          {title}
        </span>
        {aside && <span className="text-13 text-sub">{aside}</span>}
      </div>
    </header>
  );
}

const footLink = 'text-ink underline underline-offset-3';

// Data credit and the chart library's attribution (Apache-2.0 NOTICE)
export function Footer() {
  return (
    <footer className="px-4 md:px-1 pt-2 text-12 text-sub flex flex-col gap-1">
      <p>
        가격 데이터{' '}
        <a
          href="https://equibles.com"
          target="_blank"
          rel="noopener noreferrer"
          className={footLink}
        >
          Equibles
        </a>
      </p>
      <p>
        차트 TradingView Lightweight Charts™ · Copyright (c) 2025 TradingView,
        Inc.{' '}
        <a
          href="https://www.tradingview.com/"
          target="_blank"
          rel="noopener noreferrer"
          className={footLink}
        >
          tradingview.com
        </a>
      </p>
      <p>
        전략 수익률은 월말 배분을 따라 산 것으로 계산한 모의 수익률이에요. 실제
        계좌 결과가 아니에요.
      </p>
    </footer>
  );
}
