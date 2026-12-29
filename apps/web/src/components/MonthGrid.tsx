import { Fragment, type ReactNode } from 'react';
import { css, cx } from 'styled-system/css';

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
const phoneHidden = css({ display: { base: 'none', lg: 'table-cell' } });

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
      className={css({
        width: large ? 'auto' : '100%',
        tableLayout: 'fixed',
        borderCollapse: 'separate',
        borderSpacing: '2px',
        fontVariantNumeric: 'tabular-nums',
        fontSize: large ? '14px' : { base: '11px', lg: '12px' },
      })}
    >
      <caption className={css({ srOnly: true })}>
        종목별 월말 기록, {dates[0]}부터 {dates.at(-1)}까지
      </caption>
      <thead>
        <tr>
          <th
            scope="col"
            className={css({
              width: large ? '168px' : { base: '50px', lg: '120px' },
            })}
          >
            <span className={css({ srOnly: true })}>종목</span>
          </th>
          {dates.map((date, index) => {
            const { year, month } = header(dates, index, firstOnPhone);
            return (
              <th
                key={date}
                scope="col"
                className={cx(
                  css({
                    width: large ? '46px' : undefined,
                    color: 'sub',
                    fontWeight: '500',
                    fontSize: large ? '13px' : '11px',
                    lineHeight: '1.2',
                    textAlign: 'center',
                    verticalAlign: 'bottom',
                    whiteSpace: 'nowrap',
                    paddingBottom: '1',
                  }),
                  hidden(index) && phoneHidden,
                )}
              >
                <span className={css({ display: 'block' })}>{year}</span>
                {month}
              </th>
            );
          })}
          <th
            scope="col"
            className={css({
              width: large ? '96px' : { base: '54px', lg: '72px' },
              color: 'sub',
              fontWeight: '500',
              fontSize: large ? '13px' : '11px',
              textAlign: 'right',
              verticalAlign: 'bottom',
              paddingBottom: '1',
            })}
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
                  className={css({
                    whiteSpace: 'nowrap',
                    overflow: 'visible',
                    textAlign: 'left',
                    fontSize: large ? '13px' : '12px',
                    fontWeight: '600',
                    color: 'sub',
                    paddingTop: '2',
                  })}
                >
                  {row.group}
                </th>
              </tr>
            )}
            <tr>
              <th
                scope="row"
                className={css({
                  textAlign: 'left',
                  paddingRight: '1',
                  overflow: 'hidden',
                })}
              >
                <span
                  className={css({
                    display: 'block',
                    fontWeight: '700',
                    fontSize: large ? '15px' : { base: '12px', lg: '13px' },
                  })}
                >
                  {row.name}
                </span>
                {row.sub && (
                  <span
                    className={css({
                      display: large ? 'block' : { base: 'none', lg: 'block' },
                      color: 'sub',
                      fontWeight: '400',
                      fontSize: large ? '12px' : '11px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    })}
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
                    background: cell.fill ?? 'var(--colors-panel)',
                    color: cell.ink ?? 'var(--colors-ink)',
                  }}
                  className={cx(
                    css({
                      height: large ? '40px' : { base: '28px', lg: '30px' },
                      borderRadius: '4px',
                      boxShadow: 'inset 0 0 0 1px var(--colors-line)',
                      textAlign: 'center',
                      fontWeight: '600',
                      letterSpacing: '-0.03em',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                    }),
                    hidden(index) && phoneHidden,
                  )}
                >
                  {cell.text === null ? (
                    <span className={css({ srOnly: true })}>{cell.label}</span>
                  ) : !large && cell.short !== undefined ? (
                    <>
                      <span className={css({ hideFrom: 'lg' })}>
                        {cell.short}
                      </span>
                      <span className={css({ hideBelow: 'lg' })}>
                        {cell.text}
                      </span>
                    </>
                  ) : (
                    cell.text
                  )}
                </td>
              ))}
              <td
                className={css({
                  textAlign: 'right',
                  fontWeight: '700',
                  fontSize: large ? '15px' : { base: '12px', lg: '13px' },
                  whiteSpace: 'nowrap',
                })}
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
    <span
      className={css({
        display: 'inline-flex',
        alignItems: 'center',
        gap: '1.5',
      })}
    >
      <span
        aria-hidden="true"
        style={{ background: fill, color: ink }}
        className={css({
          display: 'inline-grid',
          placeItems: 'center',
          minWidth: '30px',
          height: '22px',
          paddingInline: '1',
          borderRadius: '4px',
          boxShadow: 'inset 0 0 0 1px var(--colors-line)',
          fontSize: '11px',
          fontWeight: '600',
        })}
      >
        {text}
      </span>
      {children}
    </span>
  );
}

export const legendRow = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2',
  columnGap: '4',
  fontSize: '12px',
  color: 'sub',
});
