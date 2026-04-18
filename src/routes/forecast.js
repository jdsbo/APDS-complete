// ─── Forecast Routes ─────────────────────────────────────────────────────────
// Two endpoints:
//   GET /api/forecast/:portfolioId        (FCST-01 — portfolio holdings → forecast)
//   GET /api/forecast/persona/:personaId  (FCST-02 — persona allocation → forecast)
//
// Query params validated by forecastQuerySchema:
//   horizon=1y|5y|10y|20y (required)
//   seed=<int> (optional — deterministic tests)
//   runs=<int 100..2000> (optional — defaults to env.SIMULATION_RUNS)
//
// Rate limiting: all routes in this router share forecastLimiter (20 req/min per IP).
// Monte Carlo is CPU-bound; the limiter protects event-loop throughput.
//
// B-4 NOTE: All forecasts run NORMALIZED with startValue=1. The response payload
// always returns startValue===1; the frontend multiplies bands by the actual capital
// for display. Rationale: portfolios in data/portfolios.json have only {ticker, weight}
// without explicit capital, and persona.capital varies (1M..2.4B) — normalizing keeps
// the payload compact and lets the UI decide what to show.
//
// W-5 NOTE: PRESET_HOLDINGS.retail is 100% CASH (see constants.js). Forecasting that
// would produce a flat line — bad UX. runForecastFor checks for all-CASH or undefined
// preset holdings and falls back to holdingsFromDeployConfig(persona.deployConfig).
//
// B-5 NOTE: Historical data cache is gated by env.HISTORICAL_CACHE_TTL_MS
// (the env name used across env.js and this route — renamed per revision B-5).

import { Router } from 'express';
import { forecastLimiter } from '../middleware/rateLimiter.js';
import { forecastQuerySchema, HORIZON_CONFIG } from '../schemas/forecastSchema.js';
import { getHistoricalReturns } from '../services/historicalCache.js';
import { runMonteCarlo } from '../services/forecastService.js';
import { getPortfolio } from '../services/portfolioStore.js';
import { resolvePersona } from '../services/personaResolver.js';
import { PRESET_HOLDINGS } from '../config/constants.js';
import { NotFoundError, ValidationError } from '../errors/AppError.js';
import { parseOrThrow } from './helpers.js';
import { validateEnv } from '../config/env.js';

const router = Router();

// Apply forecastLimiter to every route in this sub-router (INF-04)
router.use(forecastLimiter);

const DISCLAIMER =
  'Past performance does not guarantee future results. This is a simulation based on historical data and is not investment advice.';

// B-4: All forecasts use a normalized base of 1. Per revision B-4 there is no
// start-value helper — the frontend multiplies bands by persona/portfolio capital.
const NORMALIZED_START_VALUE = 1;

/**
 * Derive a synthetic holdings array from a persona's deployConfig targets.
 * Used as the W-5 fallback when a persona has no preset holdings or the preset is all-CASH.
 *
 * @param {{equityTarget?:number, bondTarget?:number, goldTarget?:number, cashTarget?:number, intlTarget?:number}} deployConfig
 * @returns {Array<{ticker: string, weight: number}>}
 */
function holdingsFromDeployConfig(deployConfig) {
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
 */
function isAllCash(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return true;
  return holdings.every(h => h.ticker === 'CASH' || h.weight === 0);
}

async function runForecastFor(holdings, { horizon, seed, runs, envConfig }) {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    throw new ValidationError('Holdings must be non-empty');
  }
  const horizonCfg = HORIZON_CONFIG[horizon];
  if (!horizonCfg) {
    throw new ValidationError(`Unknown horizon: ${horizon}`);
  }

  const effectiveRuns = runs ?? envConfig.SIMULATION_RUNS;
  const riskyTickers = [
    ...new Set(holdings.filter(h => h.ticker !== 'CASH').map(h => h.ticker)),
  ];

  if (riskyTickers.length === 0) {
    // All-cash — flat bands at NORMALIZED_START_VALUE
    const flat = new Array(horizonCfg.steps + 1).fill(NORMALIZED_START_VALUE);
    return {
      bands: { p10: flat, p50: flat, p90: flat },
      successRate: 1.0,
      runs: effectiveRuns,
      steps: horizonCfg.steps,
    };
  }

  // B-5: historical cache gated by HISTORICAL_CACHE_TTL_MS
  const historicalReturns = await getHistoricalReturns(riskyTickers, {
    ttlMs: envConfig.HISTORICAL_CACHE_TTL_MS,
  });

  return runMonteCarlo({
    startValue: NORMALIZED_START_VALUE, // B-4: always 1
    holdings,
    steps: horizonCfg.steps,
    runs: effectiveRuns,
    historicalReturns,
    seed,
  });
}

// ─── GET /api/forecast/persona/:personaId?horizon=... (FCST-02) ─────────────
// NOTE: register /persona/:personaId BEFORE /:portfolioId so Express doesn't
// dispatch "persona" as a portfolioId.
router.get('/persona/:personaId', async (req, res, next) => {
  try {
    const { horizon, seed, runs } = parseOrThrow(forecastQuerySchema, req.query);
    const persona = await resolvePersona(req.params.personaId);

    // W-5: If preset holdings are all-CASH (retail) OR undefined (custom personas),
    // derive holdings from deployConfig so the forecast is not flat.
    const preset = PRESET_HOLDINGS[persona.id];
    let holdings;
    let holdingsSource;
    if (preset && !isAllCash(preset)) {
      holdings = preset;
      holdingsSource = 'preset_holdings';
    } else {
      holdings = holdingsFromDeployConfig(persona.deployConfig);
      holdingsSource = 'deploy_config_fallback';
    }

    const envConfig = validateEnv();
    const sim = await runForecastFor(holdings, { horizon, seed, runs, envConfig });

    res.json({
      source: 'persona',
      personaId: persona.id,
      isPreset: Boolean(PRESET_HOLDINGS[persona.id]),
      holdingsSource, // W-5 observability
      horizon,
      runs: sim.runs,
      steps: sim.steps,
      startValue: NORMALIZED_START_VALUE, // B-4
      capital: persona.capital, // B-4: exposed so frontend can scale bands for display
      bands: sim.bands,
      successRate: sim.successRate,
      disclaimer: DISCLAIMER,
      fetchedAt: new Date().toISOString(),
      seed: seed ?? null,
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/forecast/:portfolioId?horizon=1y|5y|10y|20y  (FCST-01) ─────────
router.get('/:portfolioId', async (req, res, next) => {
  try {
    const { horizon, seed, runs } = parseOrThrow(forecastQuerySchema, req.query);
    const portfolio = await getPortfolio(req.params.portfolioId);
    if (!portfolio) {
      throw new NotFoundError(`Portfolio ${req.params.portfolioId} not found`);
    }

    const envConfig = validateEnv();
    const sim = await runForecastFor(portfolio.holdings, { horizon, seed, runs, envConfig });

    res.json({
      source: 'portfolio',
      portfolioId: portfolio.id,
      horizon,
      runs: sim.runs,
      steps: sim.steps,
      startValue: NORMALIZED_START_VALUE, // B-4
      bands: sim.bands,
      successRate: sim.successRate,
      disclaimer: DISCLAIMER,
      fetchedAt: new Date().toISOString(),
      seed: seed ?? null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
