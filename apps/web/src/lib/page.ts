import 'server-only';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, uiOf } from '@/lib/ui';
import type { Word } from '@/lib/words';

type Params = { params: Promise<{ lang: string }> };

export const uiFrom = async ({ params }: Params) => {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return uiOf(lang);
};

// The same page in both languages, for search engines
export const alternatesOf = (path: string): Metadata['alternates'] => ({
  languages: { ko: `/ko${path}`, en: `/en${path}` },
});

export const titled =
  (word: Word, path: string) =>
  async (props: Params): Promise<Metadata> => ({
    title: (await uiFrom(props)).t(word),
    alternates: alternatesOf(path),
  });
