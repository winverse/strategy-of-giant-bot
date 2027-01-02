import 'server-only';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, type Lang, uiOf } from '@/lib/ui';
import type { Word } from '@/lib/words';

type Params = { params: Promise<{ lang: string }> };

export const uiFrom = async ({ params }: Params) => {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return uiOf(lang);
};

// An address without a language answers in the reader's own. Search engines
// get one for each language
export const alternatesOf = (
  lang: Lang,
  path: string,
): Metadata['alternates'] => ({
  canonical: `/${lang}${path}`,
  languages: { ko: `/ko${path}`, en: `/en${path}`, 'x-default': path || '/' },
});

export const titled =
  (word: Word, path: string) =>
  async (props: Params): Promise<Metadata> => {
    const ui = await uiFrom(props);
    return { title: ui.t(word), alternates: alternatesOf(ui.lang, path) };
  };
