import { MonthScreen } from '@/components/screens/Month';
import { getPlans } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toMonth } from '@/lib/views';

export const generateMetadata = titled('month', '/holdings');

export default async function Page() {
  return <MonthScreen view={toMonth(await getPlans(await readPlan()))} />;
}
