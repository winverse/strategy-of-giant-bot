import { type Etf, etfs, isEtf, koreaEtfOf } from '@/lib/etfs';
import {
  baseOf,
  isKorea,
  isStrategy,
  type Measure,
  MIX,
} from '@/lib/strategies';
import { type Word, words } from '@/lib/words';

export const languages = ['ko', 'en'] as const;
export type Lang = (typeof languages)[number];
export const isLang = (value: unknown): value is Lang =>
  value === 'ko' || value === 'en';

export const toneOf = (value: number) => {
  const shown = Number(value.toFixed(2));
  return shown > 0 ? 'up' : shown < 0 ? 'down' : '';
};

const MONTHS = [
  ...['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
  ...['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
];
const ORDINALS: Record<string, string> = { one: 'st', two: 'nd', few: 'rd' };
const ordinal = new Intl.PluralRules('en', { type: 'ordinal' });

const sign = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '');

export const pct = (value: number, digits = 2) => {
  const shown = Number(value.toFixed(digits));
  return `${sign(shown)}${Math.abs(shown).toFixed(digits)}%`;
};
export const signed = (value: number, unit = '') => {
  const shown = Number(value.toFixed(2));
  return `${sign(shown)}${Math.abs(shown).toFixed(2)}${unit}`;
};
export const usd = (value: number) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const share = (ratio: number) => `${Number(ratio.toFixed(1))}%`;

// Every text, date and name in one language
const createUi = (lang: Lang) => {
  const at = lang === 'ko' ? 0 : 1;
  const t = (word: Word, fill: Record<string, string | number> = {}) =>
    Object.entries(fill).reduce(
      (text, [key, value]) => text.replace(`{${key}}`, String(value)),
      words[word][at] as string,
    );
  const has = (word: string): word is Word => Object.hasOwn(words, word);

  const day = (date: string, withYear = false) => {
    const [y, m, d] = date.split('-').map(Number);
    if (lang === 'ko')
      return withYear ? `${y}년 ${m}월 ${d}일` : `${m}월 ${d}일`;
    return `${MONTHS[m - 1]} ${d}${withYear ? `, ${y}` : ''}`;
  };
  const month = (date: string) => {
    const [y, m] = date.split('-').map(Number);
    return lang === 'ko'
      ? `${String(y).slice(2)}년 ${m}월`
      : `${MONTHS[m - 1]} ${y}`;
  };
  const monthOnly = (date: string) => {
    const m = Number(date.slice(5, 7));
    return lang === 'ko' ? `${m}월` : MONTHS[m - 1];
  };
  // Monday is 1
  const weekday = (n: number) =>
    new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(
      Date.UTC(2024, 0, n),
    );
  // A rebalancing day: 'm1' to 'm31', 'w1' to 'w5', 'd' or 'y'
  const planDay = (key: string) => {
    const n = Number(key.slice(1));
    if (key === 'y') return t('yearEnd');
    if (key === 'never') return t('neverTrades');
    if (key === 'd') return t('everyDay');
    if (key[0] === 'w') return t('onWeek', { d: weekday(n) });
    if (n === 31) return t('onLast');
    return t('onMonth', {
      d: lang === 'ko' ? n : `${n}${ORDINALS[ordinal.select(n)] ?? 'th'}`,
    });
  };

  const etfName = (name: Etf) => etfs[name][at + 1];
  // The short name: HAA, 200-day average, SPY
  const label = (name: string): string => {
    if (isKorea(name)) return `K-${label(baseOf(name))}`;
    return has(`n_${name}`)
      ? t(`n_${name}` as Word)
      : (koreaEtfOf(name)?.label ?? name);
  };
  // What it is, in words
  const about = (name: string) => {
    if (name === MIX) return t('mixName');
    if (isStrategy(name))
      return t((has(`s_${name}`) ? `s_${name}` : `s_${baseOf(name)}`) as Word);
    return isEtf(name) ? etfName(name) : (koreaEtfOf(name)?.product ?? '');
  };
  const unit = (measure: Measure) =>
    measure === 'jobs' ? t('points') : measure === 'score' ? '' : '%';
  // Most scores are a distance from a line, so they carry a sign
  const score = (value: number, measure: Measure) =>
    measure === 'wins'
      ? `${value}/12`
      : measure === 'risk'
        ? `${value.toFixed(1)}%`
        : signed(value, unit(measure));
  const path = (name: string) =>
    `/${isStrategy(name) ? 'strategies' : 'stocks'}/${name}`;

  return {
    lang,
    t,
    has,
    day,
    month,
    monthOnly,
    weekday,
    planDay,
    etfName,
    label,
    about,
    score,
    path,
  };
};

export type Ui = ReturnType<typeof createUi>;
const uis: Record<Lang, Ui> = { ko: createUi('ko'), en: createUi('en') };
export const uiOf = (lang: Lang) => uis[lang];
