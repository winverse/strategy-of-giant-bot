import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EtfScreen } from '@/components/screens/Etf';
import { getCandles, getPlans, getQuotes } from '@/lib/api';
import { isEtf } from '@/lib/etfs';
import { alternatesOf, uiFrom } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toEtf } from '@/lib/views';

type Props = PageProps<'/[lang]/stocks/[ticker]'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ ticker }, ui] = await Promise.all([props.params, uiFrom(props)]);
  if (!isEtf(ticker)) notFound();

  return {
    title: `${ticker} ${ui.about(ticker)}`,
    alternates: alternatesOf(ui.lang, `/stocks/${ticker}`),
  };
}

export default async function Page({ params }: Props) {
  const { ticker } = await params;
  if (!isEtf(ticker)) notFound();
  const [plans, quotes, candles] = await Promise.all([
    getPlans(await readPlan()),
    getQuotes(),
    getCandles(ticker),
  ]);
  const view = toEtf(plans, quotes, ticker, candles);
  if (!view) notFound();

  return <EtfScreen key={ticker} view={view} />;
}
