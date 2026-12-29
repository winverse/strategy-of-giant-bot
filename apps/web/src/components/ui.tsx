import Link from 'next/link';
import type { ReactNode } from 'react';
import { css, cx } from 'styled-system/css';
import { Icon } from '@/components/Icon';
import { direction, formatPercent, formatSigned } from '@/lib/format';

export const page = css({
  maxWidth: '1180px',
  marginInline: 'auto',
  paddingInline: { base: '0', md: '6' },
  paddingBottom: '12',
  display: 'flex',
  flexDirection: 'column',
  gap: { base: '3', md: '5' },
  '& > *': { minWidth: '0' },
});

// A white block on the grey page: full width with 16px insides on a phone,
// a rounded panel from tablet up
export const panel = css({
  bg: 'panel',
  paddingInline: { base: '4', md: '7' },
  paddingBlock: { base: '5', md: '7' },
  borderRadius: { base: '0', md: 'panel' },
  display: 'flex',
  flexDirection: 'column',
  gap: { base: '5', md: '6' },
  minWidth: '0',
});

export const sectionTitle = css({
  fontSize: { base: '20px', md: '22px' },
  fontWeight: '700',
  letterSpacing: '-0.02em',
});

// A segmented switch (일·주·월, 1년·3년·5년): buttons with aria-pressed
export const segment = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: '1',
  padding: '1',
  borderRadius: '12px',
  bg: 'page',
  width: { base: '100%', md: '240px' },
  minWidth: '0',
});

export const segmentButton = css({
  height: '36px',
  borderRadius: '9px',
  fontSize: '15px',
  fontWeight: '600',
  color: 'sub',
  transition: 'background 120ms ease-out, color 120ms ease-out',
  _hover: { color: 'ink' },
  _disabled: {
    color: 'axis',
    cursor: 'not-allowed',
    _hover: { color: 'axis' },
  },
  '&[aria-pressed=true]': {
    bg: 'panel',
    color: 'ink',
    fontWeight: '700',
    boxShadow: '0 1px 3px rgb(16 20 28 / 0.12)',
  },
});

export const caption = css({
  fontSize: '13px',
  color: 'sub',
  lineHeight: '1.55',
});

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
          {note && (
            <p className={cx(caption, css({ marginTop: '1' }))}>{note}</p>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

const tone = {
  up: css({ color: 'upText' }),
  down: css({ color: 'downText' }),
  flat: css({ color: 'ink' }),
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
    return <span className={cx(css({ color: 'sub' }), className)}>—</span>;
  }
  return (
    <span className={cx(tone[direction(value)], className)}>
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
      className={css({
        display: 'inline-flex',
        alignItems: 'center',
        height: '24px',
        paddingInline: '2',
        borderRadius: '8px',
        fontSize: '12px',
        fontWeight: '600',
        whiteSpace: 'nowrap',
        bg: strong ? 'ink' : 'page',
        color: strong ? 'panel' : 'sub',
      })}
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
    <header
      className={css({
        position: 'sticky',
        top: '0',
        zIndex: '10',
        bg: 'rgb(255 255 255 / 0.94)',
        borderBottom: '1px solid',
        borderColor: 'line',
        md: { bg: 'rgb(242 243 246 / 0.94)', borderBottom: 'none' },
      })}
    >
      <div
        className={css({
          maxWidth: '1180px',
          marginInline: 'auto',
          height: '56px',
          paddingInline: { base: '4', md: '6' },
          display: 'flex',
          alignItems: 'center',
          gap: '2',
        })}
      >
        {back && (
          <Link
            href={back}
            aria-label="뒤로"
            className={css({
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '40px',
              height: '40px',
              marginLeft: '-2',
              borderRadius: '12px',
              color: 'ink',
              _hover: { bg: 'line' },
            })}
          >
            <Icon name="back" size={22} />
          </Link>
        )}
        <span
          className={css({
            fontSize: '18px',
            fontWeight: '700',
            letterSpacing: '-0.02em',
            flex: '1',
            minWidth: '0',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          })}
        >
          {title}
        </span>
        {aside && (
          <span className={css({ fontSize: '13px', color: 'sub' })}>
            {aside}
          </span>
        )}
      </div>
    </header>
  );
}

const footLink = css({
  color: 'ink',
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
});

// Data credit and the chart library's attribution (Apache-2.0 NOTICE)
export function Footer() {
  return (
    <footer
      className={css({
        paddingInline: { base: '4', md: '1' },
        paddingTop: '2',
        fontSize: '12px',
        color: 'sub',
        display: 'flex',
        flexDirection: 'column',
        gap: '1',
      })}
    >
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
