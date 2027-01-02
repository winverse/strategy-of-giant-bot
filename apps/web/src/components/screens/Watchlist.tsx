'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Heart } from '@/components/icons';
import { Credit, Pct } from '@/components/parts';
import { useSettings, useUi } from '@/components/Settings';
import { GoogleButton, WatchRow } from '@/components/Watch';
import { isKorea } from '@/lib/strategies';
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
  const { t } = useUi();
  return (
    <div className="empty">
      <Heart />
      <b>{t('empty')}</b>
      <Link className="main-button" href="/stocks">
        {t('seeAll')}
      </Link>
    </div>
  );
}

export function WatchlistScreen({ view }: { view: WatchView }) {
  const { t } = useUi();
  const { lang, user, watched, saved } = useSettings();
  // A heart taken off here leaves at once
  const rows = view.filter(({ name }) => watched.includes(name));
  // Strategies bought in Korea are left out in English
  const shown = lang === 'ko' ? watched : watched.filter((x) => !isKorea(x));
  // Kept in reach of their hearts while there are no prices in Korea
  const closed = shown.filter(
    (name) => isKorea(name) && !view.some((row) => row.name === name),
  );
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
      <div className="row between">
        <h1 className="h2">{t('watch')}</h1>
        {user && shown.length > 0 && <Credit />}
      </div>
      {!user ? (
        <Guest />
      ) : !shown.length ? (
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
          {closed.map((name) => (
            <WatchRow key={name} name={name} recent={[]}>
              <span className="sub">{t('noPrice')}</span>
            </WatchRow>
          ))}
        </div>
      )}
    </section>
  );
}
