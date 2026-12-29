// Holds the page's shape while the first request of the day fetches prices
export function Skeleton({ blocks = [320, 560] }: { blocks?: number[] }) {
  return (
    <div role="status" aria-live="polite" className="grid gap-3 md:gap-5">
      <p className="text-sub text-14 px-4 md:px-1">
        가격을 불러오는 중이에요. 하루 첫 요청은 20초쯤 걸릴 수 있어요.
      </p>
      {blocks.map((height) => (
        <div
          key={height}
          aria-hidden="true"
          className="bg-panel rounded-none md:rounded-panel opacity-70"
          style={{ height }}
        />
      ))}
    </div>
  );
}
