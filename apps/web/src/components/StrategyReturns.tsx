import { css } from 'styled-system/css';
import { Signed } from '@/components/ui';
import type { Portfolio } from '@/lib/api';
import { formatShortDate } from '@/lib/format';

const windows = [
  { key: 'week', label: '1주' },
  { key: 'month', label: '1개월' },
  { key: 'year', label: '1년' },
  { key: 'threeYears', label: '3년' },
  { key: 'fiveYears', label: '5년' },
] as const;

// The strategy's own simulated return over 1 week, 1 month and 1, 3 and 5
// years, each with the close it starts from. A window the prices do not reach
// shows "데이터 부족" instead of a number.
export function StrategyReturns({
  portfolio,
  size = 'home',
}: {
  portfolio: Portfolio;
  size?: 'home' | 'page';
}) {
  return (
    <dl
      className={css({
        display: 'grid',
        // Three then two on a phone, one row of five from tablet up; the home
        // screen's narrow left column on a desktop goes back to three then two
        // so the numbers stay large
        gridTemplateColumns:
          size === 'page'
            ? {
                base: 'repeat(3, minmax(0, 1fr))',
                md: 'repeat(5, minmax(0, 1fr))',
              }
            : {
                base: 'repeat(3, minmax(0, 1fr))',
                md: 'repeat(5, minmax(0, 1fr))',
                lg: 'repeat(3, minmax(0, 1fr))',
              },
        rowGap: '3',
        columnGap: '2',
      })}
    >
      {windows.map(({ key, label }) => {
        const window = portfolio.trailing[key];
        return (
          <div
            key={key}
            className={css({
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5',
              minWidth: '0',
            })}
          >
            <dt className={css({ fontSize: '13px', color: 'sub' })}>{label}</dt>
            <dd>
              <Signed
                value={window?.rateOfReturn}
                className={css({
                  display: 'block',
                  fontWeight: '700',
                  letterSpacing: '-0.03em',
                  lineHeight: '1.2',
                  fontSize:
                    size === 'page'
                      ? { base: '24px', md: '32px' }
                      : { base: '21px', md: '24px' },
                })}
              />
              <span className={css({ fontSize: '12px', color: 'sub' })}>
                {window ? `${formatShortDate(window.from)}부터` : '데이터 부족'}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export const portfolioRule =
  '모의 수익률: 월말 종가마다 그달 배분으로 다시 사고, 다음 월말까지 그대로 들고 간 가상 포트폴리오. 수정 종가(배당 포함)로 매일 평가하고, 수수료·세금·체결 차이는 빼지 않았어요. 그날 가격이 없는 종목은 직전 종가를 써요.';
