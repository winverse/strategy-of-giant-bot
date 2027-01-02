import { Injectable } from '@nestjs/common';
import { ConfigService } from '#config/config.service';

// Close with distributions put back in, in won; only its moves mean anything
export type KoreaClose = { date: string; value: number };

type Row = { basDt: string; clpr: string; vs: string };
type Answer = { response?: { body?: { items?: { item?: Row[] } } } };

const endpoint =
  'https://apis.data.go.kr/1160100/GetSecuritiesProductInfoService_V3/getETFPriceInfo_V3';
// Every day since 2020 in one answer
const pageSize = 5000;

// The change is counted from the day's base price: the close before it, less
// any distribution and after any split. Chained, the changes make a total return
export const toCloses = (rows: Row[]): KoreaClose[] => {
  let value = 0;
  return rows
    .map(({ basDt, clpr, vs }) => ({
      date: `${basDt.slice(0, 4)}-${basDt.slice(4, 6)}-${basDt.slice(6)}`,
      close: Number(clpr),
      // An empty change would read as none
      base: vs.trim() ? Number(clpr) - Number(vs) : Number.NaN,
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, close, base }) => {
      // Left out, its change would be lost from every later day
      if (!(close > 0 && base > 0)) throw new Error(`no price for ${date}`);
      value = value ? (value * close) / base : close;
      return { date, value };
    });
};

// Prices of ETFs listed in Korea, from the Financial Services Commission's open
// data (data.go.kr, 15094806; credit required). A day is out the next business
// day after 13:00
@Injectable()
export class KoreaClient {
  constructor(private readonly config: ConfigService) {}

  get isOn() {
    return Boolean(this.config.find('publicDataKey'));
  }

  // The key goes in the address, so no error here carries the request
  async getCloses(code: string): Promise<KoreaClose[]> {
    const query = new URLSearchParams({
      serviceKey: this.config.find('publicDataKey') ?? '',
      resultType: 'json',
      srtnCd: code,
      numOfRows: String(pageSize),
      pageNo: '1',
    });
    const answer = await fetch(`${endpoint}?${query}`, {
      signal: AbortSignal.timeout(30_000),
    })
      .then(async (response) => ({
        status: response.status,
        // A refused key is answered in XML
        body: (await response.json().catch(() => null)) as Answer | null,
      }))
      .catch(() => ({ status: 0, body: null }));
    const rows = answer.body?.response?.body?.items?.item;
    if (!rows?.length)
      throw new Error(`data.go.kr ${code}: no prices, status ${answer.status}`);

    return toCloses(rows);
  }
}
