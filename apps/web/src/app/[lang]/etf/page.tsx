import { EtfsScreen } from '@/components/screens/Etf';
import { getQuotes } from '@/lib/api';
import { titled } from '@/lib/page';

export const generateMetadata = titled('etf', '/etf');

export default async function Page() {
  return <EtfsScreen quotes={await getQuotes()} />;
}
