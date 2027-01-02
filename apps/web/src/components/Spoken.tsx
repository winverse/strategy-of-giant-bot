import type { ReactNode } from 'react';

// Says what is read on a chart; the chart itself is one picture to a screen reader
export const Spoken = ({ children }: { children: ReactNode }) => (
  <span className="sr" aria-live="polite">
    {children}
  </span>
);
