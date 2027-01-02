import { CanaryScreen } from '@/components/screens/Canary';
import { getCandles, getGauges, getPlans } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { toCanary } from '@/lib/views';

export const generateMetadata = titled('canary', '/canary');

export default async function Page() {
  const [plans, gauges, spy] = await Promise.all([
    getPlans(await readPlan()),
    getGauges(),
    getCandles('SPY'),
  ]);

  return <CanaryScreen view={toCanary(plans, gauges, spy)} />;
}
