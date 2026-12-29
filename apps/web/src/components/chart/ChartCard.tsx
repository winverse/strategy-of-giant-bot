'use client';

import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from './Sheet';

export const chartTitle = 'text-17 lg:text-19 font-bold tracking-tight';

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
    <div className="flex flex-col gap-3 min-w-0">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <Heading className={chartTitle}>{title}</Heading>
          {note && <p className="text-13 text-sub mt-1">{note}</p>}
        </div>
        <Button
          ref={trigger}
          size="sm"
          onClick={() => setOpen(true)}
          data-enlarge={title}
        >
          <Icon name="expand" size={16} />
          크게 보기
        </Button>
      </div>
      {legend}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the button above is the keyboard path */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a mouse shortcut for the same button */}
      <div
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a, button')) return;
          setOpen(true);
        }}
        className="cursor-zoom-in min-w-0"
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
