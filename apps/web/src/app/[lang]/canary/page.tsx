import { CanaryScreen } from '@/components/screens/Canary';
import { getGauges, getPlans } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toCanary } from '@/lib/views';

export const generateMetadata = titled('canary', '/canary');

export default async function Page() {
  const [plans, gauges] = await Promise.all([
    getPlans(await readPlan()),
    getGauges(),
  ]);

  return <CanaryScreen view={toCanary(plans, gauges)} />;
}
