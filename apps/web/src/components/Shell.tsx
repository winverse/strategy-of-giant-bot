'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  Back,
  Bars,
  Bird,
  Calendar,
  Gear,
  Heart,
  Home,
  Mark,
  Person,
  Search,
  Squares,
} from '@/components/icons';
import { Sheets } from '@/components/Sheets';
import { useSettings, useUi } from '@/components/Settings';
import { Face } from '@/components/Watch';

const menus = [
  { word: 'home', path: '', Icon: Home },
  { word: 'strategies', path: '/strategies', Icon: Bars },
  { word: 'month', path: '/month', Icon: Calendar },
  { word: 'canary', path: '/canary', Icon: Bird },
  { word: 'etf', path: '/etf', Icon: Squares },
  { word: 'watch', path: '/watch', Icon: Heart },
] as const;
// Five fit a phone; the ETFs are at the end of the prices on home
const tabs = menus.filter(({ word }) => word !== 'etf');

export function BackButton() {
  const router = useRouter();
  const { t, lang } = useUi();
  return (
    <button
      type="button"
      className="icon back"
      aria-label={t('back')}
      onClick={() =>
        window.history.length > 1 ? router.back() : router.push(`/${lang}`)
      }
    >
      <Back />
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { open, user } = useSettings();
  const { t, lang } = useUi();
  const page = usePathname().slice(lang.length + 1);
  const inside = /^\/(strategy|etf)\//.test(page);
  const isCurrent = (path: string) =>
    path === page ||
    (path === '/strategies' && page.startsWith('/strategy/')) ||
    (path === '/etf' && page.startsWith('/etf/'));
  const link = (path: string) => ({
    href: `/${lang}${path}`,
    'aria-current': isCurrent(path) ? ('page' as const) : undefined,
  });

  return (
    <>
      <header className={`top ${inside ? 'in' : ''}`}>
        {inside && <BackButton />}
        <Link className="logo" href={`/${lang}`}>
          <Mark />
          <span>{t('brand')}</span>
        </Link>
        <nav className="menu" aria-label={t('brand')}>
          {menus.map(({ word, path }) => (
            <Link key={word} {...link(path)}>
              {t(word)}
            </Link>
          ))}
        </nav>
        <div className="tools">
          <button
            type="button"
            className="find"
            aria-label={t('search')}
            onClick={() => open('search')}
          >
            <Search />
            <span>{t('searchHint')}</span>
          </button>
          <button
            type="button"
            className="icon"
            aria-label={t('settings')}
            onClick={() => open('settings')}
          >
            <Gear />
          </button>
          {user ? (
            <button
              type="button"
              className="icon"
              aria-label={t('account')}
              onClick={() => open('account')}
            >
              <Face name={user.name} small />
            </button>
          ) : (
            <button
              type="button"
              className="icon in"
              aria-label={t('login')}
              onClick={() => open('login')}
            >
              <Person />
              <span>{t('login')}</span>
            </button>
          )}
        </div>
      </header>
      <div className="wrap">
        <main>
          {children}
          <footer className="foot">
            {page !== '/canary' && <span>{t('foot')}</span>}
            <a href="https://equibles.com" target="_blank" rel="noopener">
              {t('credit')}
            </a>
            {page.startsWith('/etf/') && (
              <a
                href="https://www.tradingview.com/"
                target="_blank"
                rel="noopener"
              >
                TradingView Lightweight Charts™ © 2025 TradingView, Inc.
              </a>
            )}
          </footer>
        </main>
      </div>
      <nav className="tabs" aria-label={t('home')}>
        {tabs.map(({ word, path, Icon }) => (
          <Link key={word} {...link(path)}>
            <Icon />
            <span>{t(word)}</span>
          </Link>
        ))}
      </nav>
      <Sheets />
    </>
  );
}
