import { afterEach, describe, expect, it } from 'bun:test';
import { configuration } from '#config/configuration';

const before = { ...process.env };
const inProduction = (env: Record<string, string>) => {
  process.env = { NODE_ENV: 'production', ...env };
  return configuration();
};

describe('운영 설정', () => {
  afterEach(() => {
    process.env = { ...before };
  });

  it('환경 변수에서만 읽고, 빈 값은 없는 것으로 본다', () => {
    const config = inProduction({
      PORT: '5002',
      FINANCE_API_KEY: ' key ',
      GEMINI_API_KEY: '',
      SITE_URL: 'https://stratitan.test',
    });

    expect(config).toMatchObject({
      app: { environment: 'production', port: 5002 },
      financeApiKey: 'key',
      siteUrl: 'https://stratitan.test',
    });
    expect(config.geminiApiKey).toBeUndefined();
  });

  it.each([
    ['PORT', { FINANCE_API_KEY: 'key' }],
    ['financeApiKey', { PORT: '5002' }],
    ['siteUrl', { PORT: '1', FINANCE_API_KEY: 'key', SITE_URL: 'stratitan' }],
  ])('%s 값이 없거나 틀리면 켜지지 않는다', (_name, env) => {
    expect(() => inProduction(env)).toThrow('config validate failed');
  });
});
