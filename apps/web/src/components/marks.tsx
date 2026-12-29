import { benchmarkName, isStrategy, type Strategy } from '@/lib/api';
import type { LineName } from '@/lib/compare';

// Every screen lists the strategies in this order
export const strategyOrder: Strategy[] = ['HAA', 'DAA', 'VAA', 'GTAA'];

// The fixed mix comes after the strategies it is held against
export const lineOrder: LineName[] = [...strategyOrder, benchmarkName];

// A strategy is told by its line, never by a colour
const dashes: Record<Strategy, string | undefined> = {
  HAA: undefined,
  DAA: '7 4',
  VAA: '1.5 4',
  GTAA: '3 2.5',
};

export const fillOf = (name: LineName, strong: boolean) =>
  name === benchmarkName
    ? 'var(--color-early)'
    : strong
      ? 'var(--color-ink)'
      : 'var(--color-sub)';

// The fixed mix is a wide pale band behind the strategies' lines
export const strokeOf = (name: LineName, strong: boolean) => ({
  stroke: isStrategy(name) ? fillOf(name, strong) : 'var(--color-axis)',
  strokeWidth: isStrategy(name) ? (strong ? 2.5 : 1.5) : 4,
  strokeDasharray: isStrategy(name) ? dashes[name] : undefined,
});

export function LineSample({
  name,
  strong,
}: {
  name: LineName;
  strong: boolean;
}) {
  return (
    <svg aria-hidden="true" width="24" height="4">
      <line x1="0" x2="24" y1="2" y2="2" {...strokeOf(name, strong)} />
    </svg>
  );
}

// Label tops beside the line ends, given from the highest: pushed apart, then
// back up from the bottom, moving only the ones in the way
export const spreadLabels = (ends: number[], height: number, limit: number) => {
  const tops: number[] = [];
  for (const end of ends) {
    tops.push(Math.max(end, (tops.at(-1) ?? -99) + height));
  }
  let bottom = limit - height;
  for (let i = tops.length - 1; i >= 0; i--) {
    tops[i] = Math.min(tops[i], bottom);
    bottom = tops[i] - height;
  }

  return tops;
};

// The low and the high of every ten days, and the last day: daily steps blur
// the dashes, and plain sampling would skip a crash
export const turns = (values: number[], start = 0) => {
  const last = values.length - 1;
  const days = new Set([start]);
  for (let from = start; from <= last; from += 10) {
    let low = from;
    let high = from;
    for (let i = from; i < from + 10 && i <= last; i++) {
      if (values[i] < values[low]) low = i;
      if (values[i] > values[high]) high = i;
    }
    days.add(Math.min(low, high)).add(Math.max(low, high));
  }

  return [...days.add(last)];
};
