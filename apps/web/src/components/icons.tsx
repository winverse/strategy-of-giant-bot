import type { ReactNode } from 'react';
import type { Kind } from '@/lib/etfs';

type Drawing = { children: ReactNode; width?: number };

function Line({ children, width = 2.2 }: Drawing) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function Solid({ children }: Drawing) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Mark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="var(--brand)" />
      <path
        d="M11 11h26v10H21v6h32v26H11V43h32v-6H11zM43 11h10v10H43z"
        fill="#fff"
      />
    </svg>
  );
}

export const Search = () => (
  <Line>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </Line>
);
export const Gear = () => (
  <Line>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="2.6" />
    <circle cx="8" cy="17" r="2.6" />
  </Line>
);
export const Back = () => (
  <Line>
    <path d="m15 5-7 7 7 7" />
  </Line>
);
export const Close = () => (
  <Line>
    <path d="m6 6 12 12M18 6 6 18" />
  </Line>
);
export const Down = () => (
  <Line width={2.4}>
    <path d="m7 10 5 5 5-5" />
  </Line>
);
export const Arrow = () => (
  <Line width={2.6}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Line>
);

export const Heart = () => (
  <Solid>
    <path d="M12 20.500S3 15.400 3 9.200A4.800 4.800 0 0 1 12 6.700a4.800 4.800 0 0 1 9 2.500c0 6.200-9 11.300-9 11.300z" />
  </Solid>
);
export const Person = () => (
  <Line>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.500 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500" />
  </Line>
);

// Google's own colours and shape: its rules for the button allow no other
export const Google = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

export const Home = () => (
  <Solid>
    <path d="M12 3.2 3.5 10v9.5c0 .8.7 1.5 1.5 1.5h4.500v-6h5v6H19c.8 0 1.500-.7 1.500-1.500V10z" />
  </Solid>
);
export const Bars = () => (
  <Solid>
    <rect x="3" y="12" width="5" height="9" rx="1.5" />
    <rect x="9.5" y="4" width="5" height="17" rx="1.5" />
    <rect x="16" y="9" width="5" height="12" rx="1.5" />
  </Solid>
);
export const Calendar = () => (
  <Solid>
    <path d="M7 2.5v2H5A2 2 0 0 0 3 6.500V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.500a2 2 0 0 0-2-2h-2v-2h-2.200v2H9.200v-2zM5.200 10h13.600v8.800H5.200z" />
  </Solid>
);
export const Squares = () => (
  <Solid>
    <rect x="3" y="3" width="8" height="8" rx="2" />
    <rect x="13" y="3" width="8" height="8" rx="2" />
    <rect x="3" y="13" width="8" height="8" rx="2" />
    <rect x="13" y="13" width="8" height="8" rx="2" />
  </Solid>
);
export const Bird = () => (
  <Solid>
    <path d="M20.500 7.200 18 6.400A4.200 4.200 0 0 0 10 7.800C9.600 11 7.500 13.400 3 15.500c1.800.9 3.700 1.200 5.500 1C10 18 12 18.500 13.800 18c3.400-.9 5-3.900 4.500-7.200-.1-.9-.1-1.700.2-2.400z" />
    <path
      d="M10.500 18.300v2.700M14 18v3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </Solid>
);

export function Warning() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path
        d="M12 4 21 19.500H3z"
        fill="var(--flee)"
        stroke="var(--flee)"
        strokeWidth="2.5"
      />
      <path
        d="M12 9.500v4.500M12 17v.1"
        stroke="var(--ink)"
        strokeWidth="2.2"
      />
    </svg>
  );
}

const glyphs: Record<Kind, ReactNode> = {
  stock: <path d="m4 16 5-6 4 4 7-8" />,
  bond: <path d="M6 3.500h12v17H6zM9.500 9h5M9.500 13h5" />,
  goods: <path d="M7 3.500h10v17H7zM7 9h10M7 15h10" />,
  estate: <path d="M4 20.500V10l8-6 8 6v10.500zM10 20.500v-6h4v6" />,
  cash: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v10M9 9.500h4.500a1.800 1.800 0 0 1 0 3.600h-3a1.800 1.800 0 0 0 0 3.600" />
    </>
  ),
};
export const KindSign = ({ kind }: { kind: Kind }) => (
  <Line width={2.4}>{glyphs[kind]}</Line>
);
