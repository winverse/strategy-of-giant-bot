import { afterEach, describe, expect, it, mock } from 'bun:test';
import { createHash } from 'node:crypto';
import type { ConfigService } from '#config/config.service';
import { GoogleClient } from '#user/google.client';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const createClient = (settings: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    googleClientId: 'our-id',
    googleClientSecret: 'our-secret',
    ...settings,
  };
  return new GoogleClient({
    find: (key: string) => values[key] || undefined,
  } as unknown as ConfigService);
};

const claims = {
  iss: 'https://accounts.google.com',
  aud: 'our-id',
  exp: Math.floor(Date.now() / 1000) + 3600,
  sub: '1234',
  email: 'reader@example.com',
  name: '거인',
};
const answerWith = (body: unknown, status = 200) => {
  const fake = mock(async (_url: string, _init: RequestInit) =>
    Response.json(body, { status }),
  );
  globalThis.fetch = fake as unknown as typeof fetch;
  return fake;
};
const idToken = (payload: object) =>
  `e30.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.sign`;

describe('GoogleClient', () => {
  it('구글 주소에 state와 verifier의 해시를 싣고, verifier는 싣지 않는다', () => {
    const { url, state, verifier } = createClient({
      siteUrl: 'https://stratitan.test/',
    }).start();
    const { origin, searchParams } = new URL(url);

    expect(origin).toBe('https://accounts.google.com');
    expect(Object.fromEntries(searchParams)).toMatchObject({
      client_id: 'our-id',
      redirect_uri: 'https://stratitan.test/auth/google/callback',
      state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    });
    expect(url).not.toContain(verifier);
    expect(url).not.toContain('our-secret');
  });

  it('부를 때마다 다른 state를 만든다', () => {
    const client = createClient();
    expect(client.start().state).not.toBe(client.start().state);
  });

  it('설정이 없으면 503이다', () => {
    expect(() => createClient({ googleClientSecret: '' }).start()).toThrow(
      'not set up',
    );
  });

  it('운영에서는 사이트 주소를 짐작하지 않는다', () => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() => createClient().start()).toThrow('siteUrl');
    } finally {
      process.env.NODE_ENV = before;
    }
  });

  it('코드를 바꿔 누구인지 돌려준다', async () => {
    const google = answerWith({ id_token: idToken(claims) });

    expect(await createClient().getProfile('code', 'verifier')).toEqual({
      googleId: '1234',
      email: 'reader@example.com',
      name: '거인',
    });
    const body = google.mock.calls[0][1].body as URLSearchParams;
    expect(body.get('code_verifier')).toBe('verifier');
    expect(body.get('redirect_uri')).toBe(
      'http://localhost:3000/auth/google/callback',
    );
  });

  it('이름이 없으면 메일 주소를 쓴다', async () => {
    answerWith({ id_token: idToken({ ...claims, name: undefined }) });
    expect((await createClient().getProfile('c', 'v')).name).toBe(claims.email);
  });

  it.each([
    ['다른 앱에 준 토큰', { aud: 'their-id' }],
    ['구글이 만들지 않은 토큰', { iss: 'https://evil.test' }],
    ['기한이 지난 토큰', { exp: 1 }],
    ['기한이 없는 토큰', { exp: undefined }],
    ['누구인지 없는 토큰', { sub: undefined }],
  ])('%s은 받지 않는다', async (_name, wrong) => {
    answerWith({ id_token: idToken({ ...claims, ...wrong }) });
    await expect(createClient().getProfile('c', 'v')).rejects.toThrow(
      'not for us',
    );
  });

  it('구글이 거절하거나 토큰이 없으면 로그인되지 않는다', async () => {
    answerWith({ error: 'invalid_grant' }, 400);
    await expect(createClient().getProfile('c', 'v')).rejects.toThrow('400');
    answerWith({});
    await expect(createClient().getProfile('c', 'v')).rejects.toThrow();
  });
});
