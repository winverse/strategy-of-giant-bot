import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BAD_REQUEST } from '#common/errors';
import { sleep } from '#common/utils/async';
import { today } from '#common/utils/date';
import { PriceService } from '#price/price.service';
import type { RawHistoricalPrice } from '#price/price.types';
import { allocateDAA } from '#strategy/allocation/daa';
import { allocateGTAA } from '#strategy/allocation/gtaa';
import { allocateHAA } from '#strategy/allocation/haa';
import { allocateVAA } from '#strategy/allocation/vaa';
import { toAllocationView } from '#strategy/allocation/view';
import { benchmarkTickers, toBenchmark } from '#strategy/history/benchmark';
import { candleIntervals, toCandles } from '#strategy/history/candles';
import {
  portfolioMonths,
  toHistory,
  toSummary,
} from '#strategy/history/history';
import { toPerformance } from '#strategy/history/performance';
import {
  portfolioReturns,
  rebalancesSince,
  simulatePortfolio,
  seriesFrom,
  toTargets,
  yearsStart,
} from '#strategy/history/portfolio';
import { scoreMonths } from '#strategy/momentum/score';
import {
  daaMessage,
  gtaaMessage,
  haaMessage,
  vaaMessage,
} from '#strategy/report/message';
import type {
  AllocationHistory,
  AllocationView,
  Benchmark,
  CandleInterval,
  MomentumScoreSummary,
  Strategy,
  StrategyPerformance,
  StrategyPortfolio,
  TickerCandles,
} from '#strategy/strategy.types';
import {
  describeTicker,
  type Ticker,
  tickersByStrategy,
} from '#strategy/tickers';

const strategies: Strategy[] = ['VAA', 'DAA', 'HAA', 'GTAA'];

const tickersOf = (strategy: Strategy) =>
  Object.values(tickersByStrategy[strategy]).flat();

const reportTable: Record<
  Strategy,
  (summary: MomentumScoreSummary[], today: Date) => string
> = {
  VAA: (summary, today) => vaaMessage(summary, allocateVAA(summary), today),
  DAA: (summary, today) => daaMessage(summary, allocateDAA(summary), today),
  HAA: (summary, today) => haaMessage(summary, allocateHAA(summary), today),
  GTAA: (summary, today) => gtaaMessage(summary, allocateGTAA(summary), today),
};

@Injectable()
export class StrategyService {
  constructor(private readonly priceService: PriceService) {}
  // Accept 'vaa' or 'VAA'; a missing, repeated (?strategy=A&strategy=B arrives
  // as an array) or unknown strategy is a bad request (400)
  private toStrategy(strategy?: unknown): Strategy {
    const upperStrategy = (
      typeof strategy === 'string' ? strategy.toUpperCase() : undefined
    ) as Strategy;
    if (!strategies.includes(upperStrategy)) {
      throw new BadRequestException(BAD_REQUEST);
    }

    return upperStrategy;
  }
  // Each ticker's prices once, in parallel (the price cache also dedupes)
  private async loadPrices(names: Ticker[]) {
    const tickers = [...new Set(names)];
    const prices = await Promise.all(
      tickers.map((ticker) => this.priceService.getPrices(ticker)),
    );
    const byTicker = new Map<string, RawHistoricalPrice[]>(
      tickers.map((ticker, index) => [ticker, prices[index]]),
    );

    return {
      tickers,
      pricesOf: (ticker: string) => byTicker.get(ticker) ?? [],
    };
  }
  async getMomentumScores(strategy?: unknown): Promise<MomentumScoreSummary[]> {
    const upperStrategy = this.toStrategy(strategy);

    try {
      const { pricesOf } = await this.loadPrices(tickersOf(upperStrategy));

      return toSummary(upperStrategy, pricesOf, new Date());
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  async getReport(strategy?: unknown): Promise<string> {
    const upperStrategy = this.toStrategy(strategy);
    const summary = await this.getMomentumScores(upperStrategy);

    try {
      return reportTable[upperStrategy](summary, new Date());
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  async getAllocation(strategy?: unknown): Promise<AllocationView> {
    const upperStrategy = this.toStrategy(strategy);
    const summary = await this.getMomentumScores(upperStrategy);

    try {
      return toAllocationView(upperStrategy, summary);
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  async getHistory(strategy?: unknown): Promise<AllocationHistory> {
    const upperStrategy = this.toStrategy(strategy);

    try {
      const { pricesOf } = await this.loadPrices(tickersOf(upperStrategy));

      return toHistory(upperStrategy, pricesOf, new Date());
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  async getPerformance(strategy?: unknown): Promise<StrategyPerformance> {
    const upperStrategy = this.toStrategy(strategy);

    try {
      const { tickers, pricesOf } = await this.loadPrices(
        tickersOf(upperStrategy),
      );
      const today = new Date();

      return {
        strategy: upperStrategy,
        tickers: tickers.map((ticker) =>
          toPerformance(
            ticker,
            pricesOf(ticker),
            today,
            scoreMonths(upperStrategy),
          ),
        ),
      };
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  // The strategy's own simulated return: buy each month-end's allocation at
  // that close and hold it to the next month-end (see history/portfolio.ts)
  async getPortfolio(strategy?: unknown): Promise<StrategyPortfolio> {
    const upperStrategy = this.toStrategy(strategy);

    try {
      const { tickers, pricesOf } = await this.loadPrices(
        tickersOf(upperStrategy),
      );
      const { months } = toHistory(
        upperStrategy,
        pricesOf,
        new Date(),
        portfolioMonths,
      );
      const calendar = tickers.flatMap((ticker) =>
        pricesOf(ticker).map(({ date }) => date),
      );
      const points = simulatePortfolio(toTargets(months), pricesOf, calendar);
      const trailing = portfolioReturns(points);
      // Whole calendar years when the prices allow, else all there is; the page
      // re-indexes it to 100 at the start of what it shows
      const from = yearsStart(points) ?? points[0]?.date;

      return {
        strategy: upperStrategy,
        asOf: points.at(-1)?.date ?? null,
        start: points[0]?.date ?? null,
        trailing,
        series: seriesFrom(points, from),
        rebalances: from ? rebalancesSince(months, from) : [],
      };
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  async getBenchmark(): Promise<Benchmark> {
    try {
      const { pricesOf } = await this.loadPrices(benchmarkTickers);

      return toBenchmark(pricesOf, new Date());
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  // Only the 20 tickers the strategies use, so a typo never reaches Equibles
  async getCandles(
    ticker?: unknown,
    interval?: unknown,
  ): Promise<TickerCandles> {
    const upperTicker =
      typeof ticker === 'string' ? ticker.toUpperCase() : undefined;
    const description = upperTicker ? describeTicker(upperTicker) : undefined;
    const candleInterval = (interval ?? 'day') as CandleInterval;
    if (
      !upperTicker ||
      !description ||
      !candleIntervals.includes(candleInterval)
    ) {
      throw new BadRequestException(BAD_REQUEST);
    }

    try {
      const prices = await this.priceService.getPrices(upperTicker);

      return {
        ticker: upperTicker,
        description,
        interval: candleInterval,
        price: 'raw',
        candles: toCandles(prices, candleInterval, today('yyyy-MM-dd')),
      };
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  @Cron('0 0 6 * * 1-5') // Monday to Friday at 06:00am
  async updatePrices() {
    for (const strategy of strategies) {
      await sleep(1000);
      await this.getMomentumScores(strategy);
    }
  }
}
