import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { type Detail, StrategyScreen } from '@/components/screens/Strategy';
import { getPlans } from '@/lib/api';
import { alternatesOf, uiFrom } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { isStrategy } from '@/lib/strategies';
import { toStrategy } from '@/lib/views';

type Props = PageProps<'/[lang]/strategy/[name]'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ name }, ui] = await Promise.all([props.params, uiFrom(props)]);
  if (!isStrategy(name)) notFound();

  return {
    title: ui.label(name),
    description: ui.about(name),
    alternates: alternatesOf(`/strategy/${name}`),
  };
}

const details: Detail[] = ['byYear', 'history', 'rules'];

export default async function Page({ params, searchParams }: Props) {
  const [{ name }, { detail }] = await Promise.all([params, searchParams]);
  const view = isStrategy(name)
    ? toStrategy(await getPlans(await readPlan()), name)
    : null;
  if (!view) notFound();

  return (
    <StrategyScreen
      key={name}
      view={view}
      detail={details.find((x) => x === detail) ?? 'byYear'}
    />
  );
}
