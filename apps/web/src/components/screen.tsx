import type { ReactNode } from 'react';

// One white column, for the screens that follow DESIGN.md
export function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-panel">
      <main className="mx-auto max-w-160 px-5 pt-3 pb-12">{children}</main>
    </div>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-16 text-16 text-sub">
      가격을 불러오는 중입니다. 하루 첫 요청은 20초쯤 걸릴 수 있습니다.
    </p>
  );
}

export function Credit() {
  return (
    <>
      데이터:{' '}
      <a
        href="https://equibles.com"
        target="_blank"
        rel="noopener noreferrer"
        className="-my-3 inline-block py-3 underline underline-offset-3"
      >
        Equibles
      </a>
    </>
  );
}

export const footnote = 'mt-5 text-14 text-sub';
