export function computeStressScore(quotes) {
  const vix = quotes['^VIX']?.price ?? 20;
  const spyChg = quotes['SPY']?.changePercent ?? 0;
  const hygChg = quotes['HYG']?.changePercent ?? 0;
  const gldChg = quotes['GLD']?.changePercent ?? 0;

  const vixScore  = Math.min(50, Math.max(0, ((vix - 12) / 28) * 50));
  const spyScore  = Math.min(25, Math.max(0, -spyChg * 5));
  const credScore = Math.min(15, Math.max(0, -hygChg * 8));
  const gldScore  = Math.min(10, Math.max(0, gldChg * 2));

  return Math.round(Math.min(100, vixScore + spyScore + credScore + gldScore));
}

export function computeRegime(score) {
  if (score < 20) return 'Trending Calm';
  if (score < 40) return 'Late Compression';
  if (score < 60) return 'Active Deterioration';
  if (score < 80) return 'Dislocation';
  return 'Crisis';
}

export function computeActionTier(score) {
  if (score < 25) return 'Monitor';
  if (score < 45) return 'Prepare';
  if (score < 65) return 'Hedge';
  if (score < 80) return 'De-risk';
  return 'Hold for Recovery';
}

export function computeSentiment(score, spyChg) {
  if (score > 60 || spyChg < -1) return 'BEARISH';
  if (score < 25 && spyChg > 0.5) return 'BULLISH';
  return 'NEUTRAL';
}

export function computeVelocity(score) {
  if (score > 45) return 'Rising';
  if (score > 30) return 'Stable';
  return 'Falling';
}

export function buildSignals(quotes) {
  const vix = quotes['^VIX']?.price ?? 20;
  const vixChg = quotes['^VIX']?.changePercent ?? 0;
  const spyChg = quotes['SPY']?.changePercent ?? 0;
  const hygChg = quotes['HYG']?.changePercent ?? 0;
  const gldChg = quotes['GLD']?.changePercent ?? 0;

  return [
    {
      name: 'Volatility Surface', shortName: 'Vol',
      score: Math.min(100, Math.round(((vix - 12) / 28) * 100)),
      change: Math.round(vixChg * 2),
      description: `VIX at ${vix.toFixed(1)} — ${vix > 25 ? 'term structure inverted, elevated tail risk' : 'within normal range'}`,
      subSignals: [
        { name: 'VIX Level',      value: Math.min(100, Math.round(vix * 2)),                   change: Math.round(vixChg) },
        { name: 'VIX Z-Score',    value: Math.min(100, Math.round((vix - 15) / 10 * 50 + 50)), change: Math.round(vixChg * 0.5) },
        { name: 'Term Structure', value: vix > 25 ? 95 : 45,                                   change: vix > 25 ? 6 : 1 },
        { name: 'Vol-of-Vol',     value: Math.round(vix * 1.2),                                change: 0 },
      ],
    },
    {
      name: 'Macro Flow', shortName: 'Macro',
      score: Math.round(Math.min(100, Math.max(0, gldChg * 8 + 20))),
      change: Math.round(gldChg * 2),
      description: `Gold ${gldChg >= 0 ? '+' : ''}${gldChg.toFixed(1)}% — ${gldChg > 2 ? 'safe-haven flows elevated, real rate stress building' : 'macro flows stable'}`,
      subSignals: [
        { name: 'Gold Fear Signal',  value: Math.min(100, Math.round(gldChg * 12 + 20)), change: Math.round(gldChg * 2) },
        { name: 'Real Rate Mom',     value: 21, change: 0 },
        { name: 'Commodity Demand',  value: 18, change: 3 },
        { name: 'GDP Stress',        value: 26, change: 0 },
      ],
    },
    {
      name: 'Credit & Funding', shortName: 'Credit',
      score: Math.round(Math.min(100, Math.max(0, -hygChg * 15 + 20))),
      change: Math.round(-hygChg * 2),
      description: `HYG ${hygChg >= 0 ? '+' : ''}${hygChg.toFixed(2)}% — ${hygChg < -0.3 ? 'spreads widening, credit stress building' : 'credit markets stable'}`,
      subSignals: [
        { name: 'HYG Spread',          value: Math.min(100, Math.round(-hygChg * 20 + 15)), change: Math.round(-hygChg * 3) },
        { name: 'Credit Default Swap', value: 18, change: 1 },
        { name: 'FX Stress',           value: 12, change: 0 },
        { name: 'Repo Rate',           value: 8,  change: 0 },
      ],
    },
    {
      name: 'Market Microstructure', shortName: 'Micro',
      score: Math.round(Math.min(100, Math.max(0, -spyChg * 8 + 25))),
      change: Math.round(-spyChg * 1.5),
      description: `SPY ${spyChg >= 0 ? '+' : ''}${spyChg.toFixed(1)}% — ${spyChg < -1 ? 'breadth deteriorating, sector rotation accelerating' : 'market structure healthy'}`,
      subSignals: [
        { name: 'Breadth Decay',       value: Math.min(100, Math.round(-spyChg * 12 + 20)), change: Math.round(-spyChg * 2) },
        { name: 'Sector Rotation Vel', value: 14, change: 1 },
        { name: 'LC/SC Divergence',    value: 2,  change: 0 },
        { name: 'A/D Line Slope',      value: Math.round(-spyChg * 8 + 20),                 change: Math.round(-spyChg * 2) },
      ],
    },
    {
      name: 'Positioning & Behavior', shortName: 'Position',
      score: Math.round(Math.min(100, Math.max(0, vix * 1.2 + spyChg * -3))),
      change: Math.round(vixChg),
      description: `Sentiment ${vix > 25 ? 'bearish — retail panic building, gamma exposure elevated' : 'neutral — positioning balanced'}`,
      subSignals: [
        { name: 'Market Sentiment', value: Math.min(100, Math.round(vix * 2.5)), change: 0 },
        { name: 'Gamma Exposure',   value: Math.round(vix * 1.2),               change: Math.round(vixChg * 2) },
        { name: 'CTA Flow Proxy',   value: 27, change: 3 },
        { name: 'Retail Panic',     value: Math.round(vix * 0.5),               change: Math.round(vixChg) },
      ],
    },
  ];
}

