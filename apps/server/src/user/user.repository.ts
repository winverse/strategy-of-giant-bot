import { Injectable } from '@nestjs/common';
import { PrismaService } from '#database/prisma.service';
import type { GoogleProfile } from '#user/user.types';

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}
  private get tables() {
    return this.prisma.client.orm.public;
  }
  save({ googleId, email, name }: GoogleProfile) {
    return this.tables.Users.upsert({
      create: { googleId, email, name },
      update: { email, name },
      conflictOn: ['googleId'],
    });
  }
  async delete(id: string) {
    await this.tables.Users.where({ id }).deleteAndCount();
  }

  async createSession(session: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }) {
    await this.tables.Sessions.create(session);
  }
  async findBySession(tokenHash: string, now: Date) {
    const session = await this.tables.Sessions.where({ tokenHash })
      .where((s) => s.expiresAt.gt(now))
      .include('user')
      .first();
    return session?.user ?? null;
  }
  async deleteSession(tokenHash: string) {
    await this.tables.Sessions.where({ tokenHash }).deleteAndCount();
  }
  async deleteExpiredSessions(now: Date) {
    await this.tables.Sessions.where((s) =>
      s.expiresAt.lte(now),
    ).deleteAndCount();
  }

  async findWatched(userId: string): Promise<string[]> {
    const items = await this.tables.WatchItems.where({ userId })
      .orderBy((item) => item.addedAt.asc())
      .all();
    return items.map(({ name }) => name);
  }
  async watch(userId: string, name: string) {
    await this.tables.WatchItems.createAndCount([{ userId, name }], {
      onConflict: 'skip',
      conflictOn: ['userId', 'name'],
    });
  }
  async unwatch(userId: string, name: string) {
    await this.tables.WatchItems.where({ userId, name }).deleteAndCount();
  }
}
