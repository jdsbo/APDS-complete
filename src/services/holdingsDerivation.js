// ─── Holdings Derivation ──────────────────────────────────────────────────────
// Shared helpers for deriving portfolio holdings from a persona's deployConfig
// targets. Used by BOTH src/routes/forecast.js and src/services/reportBuilder.js
// to implement the DEBT-02 / PHLD-02 / PHLD-03 3-step precedence chain.
//
// Extracted in Phase 9 per 09-RESEARCH.md Open Question 3: keeping this in a
// shared module prevents drift between the forecast and report holdings paths.

import { ValidationError } from '../errors/AppError.js';

/**
 * Derive a synthetic holdings array from a persona's deployConfig targets.
 * Used as the W-5 fallback when a persona has no explicit holdings AND no
 * non-all-CASH preset holdings.
 *
 * @param {{equityTarget?:number, bondTarget?:number, goldTarget?:number, cashTarget?:number, intlTarget?:number}} deployConfig
 * @returns {Array<{ticker: string, weight: number}>}
 * @throws {ValidationError} when all allocation targets are 0
 */
export function holdingsFromDeployConfig(deployConfig) {
  const {
    equityTarget = 0,
    bondTarget = 0,
    goldTarget = 0,
    cashTarget = 0,
    intlTarget = 0,
  } = deployConfig || {};
  const total = equityTarget + bondTarget + goldTarget + cashTarget + intlTarget;
  if (total === 0) {
    throw new ValidationError('Persona deployConfig has no allocation targets');
  }
  const holdings = [];
  if (equityTarget > 0) holdings.push({ ticker: 'SPY',  weight: equityTarget / total });
  if (bondTarget > 0)   holdings.push({ ticker: 'TLT',  weight: bondTarget   / total });
  if (goldTarget > 0)   holdings.push({ ticker: 'GLD',  weight: goldTarget   / total });
  if (cashTarget > 0)   holdings.push({ ticker: 'CASH', weight: cashTarget   / total });
  // VXUS (intl) isn't in our historical-cache set by default; fold intl into equity target
  // since treating it as SPY-correlated is a safer default than failing the simulation.
  if (intlTarget > 0)   holdings.push({ ticker: 'SPY',  weight: intlTarget   / total });
  // Collapse duplicate tickers from the intl → SPY fold
  const collapsed = [];
  for (const h of holdings) {
    const existing = collapsed.find(c => c.ticker === h.ticker);
    if (existing) existing.weight += h.weight;
    else collapsed.push({ ...h });
  }
  return collapsed;
}

/**
 * W-5: Check whether a holdings array is effectively all-cash.
 * If every non-zero weight is on the CASH ticker the forecast would be flat.
 *
 * @param {Array<{ticker: string, weight: number}>} holdings
 * @returns {boolean}
 */
export function isAllCash(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return true;
  return holdings.every(h => h.ticker === 'CASH' || h.weight === 0);
}