export function buildTransitions(score) {
  if (score < 25) return [
    { to: 'Trending Calm',        probability: 45 },
    { to: 'Active Deterioration', probability: 15 },
    { to: 'Dislocation',          probability: 4 },
  ];
  if (score < 45) return [
    { to: 'Trending Calm',        probability: 25 },
    { to: 'Active Deterioration', probability: 25 },
    { to: 'Dislocation',          probability: 8 },
  ];
  if (score < 65) return [
    { to: 'Trending Calm',        probability: 15 },
    { to: 'Active Deterioration', probability: 35 },
    { to: 'Dislocation',          probability: 18 },
  ];
  return [
    { to: 'Trending Calm',        probability: 8 },
    { to: 'Active Deterioration', probability: 40 },
    { to: 'Dislocation',          probability: 30 },
  ];
}

export function buildSeverity(score) {
  return {
    mild:     Math.round(Math.max(5,  40 - score * 0.2)),
    moderate: Math.round(Math.max(5,  30 + score * 0.1)),
    sharp:    Math.round(Math.max(5,  20 + score * 0.15)),
    severe:   Math.round(Math.max(2,  10 + score * 0.05)),
  };
}

export function buildRecovery(score) {
  return {
    estimatedDays: Math.round(Math.max(3, (score - 20) * 1.5)),
    pace: score > 55 ? 'Slow' : score > 35 ? 'Moderate' : 'Fast',
    confidenceLevel: Math.round(Math.max(40, 85 - score * 0.3)),
  };
}

export function buildHistory(currentScore) {
  const now = Date.now();
  const history = [];
  let val = Math.max(10, currentScore - 15 + Math.random() * 5);
  for (let i = 29; i >= 0; i--) {
    val = Math.min(100, Math.max(5, val + (Math.random() - 0.45) * 4));
    history.push({
      date: new Date(now - i * 86400000).toISOString().slice(0, 10),
      score: Math.round(val),
    });
  }
  history[history.length - 1].score = currentScore;
  return history;
}

export function buildAnalogs() {
  return [
    { date: 'Dec 2018', description: 'Fed tightening + trade war fears — VIX spiked to 36, SPY fell 19.8%', similarity: 78, maxDrawdown: 19.8, outcome: 'New ATH within 6 months after Fed pivot', recoveryDays: 120 },
    { date: 'Aug 2015', description: 'China devaluation shock — rapid VIX spike, credit spread widening',   similarity: 62, maxDrawdown: 12.4, outcome: 'Stabilized in ~2 months, new highs within 6 months', recoveryDays: 65 },
    { date: 'Oct 2023', description: 'Rate spike + geopolitical risk — 10y yield hit 5%, gold surged',      similarity: 55, maxDrawdown: 10.9, outcome: 'Recovered in 6 weeks as rates fell back to 4.5%', recoveryDays: 42 },
    { date: 'Sep 2022', description: 'Peak inflation + aggressive Fed — bear market, SPY -25% YTD',         similarity: 44, maxDrawdown: 25.4, outcome: 'Bottomed Oct 2022, full recovery took ~14 months', recoveryDays: 420 },
  ].sort((a, b) => b.similarity - a.similarity);
}

export function buildTopFactors(quotes) {
  const vix = quotes['^VIX']?.price ?? 20;
  const vixChg = quotes['^VIX']?.changePercent ?? 0;
  const spyChg = quotes['SPY']?.changePercent ?? 0;
  const hygChg = quotes['HYG']?.changePercent ?? 0;
  const gldChg = quotes['GLD']?.changePercent ?? 0;

  return [
    `VIX at ${vix.toFixed(1)}, ${vixChg >= 0 ? 'up' : 'down'} ${Math.abs(vixChg).toFixed(1)}% today — ${vix > 25 ? 'elevated fear' : 'moderate volatility'}`,
    `SPY ${spyChg >= 0 ? '+' : ''}${spyChg.toFixed(1)}% — ${spyChg < -1.5 ? 'correction territory' : spyChg < -0.5 ? 'mild pressure' : 'holding steady'}`,
    `Credit stress: HYG ${hygChg >= 0 ? '+' : ''}${hygChg.toFixed(2)}%${hygChg < -0.3 ? ', spreads widening' : ', stable'}`,
    `Gold ${gldChg >= 0 ? '+' : ''}${gldChg.toFixed(1)}% today — ${gldChg > 3 ? 'massive defensive flows' : gldChg > 1 ? 'safe-haven demand building' : 'steady'}`,
  ];
}
