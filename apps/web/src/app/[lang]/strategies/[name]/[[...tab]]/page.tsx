import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { type Detail, StrategyScreen } from '@/components/screens/Strategy';
import { getKoreaPlans, getPlans } from '@/lib/api';
import { alternatesOf, uiFrom } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { baseOf, isKorea, isStrategy } from '@/lib/strategies';
import { toStrategy } from '@/lib/views';

type Props = PageProps<'/[lang]/strategies/[name]/[[...tab]]'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ name }, ui] = await Promise.all([props.params, uiFrom(props)]);
  if (!isStrategy(name)) notFound();

  return {
    title: ui.label(name),
    description: ui.about(name),
    // Strategies bought in Korea have no English page
    alternates: isKorea(name)
      ? { canonical: `/ko/strategies/${name}` }
      : alternatesOf(ui.lang, `/strategies/${name}`),
  };
}

// /strategies/HAA, /strategies/HAA/history, /strategies/HAA/rules
const details: Detail[] = ['history', 'rules'];

export default async function Page({ params }: Props) {
  const { lang, name, tab = [] } = await params;
  const detail = tab.length ? details.find((x) => x === tab[0]) : 'byYear';
  if (!detail || tab.length > 1) notFound();
  if (!isStrategy(name)) notFound();
  if (isKorea(name) && lang !== 'ko')
    redirect(['/strategies', baseOf(name), ...tab].join('/'));

  const plan = await readPlan();
  const plans = await (isKorea(name) ? getKoreaPlans(plan) : getPlans(plan));
  const view = plans && toStrategy(plans, name);
  if (!view) notFound();

  return <StrategyScreen key={name} view={view} detail={detail} />;
}
