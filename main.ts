// Driftline: a 48-bar momentum rider for the 24-hour cbBTC race.
//
// Idea, in one line: the dev window pays for catching the few real
// intraday drifts and sitting out the chop, so this bot only enters when
// the last 48 one-minute closes have drifted up hard, banks half the
// position at a fixed gain, and lets a trailing stop guard the rest.
//
// Why these numbers (found by offline replay of the frozen dev window
// and a second, different 24-hour window from the 4-hour race kit):
//   - a round trip costs about 40-45 bps here (4 bps fee + 2 bps modelled
//     slippage + pool impact on ~$0.6-1.4M depth), so scalping 10-20 bps
//     moves loses money on every trade; only drifts above ~50 bps are
//     worth chasing, and only a handful of them happen per day.
//   - fast signals (EMA cross, 12-24 bar momentum, RSI) all churned
//     40-70 trades and lost $30-130 on the dev window.
//   - 48-bar momentum above +0.50% with a 0.80% trailing stop made
//     +$19.43 (4 trades) on the dev window and +$11.60 (3 trades) on the
//     out-of-sample window; adding a half take-profit at +1.50% improved
//     both to +$22.89 / +$15.03 with max drawdown ~1%.
//
// Rules, all in exact bigint math (no floats, no clock, no randomness):
//   entry  - flat, cooled down, 48 closes of history, and the close is
//            more than 0.50% above the close 48 bars ago: buy (cash - $15).
//   bank   - once per position, when the close is 1.50% above the entry
//            cost basis: sell half the position.
//   trail  - when the close falls 0.80% below the highest close since
//            entry: sell everything.
//   rest   - after a full exit, sit out 30 bars before re-entering, so a
//            stop-out cannot re-buy the same falling drift next minute.
//
// The bot is long-only, sends at most one order per bar, and never spends
// its $15 reserve, so a buy is always well above the $100 minimum.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Bars of history the drift is measured over. */
const DRIFT_BARS = 48;
/** Entry when the close is this many bps above the close DRIFT_BARS ago. */
const DRIFT_BPS = 50n;
/** Bank half the position at this many bps above the entry cost basis. */
const BANK_BPS = 150n;
/** Exit everything this many bps below the peak close since entry. */
const TRAIL_BPS = 80n;
/** Bars to sit out after a full exit before the next entry. */
const REST_BARS = 30;
/** USDC raw units ($15) kept in cash, never spent. */
const RESERVE_RAW = 15_000_000n;
/** Max modelled move from the latest close an order tolerates. */
const MAX_SLIP_BPS = 150;

const BPS = 10_000n;

/** True when `now` sits at least `bps` above `ref` (all bigint, exact). */
function upAtLeast(now: bigint, ref: bigint, bps: bigint): boolean {
  return (now - ref) * BPS >= ref * bps;
}

/** True when `now` sits at least `bps` below `ref`. */
function downAtLeast(now: bigint, ref: bigint, bps: bigint): boolean {
  return (ref - now) * BPS >= ref * bps;
}

const closes: bigint[] = [];
let peakSinceEntry: bigint | null = null;
let bankedThisPosition = false;
let restLeft = 0;

function onBatch(state: BarsState, _batch: Batch): OrderInput[] {
  if (state.warmingUp) return [];
  const bar = state.latest.get(SYMBOL);
  if (bar === undefined) return [];
  const close = BigInt(bar.c);
  closes.push(close);

  const held = state.positions.get(SYMBOL);
  const qty = held?.qty ?? 0n;
  const minNotional = BigInt(state.hello.fees.min_notional_quote_units);

  if (qty === 0n) {
    peakSinceEntry = null;
    bankedThisPosition = false;
    if (restLeft > 0) {
      restLeft -= 1;
      return [];
    }
    if (closes.length <= DRIFT_BARS) return [];
    const back = closes[closes.length - 1 - DRIFT_BARS]!;
    if (!upAtLeast(close, back, DRIFT_BPS)) return [];
    const room = state.weightRoom(SYMBOL);
    let spend = state.cash - RESERVE_RAW;
    if (spend > room) spend = room;
    if (spend < minNotional) return [];
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: spend, max_slippage_bps: MAX_SLIP_BPS }];
  }

  // Holding: cost basis per unit, in raw price units (price_scale 5).
  // entry = cost * 10^(qty_scale + price_scale) / (qty * 10^quote_scale).
  const cost = held!.cost;
  const entry = (cost * 10_000_000n) / qty;
  if (peakSinceEntry === null || close > peakSinceEntry) peakSinceEntry = close;

  if (!bankedThisPosition && upAtLeast(close, entry, BANK_BPS)) {
    const half = qty / 2n;
    if (half > 0n && state.value(SYMBOL, half, close) >= minNotional) {
      bankedThisPosition = true;
      return [{ side: 'sell', symbol: SYMBOL, qty: half, max_slippage_bps: MAX_SLIP_BPS }];
    }
  }
  if (downAtLeast(close, peakSinceEntry, TRAIL_BPS)) {
    restLeft = REST_BARS;
    return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIP_BPS }];
  }
  return [];
}

await runBars({ onBatch });
