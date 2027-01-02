import type { Series } from '@/components/Plot';
import { percentsFrom } from '@/lib/series';
import { MIX, tileOf } from '@/lib/strategies';
import type { Ui } from '@/lib/ui';

// A chart shows four strategies at most, so colours go by place, not strategy
export const toLine = (
  ui: Ui,
  { name, line }: { name: string; line: number[] },
  from: number,
  slot: number,
): Series => {
  const label = ui.label(name);
  return {
    name: label,
    short: label.length > 8 ? tileOf(name) : label,
    values: percentsFrom(line, from),
    color: name === MIX ? 'var(--mix)' : `var(--line-${slot + 1})`,
    dash: name === MIX,
    label: true,
  };
};
