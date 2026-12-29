// The value most rows share (ties go to the later string, so the newer date)
export const mostCommon = (values: string[]) => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].reduce<[string, number] | undefined>(
    (best, entry) =>
      !best ||
      entry[1] > best[1] ||
      (entry[1] === best[1] && entry[0] > best[0])
        ? entry
        : best,
    undefined,
  )?.[0];
};
