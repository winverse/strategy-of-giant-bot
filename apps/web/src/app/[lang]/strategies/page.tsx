import { StrategiesScreen } from '@/components/screens/Strategies';
import { getPlans } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toRanking } from '@/lib/views';

export const generateMetadata = titled('strategies', '/strategies');

export default async function Page() {
  return (
    <StrategiesScreen ranking={toRanking(await getPlans(await readPlan()))} />
  );
}
