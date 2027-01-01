import { type NextRequest, NextResponse } from 'next/server';

const addressed = /^\/(ko|en)(?=\/|$)/;

// Korean for a browser that asks for Korean first, English for every other.
// A language picked in the settings wins
const languageOf = (request: NextRequest) => {
  const picked = request.cookies.get('lang')?.value;
  if (picked === 'ko' || picked === 'en') return picked;

  return /^ko\b/i.test(request.headers.get('accept-language') ?? '')
    ? 'ko'
    : 'en';
};

// Addresses carry no language: /stocks/SPY is one page in the reader's own.
// /en/stocks/SPY is for links and search engines, and keeps its language for
// the pages after it
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const lang = addressed.exec(url.pathname)?.[1];

  if (lang) {
    const response = NextResponse.next();
    if (request.cookies.get('lang')?.value !== lang)
      response.cookies.set('lang', lang, {
        maxAge: 60 * 60 * 24 * 365,
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      });
    return response;
  }

  url.pathname = `/${languageOf(request)}${url.pathname === '/' ? '' : url.pathname}`;
  return NextResponse.rewrite(url);
}

// Every page; files have a dot, sign-in has no language
export const config = {
  matcher: ['/((?!auth/|_next/|.*\\.).*)'],
};
