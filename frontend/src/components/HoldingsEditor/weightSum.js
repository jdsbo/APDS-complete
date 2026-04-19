/*
 * weightSum — shared pure utility for HoldingsEditor.
 *
 * Tolerance (0.01) matches backend schema src/schemas/holdingSchema.js
 * exactly so UI gating cannot pass a payload that server validation rejects.
 *
 * Consumers: HoldingsEditor (live readout + disabled-state), StepHoldings
 * (Next-button gating), SettingsTab Edit modal (Save-button gating).
 */

export const WEIGHT_SUM_TOLERANCE = 0.01;

/**
 * Sum the weights of a holdings array, coercing non-numeric weights to 0.
 *
 * @param {Array<{weight: number}>} holdings
 * @returns {number}
 */
export function computeWeightSum(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return 0;
  return holdings.reduce((sum, h) => {
    const n = Number(h?.weight);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
}

/**
 * Empty array is valid (triggers backend fallback chain).
 * Non-empty must sum to 1.0 ± WEIGHT_SUM_TOLERANCE.
 *
 * @param {Array<{weight: number}>} holdings
 * @returns {boolean}
 */
export function isWeightSumValid(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return true;
  // Add a tiny epsilon to absorb floating-point representation error at the
  // exact tolerance boundary (|0.99 - 1.0| = 0.010000000000000009 in IEEE-754).
  const EPSILON = 1e-9;
  return Math.abs(computeWeightSum(holdings) - 1.0) <= WEIGHT_SUM_TOLERANCE + EPSILON;
}
