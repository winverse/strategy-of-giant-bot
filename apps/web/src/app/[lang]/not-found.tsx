'use client';

import Link from 'next/link';
import { useUi } from '@/components/Settings';

export default function NotFound() {
  const { t, lang } = useUi();
  return (
    <section className="panel">
      <div className="empty">
        <h1 className="h2">{t('notFound')}</h1>
        <Link className="main-button" href={`/${lang}`}>
          {t('toHome')}
        </Link>
      </div>
    </section>
  );
}
