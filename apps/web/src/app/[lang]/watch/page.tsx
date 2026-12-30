import { WatchlistScreen } from '@/components/screens/Watchlist';
import { getPlans, getQuotes } from '@/lib/api';
import { titled } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { getUser } from '@/lib/user';
import { toWatchlist } from '@/lib/views';

export const generateMetadata = titled('watch', '/watch');

export default async function Page() {
  const user = await getUser();
  if (!user?.watched.length) return <WatchlistScreen view={[]} />;

  const [plans, quotes] = await Promise.all([
    getPlans(await readPlan()),
    getQuotes(),
  ]);
  return <WatchlistScreen view={toWatchlist(plans, quotes, user.watched)} />;
}
