import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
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

const barColor = {
  up: 'var(--color-up-mark)',
  down: 'var(--color-down-mark)',
  flat: 'var(--color-line)',
} as const;
const textColor = {
  up: 'var(--color-up-text)',
  down: 'var(--color-down-text)',
  flat: 'var(--color-ink)',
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
      className={cn(
        'border-collapse table-fixed tabular-nums',
        // A set width when large: the zoom frame sizes to its content, where a
        // fixed table at 100% grows without limit and the fit shrinks it away
        large ? 'w-225' : 'w-full',
      )}
    >
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className={cn(large ? 'w-45' : 'w-21 md:w-40')}>
            <span className="sr-only">종목</span>
          </th>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cn(
                'text-right font-semibold text-sub pb-2 pl-1 leading-snug',
                large ? 'text-14' : 'text-12',
              )}
            >
              {column.label}
              {column.sub && (
                <span
                  className={cn(
                    'block font-normal',
                    large ? 'text-12' : 'text-11',
                  )}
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
          <tr key={row.name} className="border-t border-line">
            <th
              scope="row"
              className={cn(
                'text-left pr-2 align-middle',
                large ? 'py-3' : 'py-2.5',
              )}
            >
              <span className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={cn('font-bold', large ? 'text-16' : 'text-14')}
                >
                  {row.name}
                </span>
                {row.tag}
              </span>
              {row.sub && (
                <span
                  className={cn(
                    'text-sub font-normal truncate',
                    large ? 'block text-13' : 'hidden md:block text-12',
                  )}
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
                <td key={column.key} className="text-right pl-1 align-middle">
                  <span
                    className={cn(
                      'block font-semibold whitespace-nowrap',
                      large ? 'text-16' : 'text-13 md:text-14',
                    )}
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
                    className="relative block h-1 mt-1 ml-auto w-full max-w-24"
                  >
                    <span className="absolute -top-0.5 -bottom-0.5 left-1/2 w-px bg-axis" />
                    <span
                      className="absolute top-0 bottom-0 rounded-bar"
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
                    <span className="block text-11 text-sub leading-snug">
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
