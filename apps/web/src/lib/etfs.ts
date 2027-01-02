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

// Listed in Korea, shown in Korean only (apps/server/src/plan/korea.ts). They
// have no page of their own. kind, what it holds, the name to look for
const koreaEtfs: Partial<Record<string, readonly [Kind, string, string]>> = {
  360750: ['stock', '미국 S&P 500', 'TIGER 미국S&P500'],
  280930: ['stock', '미국 소형주', 'KODEX 미국러셀2000(H)'],
  195970: ['stock', '선진국 주식', 'PLUS 선진국MSCI(합성 H)'],
  195980: ['stock', '신흥국 주식', 'PLUS 신흥국MSCI(합성 H)'],
  182480: ['estate', '미국 리츠', 'TIGER 미국MSCI리츠(합성 H)'],
  '0085P0': ['bond', '미국 10년 국채', 'ACE 미국10년국채액티브'],
  484790: ['bond', '미국 30년 국채', 'KODEX 미국30년국채액티브(H)'],
  '0066W0': ['goods', '금', 'SOL 국제금'],
  '0048J0': ['cash', '달러 단기채', 'KODEX 미국머니마켓액티브'],
  // Stood in for those four before they were listed
  305080: ['bond', '미국 10년 국채', 'TIGER 미국채10년선물'],
  304660: ['bond', '미국 30년 국채', 'KODEX 미국30년국채울트라선물(H)'],
  132030: ['goods', '금', 'KODEX 골드선물(H)'],
  329750: ['cash', '달러 단기채', 'TIGER 미국달러단기채권액티브'],
};
export const koreaEtfOf = (name: string) => {
  const own = koreaEtfs[name];
  return own && { label: own[1], product: own[2] };
};

export type Etf = keyof typeof etfs;
export const etfNames = Object.keys(etfs) as Etf[];
export const isEtf = (name: string): name is Etf => Object.hasOwn(etfs, name);
export const kindOf = (name: string): Kind =>
  isEtf(name) ? etfs[name][0] : (koreaEtfs[name]?.[0] ?? 'cash');
