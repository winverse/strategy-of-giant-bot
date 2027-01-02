import { describe, expect, it } from 'bun:test';
import { backTo, failedAt } from '@/lib/back';

describe('backTo', () => {
  it.each(['/ko', '/stocks/SPY', '/strategies/BAA-G12/rules'])(
    '이 사이트의 화면이면 그대로 돌아간다: %s',
    (path) => {
      expect(backTo(path)).toBe(path);
    },
  );
  it.each([
    null,
    '',
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/ko//evil.test',
    '/ko/../auth/google',
    '/ko\nset-cookie: a=b',
    '/auth/google',
  ])('다른 곳이면 홈으로 간다: %p', (path) => {
    expect(backTo(path)).toBe('/');
  });
});

it('실패하면 있던 화면에 표시를 달아 보낸다', () => {
  expect(failedAt('/stocks').headers.get('location')).toBe(
    '/stocks?signin=failed',
  );
});
