import { describe, expect, it } from 'bun:test';
import { allocateDAA } from '#strategy/allocation/daa';
import { allocateGTAA } from '#strategy/allocation/gtaa';
import { allocateHAA } from '#strategy/allocation/haa';
import { allocateVAA } from '#strategy/allocation/vaa';
import {
  daaMessage,
  gtaaMessage,
  haaMessage,
  vaaMessage,
} from '#strategy/report/message';
import { today } from '#test/fixtures/prices';
import { summaryOf } from '#test/fixtures/summary';

describe('vaaMessage', () => {
  const summary = summaryOf({
    offense: { SPY: 18.2, VEA: -5.3, VWO: 1.2, AGG: 25.7 },
    defense: { SHY: 16.8, IEF: 31.9, LQD: -21.9 },
  });
  const message = vaaMessage(summary, allocateVAA(summary), today);

  it('날짜, 기준일, 산 종목을 적는다', () => {
    expect(message).toStartWith(
      '[VAA Strategy]\n날짜: 26년 11월 10일\n기준일: 2026-10-30 (월말 종가)\n',
    );
    expect(message).toContain(
      '4개의 공격 자산 중 모멘텀 스코어 수치가 Minus인 종목의 개수는 1입니다.',
    );
    expect(message).toContain('안전자산 중 구매 종목은 IEF 이며');
  });

  it('모든 종목의 점수를 높은 순으로 한 번씩 적는다', () => {
    const scoreLines = message.split('\n\n').at(-1)?.trim().split('\n');

    expect(scoreLines?.[0]).toBe('IEF(미국 중기(7~10년) 채권): 31.9');
    expect(scoreLines).toHaveLength(7);
  });
});

describe('daaMessage', () => {
  const summary = summaryOf({
    canary: { BND: 27.6, VWO: -106 },
    offense: { SPY: 18.2, VWO: -106, GSG: 185.9, TLT: 61, VNQ: 48.5 },
    defense: { SHY: 16.8, IEF: 31.9 },
  });
  const message = daaMessage(summary, allocateDAA(summary), today);

  it('기준일과 종목별 비중을 적는다', () => {
    expect(message).toContain('기준일: 2026-10-30 (월말 종가)');
    expect(message).toContain(
      '공격 자산 중 모멘텀 스코어 상위 3개 종목: GSG,TLT,VNQ',
    );
    expect(message).toContain(
      '종목별 매수 금액 비율: GSG 16.67%, TLT 16.67%, VNQ 16.67%, IEF 50%',
    );
  });

  it('두 그룹에 있는 종목(VWO)은 점수 목록에 한 번만 적는다', () => {
    expect(message.match(/^VWO\[/gm)).toHaveLength(1);
  });
});

describe('haaMessage', () => {
  const summary = summaryOf({
    canary: { TIP: 1.2 },
    offense: {
      SPY: 10,
      IWM: 6,
      VEA: 0,
      VWO: -1,
      VNQ: -2,
      DBC: -3,
      IEF: -4,
      TLT: -5,
    },
    defense: { BIL: 0.3, IEF: -4 },
  });
  const message = haaMessage(summary, allocateHAA(summary), today);

  it('카나리아, 바꾼 종목 수, 종목별 비중을 적는다', () => {
    expect(message).toStartWith(
      '[HAA Strategy]\n날짜: 26년 11월 10일\n기준일: 2026-10-30 (월말 종가)\n',
    );
    expect(message).toContain(
      '카나리아 자산 TIP의 모멘텀 스코어는 1.2로 Plus입니다. 공격 자산으로 갑니다.',
    );
    expect(message).toContain(
      '공격 자산 중 모멘텀 스코어 상위 4개 종목: SPY,IWM,VEA,VWO',
    );
    expect(message).toContain('안전 자산으로 바꾼 종목 수: 2');
    expect(message).toContain(
      '종목별 매수 금액 비율: SPY 25%, IWM 25%, BIL 50%',
    );
  });

  it('두 그룹에 있는 종목(IEF)은 점수 목록에 한 번만 적는다', () => {
    expect(message.match(/^IEF\[/gm)).toHaveLength(1);
  });

  it('방어 모드면 구매 종목 없음과 전액 비중을 적는다', () => {
    const defensive = summaryOf({
      canary: { TIP: -1 },
      offense: { SPY: 10, IEF: 2 },
      defense: { BIL: 0.3, IEF: 2 },
    });
    const text = haaMessage(defensive, allocateHAA(defensive), today);

    expect(text).toContain('0 이하입니다. 전액 안전 자산으로 갑니다.');
    expect(text).toContain('상위 0개 종목: 구매 종목 없음');
    expect(text).toContain('종목별 매수 금액 비율: IEF 100%');
  });
});

describe('gtaaMessage', () => {
  const textOf = (offense: Record<string, number>) => {
    const summary = summaryOf({ offense, defense: { BIL: 0.4 } });
    return gtaaMessage(summary, allocateGTAA(summary), today);
  };

  it('평균보다 높은 자산, BIL로 바꾼 수, 종목별 비중을 적는다', () => {
    const text = textOf({ SPY: 5, VEA: -1, IEF: 1, VNQ: -3, DBC: 2 });

    expect(text).toStartWith(
      '[GTAA Strategy]\n날짜: 26년 11월 10일\n기준일: 2026-10-30 (월말 종가)\n',
    );
    expect(text).toContain('10개월 평균보다 높은 자산: SPY,IEF,DBC\n');
    expect(text).toContain('10개월 평균 이하라 BIL로 바꾼 종목 수: 2\n');
    expect(text).toContain(
      '종목별 매수 금액 비율: SPY 20%, IEF 20%, DBC 20%, BIL 40%\n',
    );
  });

  it('모두 평균 아래면 구매 종목 없음과 BIL 100%를 적는다', () => {
    const text = textOf({ SPY: -1, VEA: -1, IEF: -1, VNQ: -1, DBC: -1 });

    expect(text).toContain('10개월 평균보다 높은 자산: 구매 종목 없음\n');
    expect(text).toContain('종목별 매수 금액 비율: BIL 100%\n');
  });
});
