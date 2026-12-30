import { notFound } from 'next/navigation';

// Any other address, so that not-found.tsx answers inside the frame
export default function Page() {
  notFound();
}
