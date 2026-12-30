import { HomeScreen } from '@/components/screens/Home';
import { getPlans, getQuotes, getTakes } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toHome } from '@/lib/views';

export const generateMetadata = titled('home', '');

export default async function Page() {
  const [plans, quotes, takes] = await Promise.all([
    getPlans(await readPlan()),
    getQuotes(),
    getTakes(),
  ]);

  return <HomeScreen {...toHome(plans, quotes, takes)} />;
}
