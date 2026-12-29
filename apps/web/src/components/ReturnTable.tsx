import type { ReactNode } from 'react';
import { css } from 'styled-system/css';
import { direction, formatPercent, formatSigned } from '@/lib/format';

export type ReturnColumn = {
  key: string;
  label: string;
  // Percent columns get a % sign; a score column does not
  percent: boolean;
  // A second header line, e.g. the date a column is measured from
  sub?: string;
};

export type ReturnRow = {
  name: string;
  sub?: string;
  tag?: ReactNode;
  values: Record<string, number | null | undefined>;
  // A per-cell note under the number (e.g. a different start date)
  notes?: Record<string, string>;
  href?: string;
};

// Literal values so Panda can extract them
const barColor = {
  up: 'var(--colors-up-mark)',
  down: 'var(--colors-down-mark)',
  flat: 'var(--colors-line)',
} as const;
const textColor = {
  up: 'var(--colors-up-text)',
  down: 'var(--colors-down-text)',
  flat: 'var(--colors-ink)',
} as const;

// Rows of signed numbers with a thin bar under each, drawn from the cell's
// centre: right and red for up, left and blue for down. Each column has its
// own scale. The number and its sign carry the value; the bar only helps.
export function ReturnTable({
  columns,
  rows,
  size,
  caption,
}: {
  columns: ReturnColumn[];
  rows: ReturnRow[];
  size: 'inline' | 'large';
  caption: string;
}) {
  const large = size === 'large';
  const max = Object.fromEntries(
    columns.map(({ key }) => [
      key,
      Math.max(1e-9, ...rows.map((row) => Math.abs(row.values[key] ?? 0))),
    ]),
  );

  return (
    <table
      className={css({
        width: '100%',
        borderCollapse: 'collapse',
        tableLayout: 'fixed',
        fontVariantNumeric: 'tabular-nums',
        minWidth: large ? '760px' : undefined,
      })}
    >
      <caption className={css({ srOnly: true })}>{caption}</caption>
      <thead>
        <tr>
          <th
            scope="col"
            className={css({
              width: large ? '180px' : { base: '84px', md: '160px' },
            })}
          >
            <span className={css({ srOnly: true })}>종목</span>
          </th>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={css({
                textAlign: 'right',
                fontSize: large ? '14px' : '12px',
                fontWeight: '600',
                color: 'sub',
                paddingBottom: '2',
                paddingLeft: '1',
                lineHeight: '1.3',
              })}
            >
              {column.label}
              {column.sub && (
                <span
                  className={css({
                    display: 'block',
                    fontWeight: '400',
                    fontSize: large ? '12px' : '11px',
                  })}
                >
                  {column.sub}
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.name}
            className={css({
              borderTop: '1px solid',
              borderColor: 'line',
            })}
          >
            <th
              scope="row"
              className={css({
                textAlign: 'left',
                paddingBlock: large ? '3' : '2.5',
                paddingRight: '2',
                verticalAlign: 'middle',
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
                    fontWeight: '700',
                    fontSize: large ? '16px' : '14px',
                  })}
                >
                  {row.name}
                </span>
                {row.tag}
              </span>
              {row.sub && (
                <span
                  className={css({
                    display: large ? 'block' : { base: 'none', md: 'block' },
                    color: 'sub',
                    fontSize: large ? '13px' : '12px',
                    fontWeight: '400',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  })}
                >
                  {row.sub}
                </span>
              )}
            </th>
            {columns.map((column) => {
              const value = row.values[column.key];
              const dir = direction(value);
              const share =
                value === null || value === undefined
                  ? 0
                  : Math.abs(value) / max[column.key];
              return (
                <td
                  key={column.key}
                  className={css({
                    textAlign: 'right',
                    paddingLeft: '1',
                    verticalAlign: 'middle',
                  })}
                >
                  <span
                    className={css({
                      display: 'block',
                      fontWeight: '600',
                      fontSize: large ? '16px' : { base: '13px', md: '14px' },
                      whiteSpace: 'nowrap',
                    })}
                    style={{ color: textColor[dir] }}
                  >
                    {value === null || value === undefined
                      ? '—'
                      : column.percent
                        ? formatPercent(value)
                        : formatSigned(value)}
                  </span>
                  <span
                    aria-hidden="true"
                    className={css({
                      position: 'relative',
                      display: 'block',
                      height: '4px',
                      marginTop: '1',
                      marginLeft: 'auto',
                      width: '100%',
                      maxWidth: '96px',
                    })}
                  >
                    <span
                      className={css({
                        position: 'absolute',
                        top: '-2px',
                        bottom: '-2px',
                        left: '50%',
                        width: '1px',
                        bg: 'axis',
                      })}
                    />
                    <span
                      className={css({
                        position: 'absolute',
                        top: '0',
                        bottom: '0',
                        borderRadius: '2px',
                      })}
                      style={
                        dir === 'down'
                          ? {
                              right: '50%',
                              width: `${share * 50}%`,
                              background: barColor[dir],
                            }
                          : {
                              left: '50%',
                              width: `${share * 50}%`,
                              background: barColor[dir],
                            }
                      }
                    />
                  </span>
                  {row.notes?.[column.key] && (
                    <span
                      className={css({
                        display: 'block',
                        fontSize: '11px',
                        color: 'sub',
                        lineHeight: '1.3',
                      })}
                    >
                      {row.notes[column.key]}
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
