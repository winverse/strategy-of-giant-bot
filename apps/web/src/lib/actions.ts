'use server';

import { cookies } from 'next/headers';
import type { Every, On } from '@/lib/api';
import { isPlanChoice, type Updown } from '@/lib/settings';
import { isLang, type Lang } from '@/lib/ui';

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
