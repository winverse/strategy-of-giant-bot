import { HomeScreen } from '@/components/screens/Home';
import { getPlans, getQuotes } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toHome } from '@/lib/views';

export const generateMetadata = titled('home', '');

export default async function Page() {
  const [plans, quotes] = await Promise.all([
    getPlans(await readPlan()),
    getQuotes(),
  ]);

  return <HomeScreen {...toHome(plans, quotes)} />;
}
