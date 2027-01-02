import type { Facts } from '#take/facts';
import type { Line } from '#take/take.types';

export const longest = { ko: 60, en: 110 };

const numbersIn = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, ''));

// Numbers in names: 1 year, 12-month, 200-day, S&P 500, 60/40
const common = ['1', '5', '12', '200', '500', '60', '40'];

const advice =
  /사세요|파세요|매수하|매도하|사야|팔아야|투자하세요|대비하|추천|\b(you should|buy|sell|recommend|time to|get ready|consider)\b/i;

export const isLine = (value: unknown): value is Line => {
  const { ko, en } = (value ?? {}) as Record<string, unknown>;
  return (
    typeof ko === 'string' &&
    typeof en === 'string' &&
    ko.trim() !== '' &&
    en.trim() !== ''
  );
};

// Why a line may not be shown: a number that is not in the figures, a nudge to
// trade, or too many characters
export const faultsOf = ({ ko, en }: Line, facts: Facts) => {
  const known = new Set([...numbersIn(JSON.stringify(facts)), ...common]);
  return [
    ...numbersIn(`${ko} ${en}`)
      .filter((n) => !known.has(n))
      .map((n) => `unknown number ${n}`),
    ...[ko, en]
      .filter((text) => advice.test(text))
      .map((text) => `sounds like advice: ${text}`),
    ...(ko.length > longest.ko ? [`Korean has ${ko.length} characters`] : []),
    ...(en.length > longest.en ? [`English has ${en.length} characters`] : []),
  ];
};
