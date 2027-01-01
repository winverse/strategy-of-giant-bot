import type { Metadata } from 'next';
import { HomeScreen } from '@/components/screens/Home';
import { getInvestors, getPlans, getQuotes, getTakes } from '@/lib/api';
import { alternatesOf, uiFrom } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toHome } from '@/lib/views';

// The layout's title template leaves out the page beside it
export async function generateMetadata(
  props: PageProps<'/[lang]'>,
): Promise<Metadata> {
  const { t, lang } = await uiFrom(props);
  return {
    title: `${t('home')} | ${t('brand')}`,
    alternates: alternatesOf(lang, ''),
  };
}

export default async function Page() {
  const [plans, quotes, takes, investors] = await Promise.all([
    getPlans(await readPlan()),
    getQuotes(),
    getTakes(),
    getInvestors(),
  ]);

  return <HomeScreen {...toHome(plans, quotes, takes, investors)} />;
}
