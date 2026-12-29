import { css } from 'styled-system/css';

// Holds the page's shape while the first request of the day fetches prices
export function Skeleton({ blocks = [320, 560] }: { blocks?: number[] }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={css({ display: 'grid', gap: { base: '3', md: '5' } })}
    >
      <p
        className={css({
          color: 'sub',
          fontSize: '14px',
          paddingInline: { base: '4', md: '1' },
        })}
      >
        가격을 불러오는 중이에요. 하루 첫 요청은 20초쯤 걸릴 수 있어요.
      </p>
      {blocks.map((height) => (
        <div
          key={height}
          aria-hidden="true"
          className={css({
            bg: 'panel',
            borderRadius: { base: '0', md: 'panel' },
            opacity: '0.7',
          })}
          style={{ height }}
        />
      ))}
    </div>
  );
}
