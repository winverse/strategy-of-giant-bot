// Shown instead of data when the API fails; role=alert so it is announced
export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="p-4 rounded-row bg-page text-14">
      <strong className="font-bold">불러오지 못했어요.</strong> {message}
    </p>
  );
}
