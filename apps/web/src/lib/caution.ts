// The canary page's reading of how much the signal strategies hold in defense

// Percent in defense from which to be careful. Past it, more defense did not
// mean more risk, so there is one line and not a scale
export const CAUTION = 40;
export const isCareful = (share: number) => Math.round(share) >= CAUTION;

// Stretches of careful days, each up to the day it ends
export const spellsOf = (shares: number[]) => {
  const spells: { from: number; to: number }[] = [];
  shares.forEach((share, i) => {
    if (!isCareful(share)) return;
    const last = spells[spells.length - 1];
    if (last?.to === i) last.to = i + 1;
    else spells.push({ from: i, to: i + 1 });
  });
  return spells;
};

// Three months of closes, and the fall within them worth a warning
export const AHEAD = 63;
export const FALL = 7;

// Percent of days after which the price closed more than FALL percent lower
// within AHEAD days, on careful days and on the others. Days without that many
// closes after them are left out; null when a side has none
export const fallsAfter = (shares: number[], closes: number[]) => {
  const days = { careful: 0, usual: 0 };
  const fell = { careful: 0, usual: 0 };
  for (let i = 0; i + AHEAD < closes.length; i += 1) {
    const side = isCareful(shares[i]) ? 'careful' : 'usual';
    const lowest = Math.min(...closes.slice(i + 1, i + AHEAD + 1));
    const left = Math.round((lowest / closes[i]) * 1e6) / 1e4;
    days[side] += 1;
    if (left < 100 - FALL) fell[side] += 1;
  }
  const rate = (side: keyof typeof days) =>
    days[side] ? Math.round((fell[side] / days[side]) * 100) : null;
  return { careful: rate('careful'), usual: rate('usual') };
};

// Steps turned into slopes for drawing: the mean of `reach` days on each side.
// A slope is centred on the day of its step and the last value stays as it is,
// so nothing comes late
export const soften = (values: number[], reach: number) =>
  values.map((_, i) => {
    const side = Math.min(reach, i, values.length - 1 - i);
    const near = values.slice(i - side, i + side + 1);
    return near.reduce((sum, value) => sum + value, 0) / near.length;
  });
