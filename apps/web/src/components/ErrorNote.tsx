import { css } from 'styled-system/css';

// Shown instead of data when the API fails; role=alert so it is announced
export function ErrorNote({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className={css({
        padding: '4',
        borderRadius: 'row',
        bg: 'page',
        fontSize: '14px',
      })}
    >
      <strong className={css({ fontWeight: '700' })}>불러오지 못했어요.</strong>{' '}
      {message}
    </p>
  );
}
