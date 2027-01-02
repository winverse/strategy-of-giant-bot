'use client';

import { useSearchParams } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  startTransition,
  useContext,
  useRef,
  useState,
} from 'react';
import { setWatched } from '@/lib/actions';
import type { PlanChoice, Updown } from '@/lib/settings';
import { type Lang, uiOf } from '@/lib/ui';
import type { User } from '@/lib/user';

export type SheetName = 'search' | 'settings' | 'plan' | 'login' | 'account';

type Settings = {
  lang: Lang;
  plan: PlanChoice;
  updown: Updown;
  user: User | null;
  watched: string[];
  // Those of them the API already holds
  saved: string[];
  watch: (name: string) => void;
  // The heart pressed before signing in, saved right after
  pending: string;
  loginFailed: boolean;
  sheet: SheetName | null;
  open: (sheet: SheetName | null) => void;
};

const marked = (list: string[], name: string, on: boolean) => [
  ...list.filter((x) => x !== name),
  ...(on ? [name] : []),
];

const Context = createContext<Settings | null>(null);

export function SettingsProvider({
  lang,
  plan,
  updown,
  user,
  children,
}: Pick<Settings, 'lang' | 'plan' | 'updown' | 'user'> & {
  children: ReactNode;
}) {
  const loginFailed = useSearchParams().get('signin') === 'failed';
  const [sheet, setSheet] = useState<SheetName | null>(
    loginFailed ? 'login' : null,
  );
  const [pending, setPending] = useState('');
  // What the API holds, and on top of it the presses still on their way
  const [seen, setSeen] = useState(user);
  const [saved, setSaved] = useState(user?.watched ?? []);
  const [asked, setAsked] = useState<Record<string, boolean>>({});
  if (user !== seen) {
    setSeen(user);
    setSaved(user?.watched ?? []);
  }
  const watched = Object.entries(asked).reduce(
    (list, [name, on]) => marked(list, name, on),
    saved,
  );
  const presses = useRef<Record<string, number>>({});

  const open = (next: SheetName | null) => {
    setSheet(next);
    setPending('');
    if (loginFailed && !next)
      window.history.replaceState(null, '', window.location.pathname);
  };
  const askLogin = (name: string) => {
    setSheet('login');
    setPending(name);
  };
  const watch = (name: string) => {
    if (!user) return askLogin(name);

    const on = !watched.includes(name);
    const press = (presses.current[name] ?? 0) + 1;
    presses.current[name] = press;
    setAsked((now) => ({ ...now, [name]: on }));
    startTransition(async () => {
      const result = await setWatched(name, on);
      if (result === 'saved') setSaved((now) => marked(now, name, on));
      if (presses.current[name] === press)
        setAsked(({ [name]: _, ...others }) => others);
      if (result === 'signedOut') askLogin(name);
    });
  };

  return (
    <Context
      value={{
        lang,
        plan,
        updown,
        user,
        watched,
        saved,
        watch,
        pending,
        loginFailed,
        sheet,
        open,
      }}
    >
      {children}
    </Context>
  );
}

export const useSettings = () => {
  const settings = useContext(Context);
  if (!settings) throw new Error('useSettings needs a SettingsProvider');
  return settings;
};
export const useUi = () => uiOf(useSettings().lang);
