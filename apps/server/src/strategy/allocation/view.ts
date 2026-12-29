import { allocateDAA } from '#strategy/allocation/daa';
import { allocateGTAA } from '#strategy/allocation/gtaa';
import { allocateHAA } from '#strategy/allocation/haa';
import { findGroup } from '#strategy/allocation/select';
import { allocateVAA } from '#strategy/allocation/vaa';
import { baseDate } from '#strategy/report/message';
import type {
  AllocationMode,
  AllocationView,
  CanaryView,
  HoldingView,
  MomentumScoreSummary,
  Strategy,
  TickerSummary,
} from '#strategy/strategy.types';
import { describeTicker } from '#strategy/tickers';

const toCanary = (
  { name, momentumScore }: TickerSummary,
  favorable: boolean,
): CanaryView => ({
  name,
  description: describeTicker(name),
  momentumScore,
  favorable,
});

const toHolding = (
  { name, ratio }: { name: string; ratio: number },
  defenseRatio: number,
): HoldingView => ({
  name,
  description: describeTicker(name),
  ratio,
  defenseRatio,
});

type Parts = Pick<AllocationView, 'mode' | 'canary' | 'holdings'>;

// VAA has no canary group: its offense assets play that role, and one Minus
// among them sends the whole buy to defense
const vaaParts = (summary: MomentumScoreSummary[]): Parts => {
  const vaa = allocateVAA(summary);

  return {
    mode: vaa.isDefensive ? 'defense' : 'offense',
    canary: findGroup(summary, 'offense').map((ticker) =>
      toCanary(ticker, ticker.momentumScore >= 0),
    ),
    holdings: [
      toHolding(
        { name: vaa.selectedTicker.name, ratio: 100 },
        vaa.isDefensive ? 100 : 0,
      ),
    ],
  };
};

const daaParts = (summary: MomentumScoreSummary[]): Parts => {
  const daa = allocateDAA(summary);
  const mode: AllocationMode =
    daa.offenseRatio === 100
      ? 'offense'
      : daa.offenseRatio === 0
        ? 'defense'
        : 'mixed';

  return {
    mode,
    canary: findGroup(summary, 'canary').map((ticker) =>
      toCanary(ticker, ticker.momentumScore > 0),
    ),
    // Offense tickers come first; the same ticker may follow as defense
    holdings: daa.allocations.map((holding, i) =>
      toHolding(holding, i < daa.offenseTickers.length ? 0 : holding.ratio),
    ),
  };
};

const haaParts = (summary: MomentumScoreSummary[]): Parts => {
  const haa = allocateHAA(summary);
  const mode: AllocationMode = haa.isDefensive
    ? 'defense'
    : haa.replacedCount > 0
      ? 'mixed'
      : 'offense';

  return {
    mode,
    canary: [toCanary(haa.canary, !haa.isDefensive)],
    holdings: haa.allocations.map((holding) =>
      toHolding(
        holding,
        holding.name === haa.cashTicker.name ? haa.cashRatio : 0,
      ),
    ),
  };
};

// GTAA has no canary: each asset is judged on its own
const gtaaParts = (summary: MomentumScoreSummary[]): Parts => {
  const gtaa = allocateGTAA(summary);
  const mode: AllocationMode =
    gtaa.replacedCount === 0
      ? 'offense'
      : gtaa.keptTickers.length === 0
        ? 'defense'
        : 'mixed';

  return {
    mode,
    canary: [],
    holdings: gtaa.allocations.map((holding) =>
      toHolding(
        holding,
        holding.name === gtaa.cashTicker.name ? holding.ratio : 0,
      ),
    ),
  };
};

const partsTable: Record<Strategy, (summary: MomentumScoreSummary[]) => Parts> =
  { VAA: vaaParts, DAA: daaParts, HAA: haaParts, GTAA: gtaaParts };

// The same allocation the text report states, as data. Ratios are the
// report's own, so DAA's six 16.67% picks sum to 100.02
export const toAllocationView = (
  strategy: Strategy,
  summary: MomentumScoreSummary[],
): AllocationView => ({
  strategy,
  baseDate: baseDate(summary) ?? null,
  ...partsTable[strategy](summary),
});
