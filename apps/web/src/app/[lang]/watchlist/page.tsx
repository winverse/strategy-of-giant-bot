import { WatchlistScreen } from '@/components/screens/Watchlist';
import { findKoreaPlans, getPlans, getQuotes } from '@/lib/api';
import { titled, uiFrom } from '@/lib/page';
import { readPlan } from '@/lib/settings';
import { isKorea } from '@/lib/strategies';
import { getUser } from '@/lib/user';
import { toWatchlist } from '@/lib/views';

export const generateMetadata = titled('watch', '/watchlist');

export default async function Page(props: PageProps<'/[lang]/watchlist'>) {
  const [{ lang }, user] = await Promise.all([uiFrom(props), getUser()]);
  if (!user?.watched.length) return <WatchlistScreen view={[]} />;

  const plan = await readPlan();
  const [plans, korea, quotes] = await Promise.all([
    getPlans(plan),
    lang === 'ko' && user.watched.some(isKorea) ? findKoreaPlans(plan) : null,
    getQuotes(),
  ]);
  return (
    <WatchlistScreen view={toWatchlist(plans, korea, quotes, user.watched)} />
  );
}
