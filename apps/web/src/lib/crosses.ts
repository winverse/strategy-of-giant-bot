// Whether stepping aside leads, day by day. At exactly 50% the side before
// keeps the lead
export const leadsOf = (flee: number[]) => {
  let now = (flee.find((share) => share !== 50) ?? 0) > 50;
  return flee.map((share) => {
    if (share !== 50) now = share > 50;
    return now;
  });
};

// The days the lead changes
export const crossesOf = (leads: boolean[]) =>
  leads.flatMap((lead, i) => (i && lead !== leads[i - 1] ? [i] : []));

// Steps turned into slopes for drawing: the mean of `reach` days on each side.
// A slope is centred on the day of its step and the last value stays as it is,
// so nothing comes late
export const soften = (values: number[], reach: number) =>
  values.map((_, i) => {
    const side = Math.min(reach, i, values.length - 1 - i);
    const near = values.slice(i - side, i + side + 1);
    return near.reduce((sum, value) => sum + value, 0) / near.length;
  });

// The crossings worth a dot: the latest, and those whose side then held for a
// while. Dots for the others would only cover each other
export const markedOf = (crosses: number[], count: number) =>
  crosses.filter(
    (at, k) => k === crosses.length - 1 || crosses[k + 1] - at >= count / 30,
  );
