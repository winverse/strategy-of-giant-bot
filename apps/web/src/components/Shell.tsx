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
import { bare } from '@/lib/back';

const menus = [
  { word: 'home', path: '/', Icon: Home },
  { word: 'strategies', path: '/screener', Icon: Bars },
  { word: 'month', path: '/holdings', Icon: Calendar },
  { word: 'canary', path: '/canary', Icon: Bird },
  { word: 'etf', path: '/stocks', Icon: Squares },
  { word: 'watch', path: '/watchlist', Icon: Heart },
] as const;
// Five fit a phone; the ETFs are at the end of the prices on home
const tabs = menus.filter(({ word }) => word !== 'etf');

export function BackButton() {
  const router = useRouter();
  const { t } = useUi();
  return (
    <button
      type="button"
      className="icon back"
      aria-label={t('back')}
      onClick={() =>
        window.history.length > 1 ? router.back() : router.push('/')
      }
    >
      <Back />
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { open, lang, user } = useSettings();
  const { t } = useUi();
  const page = bare(usePathname());
  const inside = /^\/(strategies|stocks)\//.test(page);
  const isCurrent = (path: string) =>
    path === page ||
    (path === '/screener' && page.startsWith('/strategies/')) ||
    (path === '/stocks' && page.startsWith('/stocks/'));
  const link = (path: string) => ({
    href: path,
    'aria-current': isCurrent(path) ? ('page' as const) : undefined,
  });

  return (
    <>
      <header className={`top ${inside ? 'in' : ''}`}>
        {inside && <BackButton />}
        <Link className="logo" href="/">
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
            {page !== '/canary' && page !== '/privacy' && (
              <span>{t('foot')}</span>
            )}
            {(page === '/screener' || page.startsWith('/strategies/K-')) &&
              lang === 'ko' && (
                <a
                  href="https://www.data.go.kr/data/15094806/openapi.do"
                  target="_blank"
                  rel="noopener"
                >
                  {t('krCredit')}
                </a>
              )}
            <Link href="/privacy">{t('privacy')}</Link>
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
