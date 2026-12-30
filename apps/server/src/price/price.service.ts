import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { addDays, format } from 'date-fns';
import { retry } from '#common/utils/async';
import { today } from '#common/utils/date';
import {
  EquiblesClient,
  isTransientEquiblesError,
  priceWindowStart,
} from '#price/equibles.client';
import { PriceRepository } from '#price/price.repository';
import type { RawHistoricalPrice } from '#price/price.types';
import { validPrices } from '#price/valid-prices';

// A row cached before the window grew to 88 months starts too late for the
// strategy's yearly returns. The window may start on a weekend or holiday, hence 10 days.
export const coversWindow = (prices: RawHistoricalPrice[], now: Date) => {
  const oldest = prices[prices.length - 1]?.date;

  return (
    oldest !== undefined &&
    oldest <= format(addDays(priceWindowStart(now), 10), 'yyyy-MM-dd')
  );
};

@Injectable()
export class PriceService {
  // Lookups in progress, by ticker and day. DAA lists VWO and LQD in two groups,
  // HAA lists IEF in two, and a strategy's tickers load in parallel, so without this both lookups miss the
  // cache, fetch, and write a row each.
  private readonly pending = new Map<string, Promise<RawHistoricalPrice[]>>();
  // Ticker-days fetched by this process. A ticker whose listing is younger
  // than the window never covers it, and must not be fetched on every request.
  private readonly fetched = new Set<string>();

  constructor(
    private readonly equiblesClient: EquiblesClient,
    private readonly priceRepository: PriceRepository,
  ) {}
  // Equibles is called once a day per ticker; later calls read the cache
  async getPrices(ticker: string): Promise<RawHistoricalPrice[]> {
    const date = today();
    const key = `${ticker}:${date}`;

    const pending = this.pending.get(key);
    if (pending) return pending;

    return this.share(key, this.lookup(ticker, date));
  }
  private share(key: string, work: Promise<RawHistoricalPrice[]>) {
    const shared = work.finally(() => {
      if (this.pending.get(key) === shared) this.pending.delete(key);
    });
    this.pending.set(key, shared);

    return shared;
  }
  private async lookup(
    ticker: string,
    date: string,
  ): Promise<RawHistoricalPrice[]> {
    const key = `${ticker}:${date}`;

    try {
      const cached = await this.priceRepository.find(ticker, date);
      const cachedPrices = cached?.raw as RawHistoricalPrice[] | undefined;

      if (
        cachedPrices &&
        (this.fetched.has(key) || coversWindow(cachedPrices, new Date()))
      ) {
        return cachedPrices;
      }

      return await this.fetch(ticker, date, Boolean(cached));
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  // Fetch again though today's row is there: a newer close may be out
  refresh(ticker: string): Promise<RawHistoricalPrice[]> {
    const date = today();
    const key = `${ticker}:${date}`;

    return this.share(
      key,
      this.fetchAgain(ticker, date, this.pending.get(key)),
    );
  }
  private async fetchAgain(
    ticker: string,
    date: string,
    before?: Promise<unknown>,
  ) {
    // Two writers at once would each add a row
    await before?.catch(() => undefined);

    try {
      const cached = await this.priceRepository.find(ticker, date);

      return await this.fetch(ticker, date, Boolean(cached));
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
  private async fetch(ticker: string, date: string, isCached: boolean) {
    const prices = await retry(
      5,
      () => this.equiblesClient.getHistoricalPrices(ticker).then(validPrices),
      1000,
      isTransientEquiblesError,
    );

    const row = { date, ticker, raw: prices };
    if (isCached) {
      await this.priceRepository.replace(row);
    } else {
      await this.priceRepository.create(row);
    }
    this.fetched.add(`${ticker}:${date}`);

    return prices;
  }
}
