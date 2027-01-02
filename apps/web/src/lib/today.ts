import type { Holding, Plans } from '@/lib/api';
import { kindOf } from '@/lib/etfs';

// What the strategies' rules say to do now, for the first card on home

export const groups = ['stock', 'bond', 'short', 'goods'] as const;
export type Group = (typeof groups)[number];
// REITs trade like stocks, and one-to-three-year Treasuries stand in for cash
const groupOf = (name: string): Group => {
  const kind = kindOf(name);
  if (name === 'SHY' || kind === 'cash') return 'short';
  return kind === 'estate' ? 'stock' : kind;
};

const sharesOf = (holdings: Holding[]) => {
  const shares: Record<Group, number> = {
    stock: 0,
    bond: 0,
    short: 0,
    goods: 0,
  };
  for (const { name, ratio } of holdings) shares[groupOf(name)] += ratio;
  return shares;
};

export type Call = 'buy' | 'sell' | 'keep';
// Percentage points in a month; less is one strategy's small change
const moved = 5;
export const callOf = (before: number, now: number): Call => {
  if (now - before >= moved) return 'buy';
  if (before - now >= moved) return 'sell';
  return 'keep';
};

// `on` is set when the trade waits for a later close
export type Task = { names: string[]; on?: string } & (
  | { kind: 'swap'; from: Group; to: Group }
  // Within a group, back to fixed weights, or no change at a signal
  | { kind: 'inside' | 'even' | 'same' }
);
const mixOf = (holdings: Holding[]) =>
  holdings
    .map(({ name, ratio }) => `${name} ${ratio}`)
    .sort()
    .join();
const taskOf = (s: Plans['strategies'][number]): Omit<Task, 'names'> => {
  if (s.kind === 'fixed') return { kind: 'even' };
  const before = s.before?.holdings ?? [];
  if (mixOf(before) === mixOf(s.now.holdings)) return { kind: 'same' };

  const [was, is] = [sharesOf(before), sharesOf(s.now.holdings)];
  const byChange = groups.toSorted((a, b) => is[a] - was[a] - (is[b] - was[b]));
  const [from, to] = [byChange[0], byChange[byChange.length - 1]];
  // A point is rounding
  return is[to] - was[to] < 1
    ? { kind: 'inside' }
    : ({ kind: 'swap', from, to } as Omit<Task, 'names'>);
};

export const toToday = ({ asOf, strategies }: Plans) => {
  const signals = strategies.filter(({ kind }) => kind === 'signal');
  const average = (held: (s: (typeof signals)[number]) => Holding[]) => {
    const all = sharesOf(signals.flatMap(held));
    return (group: Group) => Math.round(all[group] / signals.length);
  };
  const before = average((s) => s.monthAgo);
  const now = average((s) => s.now.holdings);

  // Strategies that do the same today share a line
  const tasks = new Map<string, Task>();
  for (const s of strategies) {
    if (s.now.date !== asOf) continue;
    const task = taskOf(s);
    // Checked at every close, so an unchanged one is no news
    if (s.kind === 'daily' && task.kind === 'same') continue;
    if (s.kind === 'daily') task.on = s.next;
    const key = JSON.stringify(task);
    const same = tasks.get(key);
    if (same) same.names.push(s.name);
    else tasks.set(key, { ...task, names: [s.name] } as Task);
  }
  const dated = strategies.filter(({ kind }) => kind !== 'daily');
  const next = dated.map((s) => s.next).sort()[0];

  return {
    asOf,
    count: signals.length,
    calls: groups.map((group) => ({
      group,
      before: before(group),
      now: now(group),
      call: callOf(before(group), now(group)),
    })),
    tasks: [...tasks.values()],
    next: {
      date: next,
      names: dated.filter((s) => s.next === next).map(({ name }) => name),
    },
  };
};
export type TodayView = ReturnType<typeof toToday>;

// The biggest move each way, for the headline
export const leadsOf = (calls: TodayView['calls']) => {
  const biggest = (call: Call) =>
    calls
      .filter((x) => x.call === call)
      .toSorted(
        (a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before),
      )
      .at(0)?.group;
  return { sell: biggest('sell'), buy: biggest('buy') };
};
