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
import { allocateHAA } from '#strategy/allocation/haa';
import { allocateVAA } from '#strategy/allocation/vaa';
import { toAllocationView } from '#strategy/allocation/view';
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
} from '#strategy/history/portfolio';
import { daaMessage, haaMessage, vaaMessage } from '#strategy/report/message';
import type {
  AllocationHistory,
  AllocationView,
  CandleInterval,
  MomentumScoreSummary,
  Strategy,
  StrategyPerformance,
  StrategyPortfolio,
  TickerCandles,
} from '#strategy/strategy.types';
import { describeTicker, tickersByStrategy } from '#strategy/tickers';
import { TelegramService } from '#telegram/telegram.service';

const strategies: Strategy[] = ['VAA', 'DAA', 'HAA'];

const reportTable: Record<
  Strategy,
  (summary: MomentumScoreSummary[], today: Date) => string
> = {
  VAA: (summary, today) => vaaMessage(summary, allocateVAA(summary), today),
  DAA: (summary, today) => daaMessage(summary, allocateDAA(summary), today),
  HAA: (summary, today) => haaMessage(summary, allocateHAA(summary), today),
};

@Injectable()
export class StrategyService {
  constructor(
    private readonly priceService: PriceService,
    private readonly telegramService: TelegramService,
  ) {}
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
  private async loadPrices(strategy: Strategy) {
    const tickers = [
      ...new Set(Object.values(tickersByStrategy[strategy]).flat()),
    ];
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
      const { pricesOf } = await this.loadPrices(upperStrategy);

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
      const { pricesOf } = await this.loadPrices(upperStrategy);

      return toHistory(upperStrategy, pricesOf, new Date());
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  async getPerformance(strategy?: unknown): Promise<StrategyPerformance> {
    const upperStrategy = this.toStrategy(strategy);

    try {
      const { tickers, pricesOf } = await this.loadPrices(upperStrategy);
      const today = new Date();

      return {
        strategy: upperStrategy,
        tickers: tickers.map((ticker) =>
          toPerformance(ticker, pricesOf(ticker), today),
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
      const { tickers, pricesOf } = await this.loadPrices(upperStrategy);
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
      // The chart covers the longest window there is data for; the page
      // re-indexes it to 100 at the start of the 1, 3 or 5 years it shows
      const from = trailing.fiveYears?.from ?? points[0]?.date;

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
  @Cron('0 1 6 * * 1-5') // Monday to Friday at 06:01am
  async sendReports() {
    for (const strategy of strategies) {
      const report = await this.getReport(strategy);
      await this.telegramService.sendMessage('reading', report);
    }
  }
}
