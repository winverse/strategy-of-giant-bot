import { Injectable } from '@nestjs/common';
import { PrismaService } from '#database/prisma.service';
import type { Take } from '#take/take.types';

@Injectable()
export class TakeRepository {
  constructor(private readonly prisma: PrismaService) {}
  findByDate(date: string) {
    return this.prisma.client.orm.public.Takes.where({ date }).all();
  }
  create(take: Take & { date: string }) {
    return this.prisma.client.orm.public.Takes.create(take);
  }
}
