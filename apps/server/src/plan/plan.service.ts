import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BAD_REQUEST } from '#common/errors';
import { retry } from '#common/utils/async';
import { type Book, createBook } from '#plan/book';
import { latestClose } from '#plan/calendar';
import { planTickers } from '#plan/catalog';
import { koreaCodes } from '#plan/korea';
import type {
  Every,
  Gauge,
  KoreaPlans,
  Plans,
  TickerQuote,
} from '#plan/plan.types';
import { Readings } from '#plan/readings';
import {
  EquiblesClient,
  isTransientEquiblesError,
} from '#price/equibles.client';
import { type KoreaClose, KoreaClient } from '#price/korea.client';
import { PriceService } from '#price/price.service';
import type { RawHistoricalPrice } from '#price/price.types';

const lastDay: Record<Every, number> = { month: 31, week: 5, day: 0 };
// About half a year, for the small charts
const recentDays = 125;

const checkEvery = 30 * 60_000;
// After a failed load, readers get its error at once for this long instead of
// spending more requests each
const waitAfterFailure = 60_000;
// Equibles answers in pages, so a load of every ticker goes a few at a time
const atOnce = 5;

type Prices = Map<string, RawHistoricalPrice[]>;
// Prices in Korea come out once a day, and a request is cheap
const koreaEvery = 3 * 60 * 60_000;

type State = { prices: Prices; read: Readings; book: Book };

const newest = (prices: RawHistoricalPrice[] = []) =>
  prices
    .map(({ date }) => date)
    .sort()
    .at(-1) ?? '';

@Injectable()
export class PlanService {
  private readonly logger = new Logger(PlanService.name);
  private state?: State;
  private loading?: Promise<State>;
  private checkedAt = 0;
  private korea?: {
    at: number;
    prices: Promise<Map<string, KoreaClose[]>>;
  };
  private koreaPlans?: {
    book: Book;
    prices: Map<string, KoreaClose[]>;
    plans: ReturnType<Book['korea']>;
  };
  private failed?: { at: number; error: unknown };

  constructor(
    private readonly priceService: PriceService,
    private readonly equiblesClient: EquiblesClient,
    private readonly koreaClient: KoreaClient,
  ) {}

  async getPlans(every?: unknown, on?: unknown): Promise<Plans> {
    const plan = this.toPlan(every, on);

    return this.answer(({ book }) => book.plans(...plan));
  }

  // null without a key for the prices in Korea
  async getKoreaPlans(
    every?: unknown,
    on?: unknown,
  ): Promise<KoreaPlans | null> {
    const plan = this.toPlan(every, on);
    if (!this.koreaClient.isOn) return null;

    const prices = await this.koreaPrices().catch((error) => {
      throw new InternalServerErrorException(error);
    });
    return this.answer(({ book }) => {
      if (this.koreaPlans?.book !== book || this.koreaPlans.prices !== prices)
        this.koreaPlans = { book, prices, plans: book.korea(prices) };
      return this.koreaPlans.plans(...plan);
    });
  }

  // Everyone shares one load. When a new one fails the old prices stay, and
  // without any the next try waits a minute
  private koreaPrices() {
    const { korea } = this;
    if (korea && Date.now() - korea.at < koreaEvery) return korea.prices;

    const at = Date.now();
    const prices = Promise.all(
      koreaCodes.map(
        async (code) => [code, await this.koreaClient.getCloses(code)] as const,
      ),
    )
      .then((all) => new Map(all))
      .catch((error) => {
        this.logger.error(`no new prices in Korea: ${error}`);
        this.korea = {
          at: Date.now() - koreaEvery + waitAfterFailure,
          prices: korea?.prices ?? prices,
        };
        if (korea) return korea.prices;
        throw error;
      });
    this.korea = { at, prices };
    return prices;
  }

  async getGauges(): Promise<Gauge[]> {
    return this.answer(({ book }) => book.gauges());
  }

