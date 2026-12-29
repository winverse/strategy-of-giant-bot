'use client';

import { css } from 'styled-system/css';
import { ErrorNote } from '@/components/ErrorNote';

// Last resort for an unexpected render error; API failures are handled in the page
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main
      className={css({
        maxWidth: '640px',
        marginInline: 'auto',
        padding: '4',
        display: 'flex',
        flexDirection: 'column',
        gap: '3',
      })}
    >
      <ErrorNote message="화면을 그리는 중 문제가 생겼어요." />
      <button
        type="button"
        onClick={reset}
        className={css({
          alignSelf: 'flex-start',
          minHeight: '11',
          paddingInline: '4',
          borderRadius: 'md',
          bg: 'ink',
          color: 'panel',
          fontWeight: 'bold',
        })}
      >
        다시 시도
      </button>
    </main>
  );
}
