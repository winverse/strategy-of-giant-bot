'use client';

import { Button } from '@/components/Button';
import { ErrorNote } from '@/components/ErrorNote';

// Last resort for an unexpected render error; API failures are handled in the page
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="max-w-160 mx-auto p-4 flex flex-col gap-3">
      <ErrorNote message="화면을 그리는 중 문제가 생겼어요." />
      <Button
        variant="primary"
        size="lg"
        onClick={reset}
        className="self-start font-bold"
      >
        다시 시도
      </Button>
    </main>
  );
}