  async getQuotes(): Promise<TickerQuote[]> {
    return this.answer(({ read }) =>
      planTickers.map((name) => {
        const recent = read.rowsOf(name).slice(-recentDays);
        const [before, last] = recent.slice(-2);
        return {
          name,
          date: last.date,
          price: last.close,
          change: (last.close / before.close - 1) * 100,
          recent: recent.map(({ close }) => close),
        };
      }),
    );
  }

  // Looks for a new close every half hour, so readers do not wait for it
  @Cron('0 */30 * * * *')
  async renew() {
    const { state } = this;
    if (
      !state ||
      this.loading ||
      state.book.asOf >= latestClose(new Date()) ||
      Date.now() - this.checkedAt < checkEvery
    )
      return;

    this.checkedAt = Date.now();
    try {
      const expected = latestClose(new Date());
      // One ticker tells whether the close is out, without spending the
      // requests of all of them
      if (newest(state.prices.get('SPY')) < expected) {
        const spy = await this.priceService.refresh('SPY');
        if (newest(spy) <= newest(state.prices.get('SPY'))) return;
        state.prices.set('SPY', spy);
      }
      // Tickers that have it already are not asked again
      await this.load(async (ticker) => {
        const held = state.prices.get(ticker);
        if (held && newest(held) >= expected) return held;
        return this.priceService.refresh(ticker);
      });
    } catch (error) {
      this.logger.error(`renew failed, keeping ${state.book.asOf}: ${error}`);
    }
  }

  // Everyone shares one load. A failed one is dropped, so a later
  // request tries again; until a new one is ready the old state answers
  private load(pricesOf: (ticker: string) => Promise<RawHistoricalPrice[]>) {
    this.loading ??= this.build(pricesOf)
      .then((state) => {
        this.state = state;
        this.failed = undefined;
        return state;
      })
      .catch((error) => {
        this.failed = { at: Date.now(), error };
        throw error;
      })
      .finally(() => {
        this.loading = undefined;
      });
    return this.loading;
  }

  private async build(
    pricesOf: (ticker: string) => Promise<RawHistoricalPrice[]>,
  ): Promise<State> {
    const unemployment = await retry(
      5,
      () => this.equiblesClient.getUnemployment(),
      1000,
      isTransientEquiblesError,
    );
    const prices: Prices = new Map();
    for (let i = 0; i < planTickers.length; i += atOnce) {
      await Promise.all(
        planTickers
          .slice(i, i + atOnce)
          .map(async (ticker) => prices.set(ticker, await pricesOf(ticker))),
      );
    }
    // A close counts once every ticker has it; until then renew() asks again
    // for those behind
    const complete = [...prices.values()].map(newest).sort()[0];
    const read = new Readings(
      new Map(
        [...prices].map(([ticker, rows]) => [
          ticker,
          rows.filter(({ date }) => date <= complete),
        ]),
      ),
      unemployment,
    );

    return { prices, read, book: createBook(read) };
  }

  // Monthly on each strategy's best day unless asked otherwise
  private toPlan(
    every: unknown = 'month',
    on: unknown = 'best',
  ): [Every, Plans['on']] {
    if (typeof every !== 'string' || !Object.hasOwn(lastDay, every))
      throw new BadRequestException(BAD_REQUEST);
    if (on === 'best') return [every as Every, on];
    if (
      typeof on !== 'string' ||
      !/^[1-9]\d?$/.test(on) ||
      Number(on) > lastDay[every as Every]
    )
      throw new BadRequestException(BAD_REQUEST);

    return [every as Every, Number(on)];
  }

  private async answer<T>(work: (state: State) => T) {
    try {
      const { failed } = this;
      if (!this.state && failed && Date.now() - failed.at < waitAfterFailure)
        throw failed.error;
      const state =
        this.state ??
        (await this.load((ticker) => this.priceService.getPrices(ticker)));
      void this.renew();

      return work(state);
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
}
