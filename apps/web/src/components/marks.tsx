import type { Strategy } from '@/lib/api';

// Every screen lists the strategies in this order
export const strategyOrder: Strategy[] = ['HAA', 'DAA', 'VAA'];

// A strategy is told by its line, never by a colour
export const dashes: Record<Strategy, string | undefined> = {
  HAA: undefined,
  DAA: '7 4',
  VAA: '1.5 4',
};

export const strokeOf = (strong: boolean) =>
  strong ? 'var(--color-ink)' : 'var(--color-sub)';

export function LineSample({
  strategy,
  strong,
}: {
  strategy: Strategy;
  strong: boolean;
}) {
  return (
    <svg aria-hidden="true" width="24" height="4">
      <line
        x1="0"
        x2="24"
        y1="2"
        y2="2"
        stroke={strokeOf(strong)}
        strokeWidth={strong ? 2.5 : 1.5}
        strokeDasharray={dashes[strategy]}
      />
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

// The low and the high of every five days, and the last day: daily steps blur
// the dashes, and plain sampling would skip a crash
export const weekly = (values: number[], start = 0) => {
  const last = values.length - 1;
  const days = new Set([start]);
  for (let from = start; from <= last; from += 5) {
    let low = from;
    let high = from;
    for (let i = from; i < from + 5 && i <= last; i++) {
      if (values[i] < values[low]) low = i;
      if (values[i] > values[high]) high = i;
    }
    days.add(Math.min(low, high)).add(Math.max(low, high));
  }

  return [...days.add(last)];
};
