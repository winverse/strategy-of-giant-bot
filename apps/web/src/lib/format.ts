const MINUS = '−';

// 16.67 -> "16.67%", 50 -> "50%"
export const formatRatio = (ratio: number) => `${Number(ratio.toFixed(2))}%`;

// 12.3 -> "+12.30", -5.678 -> "−5.68", 0 -> "0.00"; the minus is U+2212
export const formatSigned = (value: number, digits = 2, suffix = '') => {
  const fixed = Math.abs(value).toFixed(digits);

  if (Number(fixed) === 0) return `${(0).toFixed(digits)}${suffix}`;

  return `${value > 0 ? '+' : MINUS}${fixed}${suffix}`;
};

export const formatPercent = (value: number, digits = 2) =>
  formatSigned(value, digits, '%');

// For narrow table cells: no plus sign, a true minus. -49.9 -> "−50".
// A value that would round to zero keeps one more digit, so -0.4 reads
// "−0.4" and its sign is never lost.
export const formatCell = (value: number, digits = 0): string => {
  const fixed = Math.abs(value).toFixed(digits);

  if (Number(fixed) === 0) {
    return value !== 0 && digits < 2
      ? formatCell(value, digits + 1)
      : (0).toFixed(digits);
  }

  return `${value < 0 ? MINUS : ''}${fixed}`;
};

// US dollars as traded: 738.86 -> "$738.86"
export const formatPrice = (value: number) =>
  `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Shares traded, in Korean units: 123456789 -> "1.23억", 75000000 -> "7,500만"
export const formatVolume = (value: number) => {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}억`;
  if (value >= 1e4)
    return `${Math.round(value / 1e4).toLocaleString('ko-KR')}만`;
  return value.toLocaleString('ko-KR');
};

export type Direction = 'up' | 'down' | 'flat';

export const direction = (value: number | null | undefined): Direction =>
  value === null || value === undefined || value === 0
    ? 'flat'
    : value > 0
      ? 'up'
      : 'down';

// "2026-12-02" -> "12월 2일", with the year when asked: "2026년 12월 2일"
export const formatDate = (date: string, withYear = false) => {
  const [year, month, day] = date.split('-').map(Number);
  return `${withYear ? `${year}년 ` : ''}${month}월 ${day}일`;
};

// "2026-12-02" -> "26.12.02", the short form the axes and tables use
export const formatShortDate = (date: string) =>
  `${date.slice(2, 4)}.${date.slice(5, 7)}.${date.slice(8, 10)}`;

// For the 12-month grid on a phone, about 22px a cell: whole numbers, and
// thousands as "k". A non-zero value that rounds to zero keeps its sign as
// "−0" or "+0".
export const formatCompact = (value: number): string => {
  const sign = value < 0 ? MINUS : '';
  const whole = Math.round(Math.abs(value));

  if (whole === 0) return value === 0 ? '0' : `${sign || '+'}0`;
  if (whole >= 1000) return `${sign}${Math.round(whole / 1000)}k`;

  return `${sign}${whole}`;
};

// "2026-12-02" -> "12.02"
export const formatMonthDay = (date: string) =>
  `${date.slice(5, 7)}.${date.slice(8, 10)}`;
