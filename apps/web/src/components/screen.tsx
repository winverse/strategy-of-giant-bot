import type { ReactNode } from 'react';
import { formatDate } from '@/lib/format';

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
      가격을 불러오는 중
    </p>
  );
}

// The one line every screen ends with
export function Footnote({
  asOf,
  simulated,
}: {
  asOf: string | null;
  simulated?: boolean;
}) {
  return (
    <p className="mt-6 flex flex-wrap gap-x-3 border-t border-line pt-4 text-14 text-sub">
      {asOf && <span>{formatDate(asOf)} 기준</span>}
      {simulated && <span>모의 계산, 비용 미반영</span>}
      <a
        href="https://equibles.com"
        target="_blank"
        rel="noopener noreferrer"
        className="-my-3 inline-block py-3 underline underline-offset-3"
      >
        데이터 Equibles
      </a>
    </p>
  );
}
