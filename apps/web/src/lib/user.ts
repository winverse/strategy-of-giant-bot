import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { callApi } from '@/lib/api';
import { isEtf } from '@/lib/etfs';
import { isStrategy } from '@/lib/strategies';

// The API's sign-in, kept in cookies the page's own scripts cannot read
export type User = { email: string; name: string; watched: string[] };

const SESSION = 'session';
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
} as const;

const callWith = (token: string, path: string, method: string) =>
  callApi(path, { method, headers: { authorization: `Bearer ${token}` } });

// null when this browser is not signed in
const callAsUser = async (path: string, method = 'GET') => {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;

  const response = await callWith(token, path, method);
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response;
};

// Asked once for a page, however many parts of it need the answer
export const getUser = cache(async (): Promise<User | null> => {
  const response = await callAsUser('/me');
  return response && ((await response.json()) as User);
});

// Known names only: '..' would turn the path into /me, the account itself
const watchedPath = (name: string) => {
  if (!isStrategy(name) && !isEtf(name)) throw new Error('No such name');
  return `/me/watched/${name}`;
};
export const saveWatched = async (name: string, on: boolean) =>
  (await callAsUser(watchedPath(name), on ? 'PUT' : 'DELETE')) !== null;
export const endSession = () => callAsUser('/session', 'DELETE');
// Only the account the reader saw: another tab may have signed in as someone
// else since. false when that one is not signed in here any more
export const deleteUser = async (email: string) =>
  (await getUser())?.email === email &&
  (await callAsUser('/me', 'DELETE')) !== null;
export const forgetSession = async () => {
  (await cookies()).delete(SESSION);
};

const post = async <T>(path: string, body?: object): Promise<T> => {
  const response = await callApi(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return (await response.json()) as T;
};

// What a browser holds while its reader is away at Google
type Trip = { state: string; verifier: string; back: string; heart: string };
const TRIP = 'signin';
const tripPath = '/auth/google';

export const startTrip = async (back: string, heart: string) => {
  const { url, state, verifier } = await post<{
    url: string;
    state: string;
    verifier: string;
  }>('/sign-in/google/start');
  const trip: Trip = { state, verifier, back, heart };
  (await cookies()).set(TRIP, JSON.stringify(trip), {
    ...cookieOptions,
    path: tripPath,
    maxAge: 60 * 10,
  });
  return url;
};

export const readTrip = async (): Promise<Trip | null> => {
  try {
    return JSON.parse((await cookies()).get(TRIP)?.value ?? 'null');
  } catch {
    return null;
  }
};
export const endTrip = async () => {
  (await cookies()).delete({ name: TRIP, path: tripPath });
};

// heart: what the reader pressed before signing in
export const signIn = async (code: string, verifier: string, heart: string) => {
  const { token, expiresAt } = await post<{ token: string; expiresAt: string }>(
    '/sign-in/google/finish',
    { code, verifier },
  );
  (await cookies()).set(SESSION, token, {
    ...cookieOptions,
    expires: new Date(expiresAt),
  });
  if (!heart) return;
  // Signed in either way
  try {
    const { ok, status } = await callWith(token, watchedPath(heart), 'PUT');
    if (!ok) throw new Error(`answered ${status}`);
  } catch (error) {
    console.error('The first heart was not saved', error);
  }
};
