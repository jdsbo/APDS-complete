import { getQuotes } from './marketData.js';
import {
  computeStressScore, computeRegime, computeActionTier, computeSentiment,
  computeVelocity, buildSignals, buildTransitions, buildSeverity,
  buildRecovery, buildHistory, buildAnalogs, buildTopFactors,
} from './stressEngine.js';
import { buildInsights } from './insights.js';
import { holdingsFromDeployConfig } from './holdingsDerivation.js';
import { PERSONAS, PRESET_HOLDINGS } from '../config/constants.js';

export async function buildReport(personaId = 'retail', overridePersona = null) {
  const { quotes, isLive, cacheAge, dataSource, warnings } = await getQuotes();
  const score = computeStressScore(quotes);
  const velocity = computeVelocity(score);
  const velocityNum = Math.round(Math.random() * 20 + 5);
  const spyChg = quotes['SPY']?.changePercent ?? 0;

  const tickers = [
    { symbol: 'SPY', label: 'SPY', price: quotes['SPY']?.price ?? 0, changePercent: spyChg },
    { symbol: 'QQQ', label: 'QQQ', price: quotes['QQQ']?.price ?? 0, changePercent: quotes['QQQ']?.changePercent ?? 0 },
    { symbol: '^VIX', label: 'VIX', price: quotes['^VIX']?.price ?? 0, changePercent: quotes['^VIX']?.changePercent ?? 0 },
    { symbol: 'HYG', label: 'HYG', price: quotes['HYG']?.price ?? 0, changePercent: quotes['HYG']?.changePercent ?? 0 },
    { symbol: 'GLD', label: 'GLD', price: quotes['GLD']?.price ?? 0, changePercent: quotes['GLD']?.changePercent ?? 0 },
  ];

  // PHLD-03 / DEBT-02 3-step precedence for holdings (closes INT-MED-1):
  //   1. overridePersona.holdings (explicit custom allocation when set)
  //   2. PRESET_HOLDINGS[personaId] — preset IDs only (retail/blackrock/jpm)
  //   3. holdingsFromDeployConfig(persona.deployConfig) — deployConfig fallback
  // Deliberately NO silent `?? PRESET_HOLDINGS.retail` for unknown IDs — the route
  // layer rejects unknown persona IDs with 404 via resolvePersona, so the fallback
  // chain never needs a sink for that case.
  const resolvedPersona = overridePersona ?? PERSONAS[personaId] ?? null;
  let holdings;
  let holdingsSource;
  if (resolvedPersona && Array.isArray(resolvedPersona.holdings) && resolvedPersona.holdings.length > 0) {
    holdings = resolvedPersona.holdings;
    holdingsSource = 'persona_holdings';
  } else if (personaId in PERSONAS && PRESET_HOLDINGS[personaId]) {
    holdings = PRESET_HOLDINGS[personaId];
    holdingsSource = 'preset_holdings';
  } else if (resolvedPersona?.deployConfig) {
    holdings = holdingsFromDeployConfig(resolvedPersona.deployConfig);
    holdingsSource = 'deploy_config_fallback';
  } else {
    // Defensive fallback: no resolvedPersona + non-preset ID.
    // resolvePersona in reports.js rejects unknown IDs with 404, so this branch
    // should be unreachable in production. Keep an empty array to avoid crashing
    // the report shape during any unit test that bypasses the route.
    holdings = [];
    holdingsSource = 'deploy_config_fallback';
  }

  return {
    timestamp: new Date().toISOString(),
    persona: overridePersona ?? PERSONAS[personaId],

    stressScore: {
      score,
      trend: velocity,
      day5:  Math.min(100, score + Math.round(Math.random() * 6 - 3) + 5),
      day10: Math.min(100, score + Math.round(Math.random() * 8 - 4) + 8),
      day20: Math.min(100, score + Math.round(Math.random() * 6 - 3) + 6),
    },

    regime: computeRegime(score),
    velocity,
    velocityReading: `${velocity} (+${velocityNum})`,
    actionTier: computeActionTier(score),

    topFactors: buildTopFactors(quotes),
    portfolioImpact: parseFloat(-(score / 10).toFixed(1)),

    severity: buildSeverity(score),
    regimeTransitions: buildTransitions(score),

    tickers,
    marketData: {
      quotes,
      sentiment: computeSentiment(score, spyChg),
    },

    signals: buildSignals(quotes),
    historicalAnalogs: buildAnalogs(),
    stressHistory: buildHistory(score),
    recovery: buildRecovery(score),

    holdings,
    holdingsSource,
    insights: buildInsights(),

    dataQuality: { isLive, cacheAge, dataSource, warnings },
  };
}
