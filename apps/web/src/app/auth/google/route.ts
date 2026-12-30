import type { NextRequest } from 'next/server';
import { backTo, failedAt, goTo } from '@/lib/back';
import { startTrip } from '@/lib/user';

// The Google button leads here: back is the page to return to, heart what to
// save once signed in
export async function GET({ nextUrl, headers }: NextRequest) {
  const back = backTo(nextUrl.searchParams.get('back'));
  try {
    // A link on another site cannot press a heart
    const isOurs = headers.get('sec-fetch-site') === 'same-origin';
    const heart = isOurs ? nextUrl.searchParams.get('heart') : null;
    return goTo(await startTrip(back, heart?.slice(0, 20) ?? ''));
  } catch (error) {
    console.error('Sign-in did not start', error);
    return failedAt(back);
  }
}
