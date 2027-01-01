import type { Position, Trade } from '#investor/investor.types';

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};
const textOf = (xml: string, tag: string) =>
  (
    xml.match(
      new RegExp(`<(?:\\w+:)?${tag}>([^<]*)</(?:\\w+:)?${tag}>`),
    )?.[1] ?? ''
  )
    .replace(/&(\w+);/g, (whole, name) => entities[name] ?? whole)
    .trim();

// Fund families put the fund's own name in the class
const families = /^(ISHARES|VANGUARD|SPDR|INVESCO|SELECT SECTOR)/i;
const endings =
  /[\s,]+(INC|CORP|CORPORATION|CO|COS|LTD|LIMITED|PLC|DEL|NEW|COM|HLDGS?|HOLDINGS?|GROUP|N ?V|S ?A|LLC|L ?P|TR|TRUST|THE|MASS|CALIF)\.?$/i;
const capitals =
  /^(\w{1,2}|ETF|SPDR|ADR|USA|IBM|AMD|TSMC|MSCI|S&P\w*|\w*\d\w*)$/;
export const nameOf = (issuer: string, title: string) => {
  let name = issuer;
  while (endings.test(name)) name = name.replace(endings, '');
  if (families.test(name)) name = `${name} ${title}`;
  return name
    .split(/\s+/)
    .map((word) =>
      capitals.test(word) || word.includes('&')
        ? word
        : word[0] + word.slice(1).toLowerCase(),
    )
    .join(' ')
    .replace('Ishares', 'iShares');
};

// Options and bonds are left out: their amounts are not shares held
export const positionsOf = (xml: string): Position[] => {
  const held = new Map<string, Position>();
  for (const [row] of xml.matchAll(
    /<(?:\w+:)?infoTable>[\s\S]*?<\/(?:\w+:)?infoTable>/g,
  )) {
    if (textOf(row, 'putCall') || textOf(row, 'sshPrnamtType') !== 'SH')
      continue;
    const cusip = textOf(row, 'cusip');
    const before = held.get(cusip);
    held.set(cusip, {
      cusip,
      name: nameOf(textOf(row, 'nameOfIssuer'), textOf(row, 'titleOfClass')),
      shares: (before?.shares ?? 0) + Number(textOf(row, 'sshPrnamt')),
      value: (before?.value ?? 0) + Number(textOf(row, 'value')),
    });
  }
  const positions = [...held.values()];
  // An unread table would look like everything was sold
  if (!positions.length) throw new Error('no positions in the report');
  if (positions.some(({ shares, value }) => !(shares >= 0 && value >= 0)))
    throw new Error('a position without an amount');
  return positions;
};

// How many shares one became: a split changes the count without a trade
const splits = [2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50];
const splitOf = (before: Position, now: Position) => {
  const fall = before.value / before.shares / (now.value / now.shares);
  const grown = now.shares / before.shares;
  const off = (times: number) => Math.abs(Math.log(fall / times));
  // Held through it untouched, the count says it exactly
  if (splits.includes(grown) && off(grown) < 0.35) return grown;
  const nearest = splits.toSorted((a, b) => off(a) - off(b))[0];
  return off(nearest) < 0.2 && grown >= 0.8 * nearest ? nearest : 1;
};

// What was traded in between, each at the later price, or the last one known
export const tradesOf = (before: Position[], now: Position[]) => {
  const old = new Map(before.map((x) => [x.cusip, x]));
  const kept = new Set(now.map((x) => x.cusip));
  const trades = [
    ...now.map((x) => {
      const was = old.get(x.cusip);
      const shares = was?.shares ? was.shares * splitOf(was, x) : 0;
      return {
        name: x.name,
        isWhole: !shares,
        money: x.shares ? ((x.shares - shares) * x.value) / x.shares : 0,
      };
    }),
    ...before
      .filter((x) => !kept.has(x.cusip))
      .map((x) => ({ name: x.name, isWhole: true, money: -x.value })),
  ].sort((a, b) => b.money - a.money);
  const total = before.reduce((sum, { value }) => sum + value, 0);
  const shown = (trade: (typeof trades)[number]): Trade => ({
    name: trade.name,
    isWhole: trade.isWhole,
  });
  const first = trades[0];
  const last = trades[trades.length - 1];

  return {
    net: Number(
      (
        (trades.reduce((sum, { money }) => sum + money, 0) / total) *
        100
      ).toFixed(1),
    ),
    bought: first.money > 0 ? shown(first) : null,
    sold: last.money < 0 ? shown(last) : null,
  };
};
