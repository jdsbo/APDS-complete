// ─── Forecast Service ────────────────────────────────────────────────────────
// Pure Monte Carlo simulation engine.
//
// Method: bootstrap joint-day sampling. For each simulation step, ONE historical
// trading day is sampled uniformly at random (with replacement); every risky
// ticker uses its return from that SAME day. This preserves empirical cross-asset
// correlation (P-MC-3) and keeps real crash days in the sample pool (P-MC-2).
//
// Determinism: a seeded Mulberry32 PRNG provides reproducible results when the
// caller passes `seed`. Omitting `seed` uses Date.now() (production default).
//
// Normalization (B-4): callers should pass `startValue: 1`. The routing layer
// multiplies bands by actual persona/portfolio capital for display.
//
// This module is value-agnostic: it NEVER calls Yahoo Finance. Historical returns
// are pre-fetched and cached upstream by historicalCache.js (P-MC-4).

import { ValidationError } from '../errors/AppError.js';

/**
 * Mulberry32 — small, fast, well-distributed 32-bit PRNG.
 * Deterministic given the same seed.
 *
 * @param {number} seed - unsigned 32-bit integer seed
 * @returns {() => number} function returning a uniform random in [0, 1)
 */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Extract percentile bands from an array of simulated paths.
 * Uses the floor-rank method: rank = floor((p/100) * (N-1)) on the sorted slice.
 *
 * @param {number[][]} paths - N simulations × (steps+1) values
 * @param {number[]} percentiles - e.g. [10, 50, 90]
 * @returns {Record<string, number[]>} - keyed by the stringified percentile
 */
export function computePercentileBands(paths, percentiles) {
  if (!paths.length) return {};
  const steps = paths[0].length;
  const bands = {};
  for (const p of percentiles) {
    bands[String(p)] = new Array(steps);
  }
  for (let t = 0; t < steps; t++) {
    const slice = paths.map(path => path[t]).sort((a, b) => a - b);
    for (const p of percentiles) {
      const rank = Math.max(
        0,
        Math.min(slice.length - 1, Math.floor((p / 100) * (slice.length - 1))),
      );
      bands[String(p)][t] = slice[rank];
    }
  }
  return bands;
}

/**
 * Run Monte Carlo simulation using bootstrap joint-day sampling.
 *
 * @param {Object} params
 * @param {number} params.startValue - initial portfolio value (callers pass 1 per B-4)
 * @param {Array<{ticker: string, weight: number}>} params.holdings -
 *   weights should sum to 1.0 (±0.01); 'CASH' is a recognized ticker contributing 0 return
 * @param {number} params.steps - simulation time steps (e.g., 60 for 5y monthly, 252 for 1y daily)
 * @param {number} params.runs - number of simulation paths (e.g., 1000)
 * @param {Record<string, number[]>} params.historicalReturns - per-ticker log-return arrays
 * @param {number} [params.seed] - PRNG seed; defaults to Date.now() if omitted
 * @returns {{ bands: {p10: number[], p50: number[], p90: number[]}, successRate: number, runs: number, steps: number }}
 */
export function runMonteCarlo({ startValue, holdings, steps, runs, historicalReturns, seed }) {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    throw new ValidationError('holdings must be a non-empty array');
  }
  if (!Number.isFinite(startValue) || startValue <= 0) {
    throw new ValidationError('startValue must be a positive number');
  }
  if (!Number.isInteger(steps) || steps < 1) {
    throw new ValidationError('steps must be a positive integer');
  }
  if (!Number.isInteger(runs) || runs < 1) {
    throw new ValidationError('runs must be a positive integer');
  }

  // CASH contributes 0 log-return (value-preserving, no lookup needed)
  const riskyHoldings = holdings.filter(h => h.ticker !== 'CASH');

  // Validate every risky ticker has historical data
  for (const h of riskyHoldings) {
    const hist = historicalReturns?.[h.ticker];
    if (!Array.isArray(hist) || hist.length === 0) {
      throw new ValidationError(`No historical returns available for ticker ${h.ticker}`);
    }
  }

  // Handle all-CASH edge case — every path is flat at startValue.
  if (riskyHoldings.length === 0) {
    const flat = new Array(steps + 1).fill(startValue);
    return {
      bands: { p10: flat, p50: flat, p90: flat },
      successRate: 1.0,
      runs,
      steps,
    };
  }

  // Joint-day sampling requires every risky ticker has a return on the sampled day;
  // use the minimum series length as the common sampling pool.
  const histLength = Math.min(...riskyHoldings.map(h => historicalReturns[h.ticker].length));
  if (histLength < 50) {
    throw new ValidationError(`Insufficient historical data (only ${histLength} days)`);
  }

  const rng = mulberry32(seed ?? (Date.now() >>> 0));
  const paths = new Array(runs);

  for (let r = 0; r < runs; r++) {
    const path = new Float64Array(steps + 1);
    path[0] = startValue;
    let value = startValue;

    for (let t = 0; t < steps; t++) {
      // Sample ONE historical day for ALL risky holdings → preserves correlation + fat tails
      const day = Math.floor(rng() * histLength);

      // Weighted log-return contribution across risky holdings; CASH weight contributes 0
      let portfolioLogReturn = 0;
      for (const h of riskyHoldings) {
        const r_i = historicalReturns[h.ticker][day] ?? 0;
        portfolioLogReturn += h.weight * r_i;
      }

      value = value * Math.exp(portfolioLogReturn);
      path[t + 1] = value;
    }

    paths[r] = Array.from(path);
  }

  const bands = computePercentileBands(paths, [10, 50, 90]);
  const finalValues = paths.map(p => p[p.length - 1]);
  const successRate = finalValues.filter(v => v > startValue).length / finalValues.length;

  return {
    bands: { p10: bands['10'], p50: bands['50'], p90: bands['90'] },
    successRate,
    runs,
    steps,
  };
}
