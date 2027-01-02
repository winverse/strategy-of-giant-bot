import { Injectable } from '@nestjs/common';
import axios, { isAxiosError } from 'axios';
import { format, subMonths } from 'date-fns';
import { ConfigService } from '#config/config.service';
import type {
  GetHistoricalPriceData,
  Observation,
  RawHistoricalPrice,
} from '#price/price.types';

// History the dashboard reads: five whole calendar years and the current one need
// the allocation at the December before them (up to 72 month-ends back), and
// each of those scores looks back 13 months; plus margin
export const priceWindowMonths = 88;

export const priceWindowStart = (now: Date) =>
  subMonths(now, priceWindowMonths);

// Equibles caps limit at 500 and pages with offset and meta.hasMore
const pageSize = 500;
// 88 months of trading days (about 1,850 rows) fit in four pages; a fifth is
// a safety margin
const maxPages = 5;

// An Equibles failure without the axios request attached: an AxiosError carries
// the request config and headers, so logging it would print the API key.
export class EquiblesError extends Error {
  constructor(
    readonly ticker: string,
    // HTTP status from Equibles; undefined when no response came back
    readonly status: number | undefined,
    message: string,
  ) {
    super(`Equibles ${ticker}: ${message}`);
    this.name = 'EquiblesError';
  }
}

export const toEquiblesError = (ticker: string, error: unknown) =>
  isAxiosError(error)
    ? new EquiblesError(ticker, error.response?.status, error.message)
    : error;

// Worth another try: no response (network, timeout) or a server error.
// A 4xx such as 429 (daily quota spent) fails the same way again.
export const isTransientEquiblesError = (error: unknown) =>
  error instanceof EquiblesError &&
  (error.status === undefined || error.status >= 500);

@Injectable()
export class EquiblesClient {
  constructor(private readonly config: ConfigService) {}
  private client() {
    const client = axios.create({
      baseURL: 'https://api.equibles.com',
    });

    client.interceptors.request.use((config) => {
      config.headers.set(
        'Authorization',
        `Bearer ${this.config.get('financeApiKey')}`,
      );
      return config;
    });
    return client;
  }

  // US unemployment, percent, oldest first. A month without a survey (October
  // 2025) comes as null or not at all
  public async getUnemployment(): Promise<Observation[]> {
    const startDate = format(
      subMonths(new Date(), priceWindowMonths + 14),
      'yyyy-MM-dd',
    );

    try {
      const { data } = await this.client().get<{ data: Observation[] }>(
        '/v1/economic/series/UNRATE/observations',
        { params: { startDate, limit: pageSize } },
      );

      return data.data
        .filter(({ value }) => typeof value === 'number')
        .sort((a, b) => a.date.localeCompare(b.date));
    } catch (error) {
      throw toEquiblesError('UNRATE', error);
    }
  }

  public async getHistoricalPrices(
    ticker: string,
  ): Promise<RawHistoricalPrice[]> {
    const startDate = format(priceWindowStart(new Date()), 'yyyy-MM-dd');
    const prices: RawHistoricalPrice[] = [];

    try {
      // Newest first, at most 500 rows a page: about 88 months is four pages
      for (let page = 0; page < maxPages; page++) {
        const { data } = await this.client().get<GetHistoricalPriceData>(
          `/v1/stocks/${ticker}/prices`,
          {
            params: {
              startDate,
              limit: pageSize,
              offset: page * pageSize,
            },
          },
        );

        prices.push(...(data?.data ?? []));

        if (!data?.meta?.hasMore) break;
      }

      return prices;
    } catch (error) {
      throw toEquiblesError(ticker, error);
    }
  }
}
