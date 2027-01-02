import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from '#database/contract/contract.d';
import contractJson from './contract/contract.json' with { type: 'json' };

const createClient = () => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Missing DATABASE_URL in env');
  }

  return postgres({ contract: contractFromJson<Contract>(contractJson), url });
};

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client = createClient();

  // Connect at startup, so a wrong DATABASE_URL stops the server there
  async onModuleInit() {
    await this.client.connect();
  }

  async onModuleDestroy() {
    await this.client.close();
  }
}
