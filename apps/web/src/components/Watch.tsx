'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Google, Heart } from '@/components/icons';
import { Names, Spark, Tile } from '@/components/parts';
import { useSettings, useUi } from '@/components/Settings';

export function HeartButton({ name }: { name: string }) {
  const { watched, watch } = useSettings();
  const ui = useUi();
  return (
    <button
      type="button"
      className="icon heart"
      aria-pressed={watched.includes(name)}
      aria-label={ui.t('inWatch', { n: ui.label(name) })}
      onClick={() => watch(name)}
    >
      <Heart />
    </button>
  );
}

// A strategy or an ETF in a list: its line, its figures and its heart
export function WatchRow({
  name,
  recent,
  children,
}: {
  name: string;
  recent: number[];
  children: ReactNode;
}) {
  const ui = useUi();
  return (
    <div className="etfrow">
      <Link href={ui.path(name)}>
        <Tile name={name} />
        <Names name={name} />
      </Link>
      {recent.length > 0 ? <Spark values={recent} /> : <span />}
      <span className="num">{children}</span>
      <HeartButton name={name} />
    </div>
  );
}

export function GoogleButton() {
  const { pending } = useSettings();
  const { t } = useUi();
  const query = new URLSearchParams({ back: usePathname(), heart: pending });
  return (
    // Not a Link: it leaves the app, and must not be loaded ahead
    <a className="google" href={`/auth/google?${query}`}>
      <Google />
      <span>{t('google')}</span>
    </a>
  );
}

export function Face({ name, small }: { name: string; small?: boolean }) {
  return (
    <span className={`face ${small ? 's' : ''}`} aria-hidden="true">
      {[...name][0]}
    </span>
  );
}
