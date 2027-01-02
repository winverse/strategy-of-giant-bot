import { Injectable } from '@nestjs/common';
import { PrismaService } from '#database/prisma.service';
import type { RawHistoricalPrice } from '#price/price.types';

type CachedPrices = {
  ticker: string;
  date: string;
  raw: RawHistoricalPrice[];
};

// Prices fetched from Equibles, cached per ticker per day
@Injectable()
export class PriceRepository {
  constructor(private readonly prisma: PrismaService) {}
  find(ticker: string, date: string) {
    return this.prisma.client.orm.public.Tickers.where({
      ticker,
      date,
    }).first();
  }
  create(input: CachedPrices) {
    return this.prisma.client.orm.public.Tickers.create(input);
  }
  // Swap the day's row for a longer fetch, leaving one row per ticker per day
  replace(input: CachedPrices) {
    const { ticker, date } = input;

    return this.prisma.client.transaction(async (tx) => {
      await tx.orm.public.Tickers.where({ ticker, date }).deleteAndCount();
      return tx.orm.public.Tickers.create(input);
    });
  }
}
