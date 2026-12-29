import type { Mode, Strategy } from '@/lib/api';

export const modeLabel: Record<Mode, string> = {
  offense: '공격',
  defense: '방어',
  mixed: '혼합',
};

export const groupLabel: Record<string, string> = {
  canary: '카나리아',
  offense: '공격',
  defense: '방어',
};

// The switch each strategy watches (see apps/server/src/strategy/allocation)
export const ruleText: Record<Strategy, string> = {
  VAA: '공격 4종목 중 하나라도 0 미만이면 방어 1종목에 전액',
  DAA: '0을 넘는 카나리아 수만큼 공격: 2개 100%, 1개 50%, 0개 0%',
  HAA: 'TIP이 0 이하면 전액 현금성 자산, 아니면 상위 4종목 25%씩',
};

// Where the canary chart puts its threshold, in words
export const canaryTitle: Record<Strategy, string> = {
  VAA: '공격 자산 점수 (하나라도 0 미만이면 방어)',
  DAA: '카나리아 점수 (0 초과인 수만큼 공격)',
  HAA: '카나리아 점수 (0 이하면 방어)',
};

// VAA and DAA use 13612W (weights 12, 4, 2, 1); HAA averages (13612U)
export const scoreDigits: Record<Strategy, number> = {
  VAA: 0,
  DAA: 0,
  HAA: 1,
};

export const scoreFormula: Record<Strategy, string> = {
  VAA: '점수 = 1개월×12 + 3개월×4 + 6개월×2 + 12개월×1',
  DAA: '점수 = 1개월×12 + 3개월×4 + 6개월×2 + 12개월×1',
  HAA: '점수 = 네 수익률의 평균',
};
