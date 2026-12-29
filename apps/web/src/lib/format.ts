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

// US dollars as traded: 738.86 -> "$738.86"
export const formatPrice = (value: number) =>
  `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// "2026-12-02" -> "12월 2일", with the year when asked: "2026년 12월 2일"
export const formatDate = (date: string, withYear = false) => {
  const [year, month, day] = date.split('-').map(Number);
  return `${withYear ? `${year}년 ` : ''}${month}월 ${day}일`;
};
