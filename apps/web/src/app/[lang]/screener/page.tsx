import { StrategiesScreen } from '@/components/screens/Strategies';
import { findKoreaPlans, getPlans } from '@/lib/api';
import { titled, uiFrom } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toRanking } from '@/lib/views';

export const generateMetadata = titled('strategies', '/screener');

export default async function Page(props: PageProps<'/[lang]/screener'>) {
  const [{ lang }, plan] = await Promise.all([uiFrom(props), readPlan()]);
  const [plans, korea] = await Promise.all([
    getPlans(plan),
    lang === 'ko' ? findKoreaPlans(plan) : null,
  ]);

  return (
    <StrategiesScreen us={toRanking(plans)} kr={korea && toRanking(korea)} />
  );
}
