import { Fragment, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type GridCell = {
  // Printed in the cell; null leaves it empty (white)
  text: string | null;
  // A shorter form for the narrow phone cells (whole numbers)
  short?: string;
  fill?: string;
  ink?: string;
  // Read on hover and by screen readers
  label: string;
};

export type GridRow = {
  name: string;
  sub?: string;
  // A group heading drawn above this row
  group?: string;
  cells: GridCell[];
  // The last column: this month's value
  end?: ReactNode;
};

const PHONE_MONTHS = 8;

// Hidden on a phone (the older months), shown from lg up
const phoneHidden = 'hidden lg:table-cell';

const header = (dates: string[], index: number, first: number) => {
  const [y, m] = dates[index].split('-');
  const showYear = index === first || index === 0 || m === '01';
  return { year: showYear ? `${y.slice(2)}년` : '', month: `${Number(m)}월` };
};

// A ticker by month-end table with the value printed in each cell. Inline, a
// phone shows the last 8 months and a desktop all of them; the large view
// shows all at a size where every number reads.
export function MonthGrid({
  dates,
  rows,
  size,
  endLabel,
}: {
  dates: string[];
  rows: GridRow[];
  size: 'inline' | 'large';
  endLabel: string;
}) {
  const large = size === 'large';
  const firstOnPhone = Math.max(0, dates.length - PHONE_MONTHS);
  const hidden = (index: number) => !large && index < firstOnPhone;

  return (
    <table
      className={cn(
        'table-fixed border-separate border-spacing-0.5 tabular-nums',
        large ? 'w-auto text-14' : 'w-full text-11 lg:text-12',
      )}
    >
      <caption className="sr-only">
        종목별 월말 기록, {dates[0]}부터 {dates.at(-1)}까지
      </caption>
      <thead>
        <tr>
          <th scope="col" className={cn(large ? 'w-42' : 'w-12.5 lg:w-30')}>
            <span className="sr-only">종목</span>
          </th>
          {dates.map((date, index) => {
            const { year, month } = header(dates, index, firstOnPhone);
            return (
              <th
                key={date}
                scope="col"
                className={cn(
                  'text-sub font-medium leading-tight text-center align-bottom whitespace-nowrap pb-1',
                  large ? 'w-11.5 text-13' : 'text-11',
                  hidden(index) && phoneHidden,
                )}
              >
                <span className="block">{year}</span>
                {month}
              </th>
            );
          })}
          <th
            scope="col"
            className={cn(
              'text-sub font-medium text-right align-bottom pb-1',
              large ? 'w-24 text-13' : 'w-13.5 lg:w-18 text-11',
            )}
          >
            {endLabel}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Fragment key={row.name}>
            {row.group && (
              <tr>
                {/* One cell only: a span over the phone-hidden months would
                    bring their columns back */}
                <th
                  scope="colgroup"
                  className={cn(
                    'whitespace-nowrap overflow-visible text-left font-semibold text-sub pt-2',
                    large ? 'text-13' : 'text-12',
                  )}
                >
                  {row.group}
                </th>
              </tr>
            )}
            <tr>
              <th scope="row" className="text-left pr-1 overflow-hidden">
                <span
                  className={cn(
                    'block font-bold',
                    large ? 'text-15' : 'text-12 lg:text-13',
                  )}
                >
                  {row.name}
                </span>
                {row.sub && (
                  <span
                    className={cn(
                      'text-sub font-normal truncate',
                      large ? 'block text-12' : 'hidden lg:block text-11',
                    )}
                  >
                    {row.sub}
                  </span>
                )}
              </th>
              {row.cells.map((cell, index) => (
                <td
                  key={dates[index]}
                  title={`${row.name} · ${cell.label}`}
                  style={{
                    background: cell.fill ?? 'var(--color-panel)',
                    color: cell.ink ?? 'var(--color-ink)',
                  }}
                  className={cn(
                    'rounded-cell inset-ring inset-ring-line text-center font-semibold tracking-tighter whitespace-nowrap overflow-hidden',
                    large ? 'h-10' : 'h-7 lg:h-7.5',
                    hidden(index) && phoneHidden,
                  )}
                >
                  {cell.text === null ? (
                    <span className="sr-only">{cell.label}</span>
                  ) : !large && cell.short !== undefined ? (
                    <>
                      <span className="lg:hidden">{cell.short}</span>
                      <span className="max-lg:hidden">{cell.text}</span>
                    </>
                  ) : (
                    cell.text
                  )}
                </td>
              ))}
              <td
                className={cn(
                  'text-right font-bold whitespace-nowrap',
                  large ? 'text-15' : 'text-12 lg:text-13',
                )}
              >
                {row.end}
              </td>
            </tr>
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

export function Swatch({
  fill,
  ink,
  text,
  children,
}: {
  fill: string;
  ink?: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden="true"
        style={{ background: fill, color: ink }}
        className="inline-grid place-items-center min-w-7.5 h-5.5 px-1 rounded-cell inset-ring inset-ring-line text-11 font-semibold"
      >
        {text}
      </span>
      {children}
    </span>
  );
}

export const legendRow = 'flex flex-wrap gap-2 gap-x-4 text-12 text-sub';
