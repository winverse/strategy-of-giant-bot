import { cn } from '@/lib/utils';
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
      className={cn(
        'grid gap-y-3 gap-x-2',
        size === 'page'
          ? 'grid-cols-3 md:grid-cols-5'
          : 'grid-cols-3 md:grid-cols-5 lg:grid-cols-3',
      )}
    >
      {windows.map(({ key, label }) => {
        const window = portfolio.trailing[key];
        return (
          <div key={key} className="flex flex-col gap-0.5 min-w-0">
            <dt className="text-13 text-sub">{label}</dt>
            <dd>
              <Signed
                value={window?.rateOfReturn}
                className={cn(
                  'block font-bold tracking-tighter leading-tight',
                  size === 'page' ? 'text-24 md:text-32' : 'text-21 md:text-24',
                )}
              />
              <span className="text-12 text-sub">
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
