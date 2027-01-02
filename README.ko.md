[English](README.md) | **한국어**

# Motivation

2020년 코로나, 2022년 러-우 전쟁을 통해서 자산분배의 중요성을 몸소 느낀뒤 강환국 작가의 [거인의 포트폴리오](http://www.kyobobook.co.kr/product/detailViewKor.laf?ejkGb=KOR&mallGb=KOR&barcode=9791190977432&orderClick=LEa&Kc=)라는 책을 읽고 영감을 받아 만들게 되었습니다.  
책에서 소개하는 여러 전략중 [VAA](https://allocatesmartly.com/vigilant-asset-allocation-dr-wouter-keller-jw-keuning/)전략과 [DAA](https://indexswingtrader.blogspot.com/2018/07/announcing-defensive-asset-allocation.html) 전략을 사용하고자 합니다.

## [VAA Strategy](https://allocatesmartly.com/vigilant-asset-allocation-dr-wouter-keller-jw-keuning/)

- 공격자산: SPY(S&P500), VEA(선진국), VWO(개도국), AGG(미국 혼합채권)
- 안전자산: SHY(미국단기채), IEF(중기채), LQD(회사채)
- 4개의 공격자산중 모멘텀 스코어가 가장 높은 1개 자산을 산다
- 4개의 공격 자산 중 하나라도 모멘텀스코어가 -면 안전자산으로
- 안전 자산중 모멘텀 스코어가 가장 높은 자산을 산다.

## [DAA Strategy](https://indexswingtrader.blogspot.com/2018/07/announcing-defensive-asset-allocation.html)

- 카나리아: BND(미국 혼합 채권), VWO(개도국)
- 공격 자산: SPY(S&P500), IWM(러셀 2000), QQQ(나스닥), VGK(유럽), EWJ(일본), VWO(개도국), VNQ(리츠), GSG(원자재), GLD(금), TLT(미국 장기채), HYG(하이일드채권), LQD(회사채)
- 안전 자산: SHY(미국단기채), IEF(미국중기채), LQD(회사채)
- 카나리아 자산으로 공격형 자산 비중 결정(2: 100%, 1: 50%, 0: 0%)
- 공격형 비중은 12개 공격 자산 중 모멘텀스코어 상위 자산에 똑같이 나눕니다(100%: 상위 6개, 50%: 상위 3개).
- 나머지 비중은 안전 자산 중 모멘텀 스코어가 가장 높은 자산을 삽니다.

## [HAA Strategy](https://indexswingtrader.blogspot.com/2023/02/introducing-hybrid-asset-allocation-haa.html)

하이브리드 자산배분(Keller & Keuning, 2023, [AllocateSmartly 설명](https://allocatesmartly.com/hybrid-asset-allocation/))은 책보다 나중에 나온 전략이라 책에는 없습니다.

- 카나리아: TIP(물가연동 국채)
- 공격 자산: SPY(S&P500), IWM(러셀 2000), VEA(선진국), VWO(개도국), VNQ(리츠), DBC(원자재), IEF(미국 중기채), TLT(미국 장기채)
- 안전(현금) 자산: BIL(미국 초단기 국채), IEF(미국 중기채)
- 카나리아의 모멘텀 스코어가 0 이하이면 전액을 안전 자산 중 모멘텀 스코어가 더 높은 자산에 넣습니다.
- 0보다 크면 공격 자산 중 모멘텀 스코어 상위 4개를 25%씩 삽니다.
- 상위 4개 중 모멘텀 스코어가 0 이하인 자산의 25%는 안전 자산 중 모멘텀 스코어가 더 높은 자산으로 보냅니다.
- HAA는 위의 가중 점수가 아니라 1, 3, 6, 12개월 수익률의 단순 평균(13612U)으로 모멘텀을 계산합니다.

## [GTAA Strategy](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=962461)

메브 페이버의 전술적 자산배분(Faber, 2007) 가운데 자산 5개를 쓰는 판입니다. 역시 책에는 없습니다.

- 공격 자산: SPY(S&P500), VEA(선진국), IEF(미국 중기채), VNQ(리츠), DBC(원자재), 20%씩
- 현금 자산: BIL(미국 초단기 국채)
- 월말 가격이 10개월 평균(이번 달을 포함한 최근 10개 월말 가격의 단순 평균)보다 높은 자산만 가집니다.
- 평균 이하인 자산의 20%는 BIL에 넣습니다.
- 모멘텀 스코어는 쓰지 않습니다. API와 리포트에는 10개월 평균보다 몇 % 높은지를 대신 적습니다.

## 사이트에 있는 다른 전략

웹에서는 아래 전략도 볼 수 있다. 규칙은 `apps/server/src/plan/signals.ts`와 `catalog.ts`에 있다.

| 전략 | 규칙 |
| --- | --- |
| 듀얼 모멘텀(GEM), Antonacci 2014 | 12개월 수익률로 SPY와 BIL을 견주고, SPY가 높으면 SPY와 VEU 중 높은 쪽, 아니면 AGG |
| 가속 듀얼 모멘텀(ADM), Hanly 2018 | 1·3·6개월 평균 수익률이 높은 SPY나 SCZ. 둘 다 0 이하면 TLT와 TIP 중 1개월 수익률이 높은 쪽 |
| PAA, Keller & Keuning 2016 | 12개 ETF 중 최근 13개 월말 가격 평균 이하인 것마다 6분의 1을 IEF로, 나머지는 상위 6개로 |
| BAA-G4와 BAA-G12, Keller 2022 | SPY, VWO, VEA, BND 점수가 모두 0보다 크면 4개 중 1개 또는 12개 중 6개, 아니면 안전 자산 7개 중 상위 3개 |
| LAA, Keller 2019 | IWD, GLD, IEF, QQQ 25%씩. 실업률이 12개월 평균보다 높고 SPY가 200일 평균보다 낮으면 QQQ 대신 SHY |
| 200일선 | SPY가 200일 평균보다 높으면 SPY, 아니면 BIL |
| 올웨더, 영구 포트폴리오, 골든 버터플라이, 버핏 90/10 | 정해진 비중을 매년 말에 다시 맞춘다 |

사이트에서는 모든 신호형 전략의 리밸런싱을 매달 원하는 날, 매주 원하는 요일, 매일로 바꿔 볼 수 있다. 리포트는 그대로 월말 기준이다.

## 60/40

전략이 아니라 견주어 보는 기준선입니다. SPY 60%, AGG 40%를 들고 해마다 12월 말에 이 비중으로 되돌립니다.

## [Momentum score](https://ycharts.com/glossary/terms/momentum_fractile)

```
(12 * (p0 / p21 – 1)) + (4 * (p0 / p63 – 1)) + (2 * (p0 / p126 – 1)) + (p0 / p252 – 1)
```
> Where p0 = the asset’s price at today’s close, p1 = the asset’s price at the close of the previous trading day and so on. 21, 63, 126 and 252 days correspond to 1, 3, 6 and 12 months.

배당을 반영한 월말 종가로 계산하고, 매월 말에 리밸런싱합니다. VAA와 DAA는 위의 가중 점수를, HAA는 위 HAA 항목의 13612U 평균을, GTAA는 10개월 평균을 씁니다.

# Stack

## Frontend
 - Next.js 16 (App Router, React Compiler)
 - Tailwind CSS 4, Base UI

## Backend
 - NestJS 12 on Fastify 5
 - Prisma 8 (PostgreSQL)

## Data
 - [Equibles](https://equibles.com): stock market data API

## Tooling
 - Bun (실행, 패키지 관리, 테스트)
 - Turborepo: `apps/server`, `apps/web`
 - TypeScript 7, Biome

# Development

```sh
bun install
bun run dev        # 서버와 웹 (Turborepo)
bun run test       # 서버 테스트
bun run build      # dist/main.js와 Next.js 빌드
bun run check      # Biome
```

서버는 `apps/server/config/development.ts`를 읽는다(gitignore됨. `config/default.ts`를 복사해 값을 채운다).

# Server structure

`apps/server/src`는 도메인별로 나눈다.

- `strategy/`: 모멘텀 점수, VAA·DAA·HAA·GTAA 배분, 모의 수익과 60/40 기준선, 리포트 글, HTTP 경로, 예약 작업
- `plan/`: 사이트에 나오는 전략 15개를 원하는 리밸런싱 날로 계산한 결과와 모의 수익, 시장 신호, 작은 시세 (`/plans`, `/gauges`, `/quotes`)
- `take/`: 오늘의 AI 한마디. Gemini와 Claude가 하루 한 줄씩 쓴다(`/takes`). `geminiApiKey`와 `claudeApiKey`가 없으면 사이트에 나오지 않는다
- `price/`: Equibles 가격과 하루 단위 캐시
- `config/`, `database/`, `logger/`, `common/`: 모든 도메인이 같이 쓰는 코드

규칙:

- 도메인 안의 하위 폴더(`allocation/`, `momentum/`, `report/`)에는 함수만 둔다. DI, DB, API 호출, 현재 시각 읽기는 넣지 않는다. Nest 파일(`*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.client.ts`)은 도메인 폴더 바로 아래에 둔다.
- 다른 도메인의 코드는 그 도메인의 service와 타입으로만 쓴다.
- 단위 테스트는 코드 옆에 둔다(`vaa.ts` → `vaa.spec.ts`). HTTP 테스트와 공용 가짜 데이터는 `apps/server/test/`에 둔다. 테스트 설명은 한글로 쓴다.
- `bun test`는 모든 테스트를, `bun run test:unit`과 `bun run test:e2e`는 한쪽만 돌린다.

# Milestone
- [X] Ticker별 데이터 불러오기
- [X] Ticker별 데이터 정리(outline)
- [X] Outline 기반 모멘텀 스코어 계산하기
- [X] 모멘텀 스코어 기반 Report 만들기
- [ ] Docker
- [ ] AWS 배포
- [X] 프론트엔드 구상하고 만들기

