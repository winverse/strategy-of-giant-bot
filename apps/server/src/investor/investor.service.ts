import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { positionsOf, tradesOf } from '#investor/filings';
import type { Investor, InvestorId } from '#investor/investor.types';
import { SecClient } from '#investor/sec.client';

// The number each files under
const ciks: Record<InvestorId, number> = {
  berkshire: 1067983,
  duquesne: 1536411,
  bridgewater: 1350694,
  appaloosa: 1656456,
  baupost: 1061768,
  himalaya: 1709323,
};

const day = 24 * 60 * 60_000;
// A quarter and its 45 days to report, with room: past it one has stopped
const staleAfter = 170 * day;

// What well-known investors bought and sold, by their last quarterly reports
@Injectable()
export class InvestorService {
  private readonly logger = new Logger(InvestorService.name);
  private readonly found = new Map<InvestorId, Investor>();
  private isLoading = false;
  private loadedAt = 0;

  constructor(private readonly sec: SecClient) {}

  // Readers never wait for the SEC; the first ones after a start see none
  getInvestors(): Investor[] {
    if (Date.now() - this.loadedAt > day) void this.load();
    return (Object.keys(ciks) as InvestorId[]).flatMap((id) => {
      const investor = this.found.get(id);
      return investor &&
        Date.now() - Date.parse(investor.quarterEnd) < staleAfter
        ? [investor]
        : [];
    });
  }

  @Cron('0 20 */6 * * *')
  async load() {
    if (!this.sec.isOn || this.isLoading) return;

    this.isLoading = true;
    this.loadedAt = Date.now();
    for (const [id, cik] of Object.entries(ciks) as [InvestorId, number][]) {
      // One that fails keeps what it had
      await this.read(id, cik).catch((error) =>
        this.logger.error(`no report of ${id}: ${error}`),
      );
    }
    this.isLoading = false;
  }

  private async read(id: InvestorId, cik: number) {
    const [now, before] = await this.sec.getFilings(cik);
    if (!now || !before) return;
    if (this.found.get(id)?.filedOn === now.filedOn) return;

    const held = positionsOf(await this.sec.getTable(cik, now));
    const was = positionsOf(await this.sec.getTable(cik, before));
    this.found.set(id, {
      id,
      quarterEnd: now.quarterEnd,
      filedOn: now.filedOn,
      ...tradesOf(was, held),
    });
  }
}
