'use client';

import { useUi } from '@/components/Settings';

export default function ErrorPage({ retry }: { retry: () => void }) {
  const { t } = useUi();
  return (
    <section className="panel">
      <div className="empty" role="alert">
        <h1 className="h2">{t('failed')}</h1>
        <button type="button" className="main-button" onClick={retry}>
          {t('retry')}
        </button>
      </div>
    </section>
  );
}
