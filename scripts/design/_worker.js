// The boards' lock: Equibles prices may not be shown to the public without
// consent. Without a password set, nothing is served.
const COOKIE = '__Host-board';
const text = new TextEncoder();

async function sign(password) {
  const key = await crypto.subtle.importKey(
    'raw',
    text.encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign(
    'HMAC',
    key,
    text.encode('giants-board-v1'),
  );
  return [...new Uint8Array(mac)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function same(a, b) {
  const diff = [...a].reduce(
    (sum, c, i) => sum | (c.charCodeAt(0) ^ b.charCodeAt(i)),
    a.length ^ b.length,
  );
  return diff === 0;
}

// Ten wrong tries from one address rest for ten minutes. Kept in one server's
// memory, so it slows guessing and does not stop it.
const TRIES = 10;
const REST = 10 * 60 * 1000;
const missed = new Map();

function resting(ip) {
  const m = missed.get(ip);
  if (m && Date.now() - m.at > REST) {
    missed.delete(ip);
    return false;
  }
  return (m?.n ?? 0) >= TRIES;
}

function miss(ip) {
  missed.set(ip, { n: (missed.get(ip)?.n ?? 0) + 1, at: Date.now() });
}

const HEADERS = {
  'cache-control': 'private, no-cache',
  'x-robots-tag': 'noindex, nofollow',
  'referrer-policy': 'same-origin',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'SAMEORIGIN',
};

const door = (label, status = 401) =>
  new Response(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stratitan</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css">
<style>*{box-sizing:border-box;margin:0}body{min-height:100svh;display:grid;align-content:center;padding:2rem;background:#fff;color:#191f28;font:500 1.2rem/1.5 'Pretendard Variable',Pretendard,sans-serif;letter-spacing:-.02em;word-break:keep-all}form{width:min(24rem,100%);margin:0 auto}h1{font-size:1.7rem;font-weight:800;letter-spacing:-.045em}label{display:block;margin:1rem 0 .5rem}input,button{width:100%;height:3rem;padding:0 .75rem;border:1px solid #b0b8c1;border-radius:12px;font:inherit;color:inherit;background:#fff}button{margin-top:.75rem;background:#c8102e;border-color:#c8102e;color:#fff;font-weight:600;cursor:pointer}:focus-visible{outline:2px solid #191f28;outline-offset:3px}</style></head>
<body><form method="post"><h1>Stratitan</h1><label for="p">${label}</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus><button>들어가기</button></form></body></html>`,
    {
      status,
      headers: {
        ...HEADERS,
        'content-type': 'text/html; charset=utf-8',
        'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
      },
    },
  );

const WELCOME = '아직 준비 중이라 비밀번호가 있어야 볼 수 있어요';
const WRONG = '비밀번호가 맞지 않아요. 다시 확인해 주세요';
const WAIT = '여러 번 맞지 않아 잠시 잠겼어요. 10분 뒤에 다시 입력해 주세요';

export default {
  async fetch(request, env) {
    if (!env.BOARD_PASSWORD) {
      return new Response('잠금이 아직 준비되지 않았어요', {
        status: 503,
        headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' },
      });
    }
    const url = new URL(request.url);
    const pass = await sign(env.BOARD_PASSWORD);
    const ip = request.headers.get('cf-connecting-ip') ?? '';

    if (request.method === 'POST') {
      if (resting(ip)) {
        return door(WAIT, 429);
      }
      const form = await request.formData().catch(() => new FormData());
      const given = String(form.get('password') ?? '').trim();
      if (!same(await sign(given || ' '), pass)) {
        miss(ip);
        return door(WRONG);
      }
      missed.delete(ip);
      return new Response(null, {
        status: 303,
        headers: {
          ...HEADERS,
          location: url.origin + url.pathname,
          'set-cookie': `${COOKIE}=${pass}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }

    const cookie = (request.headers.get('cookie') ?? '')
      .split(/;\s*/)
      .find((c) => c.startsWith(`${COOKIE}=`));
    if (!cookie) {
      return door(WELCOME);
    }
    if (resting(ip)) {
      return door(WAIT, 429);
    }
    if (!same(cookie.slice(COOKIE.length + 1), pass)) {
      miss(ip);
      return door(WELCOME);
    }
    if (url.pathname === '/') {
      return Response.redirect(`${url.origin}/plan`, 302);
    }

    const found = await env.ASSETS.fetch(request);
    const response = new Response(found.body, found);
    for (const [k, v] of Object.entries(HEADERS)) response.headers.set(k, v);
    return response;
  },
};
