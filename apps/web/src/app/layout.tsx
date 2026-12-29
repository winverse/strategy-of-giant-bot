import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '거인의 전략',
  description:
    'VAA, DAA, HAA의 이번 달 배분과 모의 수익률, 종목별 일봉·주봉·월봉',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko">
      <head>
        {/* Pretendard (SIL OFL 1.1), self-hosted as its author ships it:
            unicode-range pieces that load only when a page uses them */}
        <link
          rel="stylesheet"
          href="/fonts/pretendard/pretendardvariable-dynamic-subset.css"
        />
      </head>
      <body>
        {/* Its own stacking context: the charts' canvases and the sticky bar
            have a z-index and would otherwise sit above Base UI's portals */}
        <div className="isolate">{children}</div>
      </body>
    </html>
  );
}
