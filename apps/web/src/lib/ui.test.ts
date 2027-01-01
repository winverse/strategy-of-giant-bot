/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { etfNames } from '@/lib/etfs';
import { koreaNames, strategyNames } from '@/lib/strategies';
import { pct, share, signed, toneOf, uiOf, usd } from '@/lib/ui';
import { words } from '@/lib/words';

const ko = uiOf('ko');
const en = uiOf('en');

describe('숫자', () => {
  it('반올림해 0이면 부호와 색이 없다', () => {
    expect(pct(-0.001)).toBe('0.00%');
    expect(toneOf(-0.001)).toBe('');
    expect(signed(0.004)).toBe('0.00');
  });
  it('음수는 하이픈이 아니라 빼기 기호다', () => {
    expect(pct(-1.234, 1)).toBe('−1.2%');
    expect(usd(1234.5)).toBe('$1,234.50');
    expect(share(66.6667)).toBe('66.7%');
  });
});

describe('날짜', () => {
  it('언어마다 다르게 쓴다', () => {
    expect(ko.day('2026-01-05', true)).toBe('2026년 1월 5일');
    expect(en.day('2026-01-05', true)).toBe('Jan 5, 2026');
    expect(ko.month('2026-01')).toBe('26년 1월');
  });
  it('영어 서수와 요일, 말일을 맞게 쓴다', () => {
    const said = ['m1', 'm2', 'm3', 'm11', 'm22', 'm31'].map(en.planDay);
    ['1st', '2nd', '3rd', '11th', '22nd'].forEach((day, i) => {
      expect(said[i]).toContain(day);
    });
    expect(said[5]).toBe(en.t('onLast'));
    expect([ko.weekday(1), en.weekday(5)]).toEqual(['월', 'Fri']);
  });
});

it('모든 말은 두 언어로 있다', () => {
  for (const [word, texts] of Object.entries(words))
    expect([word, texts.length, texts.every(Boolean)]).toEqual([word, 2, true]);
});

it('전략과 ETF마다 설명이 있고 주소가 다르다', () => {
  for (const ui of [ko, en])
    for (const name of [...strategyNames, ...koreaNames, ...etfNames])
      expect([name, ui.about(name)]).not.toEqual([name, '']);
  expect(ko.label('K-MA200')).toBe('K-200일선');
  expect(ko.label('360750')).toBe('미국 S&P 500');
  expect(ko.path('K-HAA')).toBe('/strategies/K-HAA');
  expect(ko.path('HAA')).toBe('/strategies/HAA');
  expect(en.path('SPY')).toBe('/stocks/SPY');
});
