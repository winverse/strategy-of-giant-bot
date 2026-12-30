import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { SettingsProvider } from '@/components/Settings';
import { Shell } from '@/components/Shell';
import { readPlan, readUpdown } from '@/lib/settings';
import { isLang } from '@/lib/ui';
import '../globals.css';

export const metadata: Metadata = {
  title: { default: 'Stratitan', template: '%s | Stratitan' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  viewportFit: 'cover',
};

export default async function Layout({
  children,
  params,
}: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [plan, updown] = await Promise.all([readPlan(), readUpdown(lang)]);

  return (
    <html lang={lang} data-updown={updown}>
      <head>
        {/* Pretendard (SIL OFL 1.1), self-hosted as its author ships it:
            unicode-range pieces that load only when a page uses them */}
        <link
          rel="stylesheet"
          href="/fonts/pretendard/pretendardvariable-dynamic-subset.css"
        />
      </head>
      <body>
        {/* Its own stacking context, under Base UI's portals */}
        <div className="isolate">
          <SettingsProvider lang={lang} plan={plan} updown={updown}>
            <Shell>{children}</Shell>
          </SettingsProvider>
        </div>
      </body>
    </html>
  );
}
