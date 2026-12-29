'use client';

import { type ReactNode, useCallback, useRef, useState } from 'react';
import { css } from 'styled-system/css';
import { Icon } from '@/components/Icon';
import { Sheet } from './Sheet';

export const chartTitle = css({
  fontSize: { base: '17px', lg: '19px' },
  fontWeight: '700',
  letterSpacing: '-0.02em',
});

// One chart on the page: a title, the inline chart (big enough to read as is)
// and a button that opens it large. Clicking the chart itself opens it too.
export function ChartCard({
  title,
  note,
  legend,
  inline,
  large,
  hint,
  headingLevel = 3,
}: {
  title: string;
  note?: ReactNode;
  legend?: ReactNode;
  inline: ReactNode;
  large: ReactNode;
  hint?: string;
  headingLevel?: 2 | 3;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <div
      className={css({
        display: 'flex',
        flexDirection: 'column',
        gap: '3',
        minWidth: '0',
      })}
    >
      <div
        className={css({
          display: 'flex',
          alignItems: 'flex-start',
          gap: '3',
        })}
      >
        <div className={css({ flex: '1', minWidth: '0' })}>
          <Heading className={chartTitle}>{title}</Heading>
          {note && (
            <p
              className={css({
                fontSize: '13px',
                color: 'sub',
                marginTop: '1',
              })}
            >
              {note}
            </p>
          )}
        </div>
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen(true)}
          data-enlarge={title}
          className={css({
            flexShrink: '0',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '1',
            height: '36px',
            paddingInline: '3',
            borderRadius: '10px',
            bg: 'page',
            color: 'ink',
            fontSize: '13px',
            fontWeight: '600',
            transition: 'background 120ms ease-out',
            _hover: { bg: 'line' },
          })}
        >
          <Icon name="expand" size={16} />
          크게 보기
        </button>
      </div>
      {legend}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the button above is the keyboard path */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a mouse shortcut for the same button */}
      <div
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a, button')) return;
          setOpen(true);
        }}
        className={css({ cursor: 'zoom-in', minWidth: '0' })}
      >
        {inline}
      </div>
      <Sheet
        open={open}
        onClose={close}
        title={title}
        hint={hint}
        returnFocus={trigger}
      >
        {large}
      </Sheet>
    </div>
  );
}
