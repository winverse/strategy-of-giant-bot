'use client';

import { createContext, type ReactNode, useContext, useState } from 'react';
import type { PlanChoice, Updown } from '@/lib/settings';
import { type Lang, uiOf } from '@/lib/ui';

export type SheetName = 'search' | 'settings' | 'plan';

type Settings = {
  lang: Lang;
  plan: PlanChoice;
  updown: Updown;
  sheet: SheetName | null;
  open: (sheet: SheetName | null) => void;
};

const Context = createContext<Settings | null>(null);

export function SettingsProvider({
  lang,
  plan,
  updown,
  children,
}: Pick<Settings, 'lang' | 'plan' | 'updown'> & { children: ReactNode }) {
  const [sheet, open] = useState<SheetName | null>(null);

  return (
    <Context value={{ lang, plan, updown, sheet, open }}>{children}</Context>
  );
}

export const useSettings = () => {
  const settings = useContext(Context);
  if (!settings) throw new Error('useSettings needs a SettingsProvider');
  return settings;
};
export const useUi = () => uiOf(useSettings().lang);
