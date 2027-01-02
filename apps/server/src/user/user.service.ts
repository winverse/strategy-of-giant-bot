import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { addDays, addHours } from 'date-fns';
import { ownNames, fixedNames, planTickers, signalNames } from '#plan/catalog';
import { koreaNames } from '#plan/korea';
import { GoogleClient } from '#user/google.client';
import { UserRepository } from '#user/user.repository';
import type { Me } from '#user/user.types';

const sessionDays = 30;
const watchable = new Set<string>([
  ...signalNames,
  ...fixedNames,
  ...ownNames,
  ...koreaNames.map(([name]) => name),
  ...planTickers,
]);

const hashOf = (token: string) =>
  createHash('sha256').update(token).digest('hex');
// 'Bearer <token>', the only way in: no call names the user it is for
const tokenOf = (authorization: unknown) => {
  const token = /^Bearer ([\w-]{43})$/.exec(String(authorization))?.[1];
  if (!token) throw new UnauthorizedException('Not signed in');
  return token;
};

@Injectable()
export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly google: GoogleClient,
  ) {}

  startSignIn() {
    return this.google.start();
  }

  async finishSignIn(code: unknown, verifier: unknown) {
    if (typeof code !== 'string' || typeof verifier !== 'string')
      throw new BadRequestException('code and verifier are needed');

    const { id } = await this.users.save(
      await this.google.getProfile(code, verifier),
    );
    const now = new Date();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = addDays(now, sessionDays);
    await this.users.createSession({
      tokenHash: hashOf(token),
      userId: id,
      expiresAt,
    });

    return { token, expiresAt: expiresAt.toISOString() };
  }

  // The privacy policy says a session is kept for 30 days at most
  @Cron('0 15 * * * *')
  async forgetExpired() {
    // Those that would pass it before the next run go now
    await this.users.deleteExpiredSessions(addHours(new Date(), 1));
  }

  private async userOf(authorization: unknown) {
    const user = await this.users.findBySession(
      hashOf(tokenOf(authorization)),
      new Date(),
    );
    if (!user) throw new UnauthorizedException('Not signed in');
    return user;
  }

  async getMe(authorization: unknown): Promise<Me> {
    const { id, email, name } = await this.userOf(authorization);
    const watched = await this.users.findWatched(id);
    // A strategy taken off the site may still be in someone's list
    return { email, name, watched: watched.filter((x) => watchable.has(x)) };
  }

  async signOut(authorization: unknown) {
    await this.users.deleteSession(hashOf(tokenOf(authorization)));
  }

  async deleteAccount(authorization: unknown) {
    await this.users.delete((await this.userOf(authorization)).id);
  }

  async watch(authorization: unknown, name: string) {
    const { id } = await this.userOf(authorization);
    if (!watchable.has(name))
      throw new BadRequestException(`Nothing is called ${name}`);
    await this.users.watch(id, name);
  }

  async unwatch(authorization: unknown, name: string) {
    await this.users.unwatch((await this.userOf(authorization)).id, name);
  }
}
