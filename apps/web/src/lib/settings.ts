import 'server-only';
import { cookies } from 'next/headers';
import type { Every, On } from '@/lib/api';
import type { Lang } from '@/lib/ui';

export type Updown = 'red' | 'green';
export type PlanChoice = { every: Every; on: On };

const lastDay: Record<Every, number> = { month: 31, week: 5, day: 0 };
export const isPlanChoice = (every: unknown, on: unknown) =>
  typeof every === 'string' &&
  Object.hasOwn(lastDay, every) &&
  (on === 'best' ||
    (Number.isInteger(on) &&
      Number(on) >= 1 &&
      Number(on) <= lastDay[every as Every]));

// 'month.best', 'month.15', 'week.3', 'day.best'
export const readPlan = async (): Promise<PlanChoice> => {
  const [every, day] = ((await cookies()).get('plan')?.value ?? '').split('.');
  const on = day === 'best' ? day : Number(day);

  return isPlanChoice(every, on)
    ? { every: every as Every, on }
    : { every: 'month', on: 'best' };
};

// Red is up for Korean readers and green for the others, unless they chose
export const readUpdown = async (lang: Lang): Promise<Updown> => {
  const picked = (await cookies()).get(`updown_${lang}`)?.value;

  return picked === 'red' || picked === 'green'
    ? picked
    : lang === 'ko'
      ? 'red'
      : 'green';
};
