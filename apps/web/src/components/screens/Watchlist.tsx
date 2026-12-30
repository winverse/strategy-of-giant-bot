'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Heart } from '@/components/icons';
import { Pct } from '@/components/parts';
import { useSettings, useUi } from '@/components/Settings';
import { GoogleButton, WatchRow } from '@/components/Watch';
import { usd } from '@/lib/ui';
import type { WatchView } from '@/lib/views';

function Guest() {
  const { t } = useUi();
  return (
    <div className="empty">
      <Heart />
      <b>{t('guest')}</b>
      <span className="sub">{t('guestNote')}</span>
      <GoogleButton />
    </div>
  );
}

function Empty() {
  const { t, lang } = useUi();
  return (
    <div className="empty">
      <Heart />
      <b>{t('empty')}</b>
      <Link className="main-button" href={`/${lang}/etf`}>
        {t('seeAll')}
      </Link>
    </div>
  );
}

export function WatchlistScreen({ view }: { view: WatchView }) {
  const { t } = useUi();
  const { user, watched, saved } = useSettings();
  // A heart taken off here leaves at once
  const rows = view.filter(({ name }) => watched.includes(name));
  // Going back shows the page as it was, without a heart added since
  const router = useRouter();
  const missing = saved
    .filter((name) => !view.some((row) => row.name === name))
    .join();
  useEffect(() => {
    if (missing) router.refresh();
  }, [missing, router]);

  return (
    <section className="panel">
      <h1 className="h2">{t('watch')}</h1>
      {!user ? (
        <Guest />
      ) : !watched.length ? (
        <Empty />
      ) : (
        <div className="grid2">
          {rows.map(({ name, recent, price, change }) => (
            <WatchRow key={name} name={name} recent={recent}>
              {price === null ? (
                <>
                  <b>
                    <Pct value={change} />
                  </b>
                  <span className="sub">{t('ytd')}</span>
                </>
              ) : (
                <>
                  <b>{usd(price)}</b>
                  <Pct value={change} />
                </>
              )}
            </WatchRow>
          ))}
        </div>
      )}
    </section>
  );
}
