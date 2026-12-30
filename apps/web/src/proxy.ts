import { type NextRequest, NextResponse } from 'next/server';

// Korean for a browser that asks for Korean first, English for every other.
// A language picked in the settings wins
const languageOf = (request: NextRequest) => {
  const picked = request.cookies.get('lang')?.value;
  if (picked === 'ko' || picked === 'en') return picked;

  return /^ko\b/i.test(request.headers.get('accept-language') ?? '')
    ? 'ko'
    : 'en';
};

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = `/${languageOf(request)}${url.pathname === '/' ? '' : url.pathname}`;

  return NextResponse.redirect(url);
}

// Every page without its language in front; files have a dot, sign-in has none
export const config = {
  matcher: ['/((?!ko(?:/|$)|en(?:/|$)|auth/|_next/|.*\\.).*)'],
};
