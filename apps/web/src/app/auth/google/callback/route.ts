import type { NextRequest } from 'next/server';
import { backTo, failedAt, goTo } from '@/lib/back';
import { endTrip, readTrip, signIn } from '@/lib/user';

// Google sends the reader back here
export async function GET({ nextUrl }: NextRequest) {
  const trip = await readTrip();
  const back = backTo(trip?.back);
  const code = nextUrl.searchParams.get('code');

  // Signed in only in the browser that asked for it. Another tab may still be
  // at Google, so a stranger's return does not end its trip
  if (!trip?.state || nextUrl.searchParams.get('state') !== trip.state)
    return failedAt(back);
  await endTrip();
  // The reader turned back at Google
  if (nextUrl.searchParams.get('error') === 'access_denied') return goTo(back);
  if (!code) return failedAt(back);

  try {
    await signIn(code, trip.verifier, trip.heart);
  } catch (error) {
    console.error('Sign-in did not finish', error);
    return failedAt(back);
  }
  return goTo(back);
}
