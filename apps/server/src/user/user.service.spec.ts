import { afterEach, describe, expect, it, setSystemTime } from 'bun:test';
import type { GoogleClient } from '#user/google.client';
import type { UserRepository } from '#user/user.repository';
import { UserService } from '#user/user.service';

type Session = { tokenHash: string; userId: string; expiresAt: Date };

// DB 대신 쓰는 메모리 테이블. code가 곧 구글 계정이다
const createService = () => {
  const users = new Map<string, { id: string; email: string; name: string }>();
  let sessions: Session[] = [];
  const watched = new Map<string, Set<string>>();
  const repository: Partial<UserRepository> = {
    save: (async ({ googleId, email, name }) => {
      const user = { id: `user-${googleId}`, email, name };
      users.set(user.id, user);
      return user;
    }) as UserRepository['save'],
    delete: async (id) => {
      users.delete(id);
      watched.delete(id);
      sessions = sessions.filter(({ userId }) => userId !== id);
    },
    createSession: async (session) => {
      sessions.push(session);
    },
    findBySession: (async (hash, now) => {
      const found = sessions.find(
        (s) => s.tokenHash === hash && s.expiresAt > now,
      );
      return found ? users.get(found.userId) : null;
    }) as UserRepository['findBySession'],
    deleteSession: async (hash) => {
      sessions = sessions.filter(({ tokenHash }) => tokenHash !== hash);
    },
    deleteExpiredSessions: async (now) => {
      sessions = sessions.filter(({ expiresAt }) => expiresAt > now);
    },
    findWatched: async (id) => [...(watched.get(id) ?? [])],
    watch: async (id, name) => {
      watched.set(id, (watched.get(id) ?? new Set()).add(name));
    },
    unwatch: async (id, name) => {
      watched.get(id)?.delete(name);
    },
  };
  const google = {
    getProfile: async (code: string) => ({
      googleId: code,
      email: `${code}@example.com`,
      name: code,
    }),
  };
  const service = new UserService(
    repository as UserRepository,
    google as unknown as GoogleClient,
  );
  const signIn = async (who: string) =>
    `Bearer ${(await service.finishSignIn(who, 'verifier')).token}`;

  return { service, signIn, repository, sessions: () => sessions };
};

describe('UserService', () => {
  afterEach(() => setSystemTime());

  it('로그인하면 토큰을 주고, DB에는 토큰을 그대로 두지 않는다', async () => {
    const { service, sessions } = createService();
    const { token } = await service.finishSignIn('ann', 'verifier');

    expect(await service.getMe(`Bearer ${token}`)).toEqual({
      email: 'ann@example.com',
      name: 'ann',
      watched: [],
    });
    expect(JSON.stringify(sessions())).not.toContain(token);
  });

  it('관심 목록은 사람마다 따로다', async () => {
    const { service, signIn } = createService();
    const [ann, ben] = [await signIn('ann'), await signIn('ben')];
    await service.watch(ann, 'HAA');
    await service.watch(ann, 'SPY');
    await service.watch(ann, 'SPY');
    await service.unwatch(ann, 'HAA');
    await service.unwatch(ben, 'SPY');

    expect((await service.getMe(ann)).watched).toEqual(['SPY']);
    expect((await service.getMe(ben)).watched).toEqual([]);
  });

  it('없어진 전략은 관심 목록에서 뺀다', async () => {
    const { service, signIn, repository } = createService();
    const ann = await signIn('ann');
    await repository.watch?.('user-ann', 'CANARY');
    await service.watch(ann, 'AI-GLIDE');

    expect((await service.getMe(ann)).watched).toEqual(['AI-GLIDE']);
  });

  it('없는 이름은 담지 않는다', async () => {
    const { service, signIn } = createService();
    const ann = await signIn('ann');

    await expect(service.watch(ann, 'NOPE')).rejects.toThrow('NOPE');
    await expect(service.watch(ann, 'UE')).rejects.toThrow('UE');
  });

  it('로그아웃하면 그 브라우저만 나간다', async () => {
    const { service, signIn } = createService();
    const [phone, pc] = [await signIn('ann'), await signIn('ann')];
    await service.signOut(phone);

    await expect(service.getMe(phone)).rejects.toThrow('Not signed in');
    expect((await service.getMe(pc)).name).toBe('ann');
  });

  it('계정을 지우면 다른 브라우저도 나가고, 다시 와도 비어 있다', async () => {
    const { service, signIn } = createService();
    const [phone, pc] = [await signIn('ann'), await signIn('ann')];
    await service.watch(pc, 'HAA');
    await service.deleteAccount(phone);

    await expect(service.getMe(pc)).rejects.toThrow('Not signed in');
    expect((await service.getMe(await signIn('ann'))).watched).toEqual([]);
  });

  it('30일이 지나면 다시 로그인해야 한다', async () => {
    setSystemTime(new Date('2026-12-01T00:00:00Z'));
    const { service, signIn, sessions } = createService();
    const ann = await signIn('ann');
    setSystemTime(new Date('2026-12-30T23:59:00Z'));
    expect((await service.getMe(ann)).name).toBe('ann');
    setSystemTime(new Date('2026-12-31T00:00:00Z'));
    await expect(service.getMe(ann)).rejects.toThrow('Not signed in');

    // 한 시간마다 지우므로, 그사이에 30일이 되는 것은 미리 지운다
    setSystemTime(new Date('2026-12-30T22:15:00Z'));
    await service.forgetExpired();
    expect(sessions()).toHaveLength(1);
    setSystemTime(new Date('2026-12-30T23:15:00Z'));
    await service.forgetExpired();
    expect(sessions()).toEqual([]);
  });

  it.each([undefined, '', 'Bearer ', 'Bearer x', `Basic ${'a'.repeat(43)}`])(
    '토큰이 아니면 받지 않는다: %p',
    async (authorization) => {
      const { service } = createService();
      await expect(service.getMe(authorization)).rejects.toThrow(
        'Not signed in',
      );
    },
  );

  it('코드가 글자가 아니면 구글에 묻지 않는다', async () => {
    const { service } = createService();
    await expect(service.finishSignIn({}, 'v')).rejects.toThrow('needed');
  });
});
