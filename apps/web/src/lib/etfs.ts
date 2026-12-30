export const kinds = ['stock', 'bond', 'goods', 'estate', 'cash'] as const;
export type Kind = (typeof kinds)[number];

// kind, Korean name, English name
export const etfs = {
  SPY: ['stock', '미국 S&P 500', 'S&P 500'],
  VTI: ['stock', '미국 전체 주식', 'US total stock market'],
  QQQ: ['stock', '미국 나스닥 100', 'Nasdaq-100'],
  IWM: ['stock', '러셀 2000 미국 소형주', 'Russell 2000 small caps'],
  IWD: ['stock', '미국 대형 가치주', 'US large-cap value'],
  IWN: ['stock', '미국 소형 가치주', 'US small-cap value'],
  VEU: ['stock', '미국 제외 전 세계 주식', 'World stocks ex-US'],
  VEA: ['stock', '미국 제외 선진국 주식', 'Developed-market stocks ex-US'],
  SCZ: ['stock', '선진국 소형주', 'Developed-market small caps'],
  VGK: ['stock', '유럽 주식', 'European stocks'],
  EWJ: ['stock', '일본 주식', 'Japanese stocks'],
  VWO: ['stock', '신흥국 주식', 'Emerging-market stocks'],
  TLT: ['bond', '미국 장기 국채', 'Long-term Treasuries'],
  IEF: ['bond', '미국 7~10년 국채', '7–10-year Treasuries'],
  SHY: ['bond', '미국 1~3년 국채', '1–3-year Treasuries'],
  TIP: ['bond', '미국 물가연동국채', 'Inflation-protected Treasuries'],
  AGG: ['bond', '미국 종합 채권', 'US aggregate bonds'],
  BND: ['bond', '미국 전체 채권', 'US total bond market'],
  LQD: ['bond', '미국 투자등급 회사채', 'Investment-grade corporate bonds'],
  HYG: ['bond', '미국 하이일드 회사채', 'High-yield corporate bonds'],
  GLD: ['goods', '금', 'Gold'],
  GSG: ['goods', '원자재', 'Commodities'],
  DBC: ['goods', '원자재 선물', 'Commodity futures'],
  VNQ: ['estate', '미국 리츠', 'US REITs'],
  BIL: ['cash', '미국 1~3개월 국채', '1–3-month T-bills'],
} as const satisfies Record<string, readonly [Kind, string, string]>;

export type Etf = keyof typeof etfs;
export const etfNames = Object.keys(etfs) as Etf[];
export const isEtf = (name: string): name is Etf => Object.hasOwn(etfs, name);
export const kindOf = (name: string): Kind =>
  isEtf(name) ? etfs[name][0] : 'cash';
