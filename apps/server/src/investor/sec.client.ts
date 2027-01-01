import { Injectable } from '@nestjs/common';
import { ConfigService } from '#config/config.service';
import type { Filing } from '#investor/investor.types';

type Submissions = {
  filings: {
    recent: {
      form: string[];
      filingDate: string[];
      reportDate: string[];
      accessionNumber: string[];
    };
  };
};

// Well under the ten a second it allows
const pause = 200;

// Reports of large US investors (form 13F), from the SEC's EDGAR. Public data,
// but every program has to say who runs it
@Injectable()
export class SecClient {
  constructor(private readonly config: ConfigService) {}

  get isOn() {
    return Boolean(this.config.find('secUserAgent'));
  }

  // The newest first. Corrections (13F-HR/A) are left out: many only add a few
  // positions
  async getFilings(cik: number): Promise<Filing[]> {
    const response = await this.get(
      `https://data.sec.gov/submissions/CIK${String(cik).padStart(10, '0')}.json`,
    );
    const { form, filingDate, reportDate, accessionNumber } = (
      (await response.json()) as Submissions
    ).filings.recent;
    return form.flatMap((name, i) =>
      name === '13F-HR'
        ? [
            {
              id: accessionNumber[i],
              filedOn: filingDate[i],
              quarterEnd: reportDate[i],
            },
          ]
        : [],
    );
  }

  // The table of positions, whose file name differs by filer
  async getTable(cik: number, { id }: Filing): Promise<string> {
    const folder = `https://www.sec.gov/Archives/edgar/data/${cik}/${id.replaceAll('-', '')}`;
    const { directory } = (await (
      await this.get(`${folder}/index.json`)
    ).json()) as { directory: { item: { name: string }[] } };
    const file = directory.item.find(
      ({ name }) => /\.xml$/i.test(name) && name !== 'primary_doc.xml',
    );
    if (!file) throw new Error(`no table in ${id}`);

    return await (await this.get(`${folder}/${file.name}`)).text();
  }

  private async get(url: string) {
    await new Promise((done) => setTimeout(done, pause));
    const response = await fetch(url, {
      headers: { 'User-Agent': this.config.find('secUserAgent') ?? '' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response;
  }
}
