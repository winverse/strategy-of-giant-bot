'use server';

import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import type { Every, On } from '@/lib/api';
import { isPlanChoice, type Updown } from '@/lib/settings';
import { isLang, type Lang } from '@/lib/ui';
import { deleteUser, endSession, forgetSession, saveWatched } from '@/lib/user';

const keep = async (name: string, value: string) => {
  (await cookies()).set(name, value, {
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
};

// Anyone can call these with anything, so each checks what it was given
export async function choosePlan(every: Every, on: On) {
  if (isPlanChoice(every, on)) await keep('plan', `${every}.${on}`);
}

export async function chooseUpdown(lang: Lang, updown: Updown) {
  if (isLang(lang) && (updown === 'red' || updown === 'green'))
    await keep(`updown_${lang}`, updown);
}

export async function chooseLanguage(lang: Lang) {
  if (isLang(lang)) await keep('lang', lang);
}

// The API takes the reader from the session, never from here
export async function setWatched(name: string, on: boolean) {
  try {
    if (await saveWatched(String(name), on === true)) return 'saved';
  } catch (error) {
    console.error('A heart was not saved', error);
    return 'failed';
  }
  await forgetSession();
  return 'signedOut';
}

export async function signOut() {
  // Out of this browser even when the API does not answer
  await endSession().catch((error) =>
    console.error('The session was not ended', error),
  );
  await forgetSession();
}

export async function deleteAccount(email: string) {
  try {
    if (await deleteUser(email)) {
      await forgetSession();
      return 'deleted';
    }
  } catch (error) {
    console.error('The account was not deleted', error);
    return 'failed';
  }
  // That account is not signed in here any more; show who is
  refresh();
  return 'signedOut';
}
