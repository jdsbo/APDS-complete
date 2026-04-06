import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Market data via Perplexity Finance ──────────────────────────────────────

function callTool(sourceId, toolName, args) {
  const params = JSON.stringify({ source_id: sourceId, tool_name: toolName, arguments: args });
  const out = execSync(`external-tool call '${params}'`, { timeout: 15000 }).toString();
  return JSON.parse(out);
}

async function getQuotes() {
  const fallbacks = { SPY: 640, QQQ: 568, '^VIX': 29, HYG: 78.75, GLD: 416, TLT: 86, IWM: 195, SHY: 84 };
  const q = {};
  // Seed with fallbacks first
  for (const [k, v] of Object.entries(fallbacks)) {
    q[k] = { symbol: k, price: v, change: 0, changePercent: 0, prevClose: v };
  }
  try {
    const result = callTool('finance', 'finance_quotes', {
      ticker_symbols: ['SPY', 'QQQ', '^VIX', 'HYG', 'GLD', 'TLT', 'IWM', 'SHY'],
      fields: ['price', 'change', 'changesPercentage', 'previousClose'],
    });
    // Parse markdown table rows from content
    const content = result.content || '';
    const rows = content.match(/\| ([A-Z^]+) \|[^\n]+/g) || [];
    for (const row of rows) {
      const cells = row.split('|').map(c => c.trim()).filter(Boolean);
      // cells: [symbol, name, timestamp, fetched_at, market_status, price, change, changesPercentage, previousClose]
      if (cells.length >= 9) {
        const symbol = cells[0];
        const price = parseFloat(cells[5]);
        const change = parseFloat(cells[6]);
        const changePercent = parseFloat(cells[7]);
        const prevClose = parseFloat(cells[8]);
        if (!isNaN(price)) {
          q[symbol] = { symbol, price, change: isNaN(change) ? 0 : change,
            changePercent: isNaN(changePercent) ? 0 : changePercent,
            prevClose: isNaN(prevClose) ? price : prevClose };
        }
      }
    }
  } catch (err) {
    console.warn('Perplexity Finance fetch failed, using fallbacks:', err.message);
  }
  return q;
}

// ─── Score helpers ────────────────────────────────────────────────────────────

function stressScore(q) {
  const vix = q['^VIX']?.price ?? 20;
  const spyChg = q['SPY']?.changePercent ?? 0;
  const hygChg = q['HYG']?.changePercent ?? 0;
  const gldChg = q['GLD']?.changePercent ?? 0;
  const vixScore  = Math.min(50, Math.max(0, ((vix - 12) / 28) * 50));
  const spyScore  = Math.min(25, Math.max(0, -spyChg * 5));
  const credScore = Math.min(15, Math.max(0, -hygChg * 8));
  const gldScore  = Math.min(10, Math.max(0, gldChg * 2));
  return Math.round(Math.min(100, vixScore + spyScore + credScore + gldScore));
}

function regime(score) {
  if (score < 20) return 'Trending Calm';
  if (score < 40) return 'Late Compression';
  if (score < 60) return 'Active Deterioration';
  if (score < 80) return 'Dislocation';
  return 'Crisis';
}

function actionTier(score) {
  if (score < 25) return 'Monitor';
  if (score < 45) return 'Prepare';
  if (score < 65) return 'Hedge';
  if (score < 80) return 'De-risk';
  return 'Hold for Recovery';
}

function sentiment(score, spyChg) {
  if (score > 60 || spyChg < -1) return 'BEARISH';
  if (score < 25 && spyChg > 0.5) return 'BULLISH';
  return 'NEUTRAL';
}

// ─── Signals (array — items: { name, shortName, score, change, subScores }) ──

function buildSignals(q) {
  const vix = q['^VIX']?.price ?? 20;
  const vixChg = q['^VIX']?.changePercent ?? 0;
  const spyChg = q['SPY']?.changePercent ?? 0;
  const hygChg = q['HYG']?.changePercent ?? 0;
  const gldChg = q['GLD']?.changePercent ?? 0;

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
        { name: 'HYG Spread',         value: Math.min(100, Math.round(-hygChg * 20 + 15)), change: Math.round(-hygChg * 3) },
        { name: 'Credit Default Swap', value: 18, change: 1 },
        { name: 'FX Stress',          value: 12, change: 0 },
        { name: 'Repo Rate',          value: 8,  change: 0 },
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

// ─── Historical analogs (items: { date, description, similarity, maxDrawdown, resolution }) ─

function buildAnalogs(score) {
  return [
    { date: 'Dec 2018', description: 'Fed tightening + trade war fears — VIX spiked to 36, SPY fell 19.8%', similarity: 78, maxDrawdown: 19.8, outcome: 'New ATH within 6 months after Fed pivot', recoveryDays: 120 },
    { date: 'Aug 2015', description: 'China devaluation shock — rapid VIX spike, credit spread widening',   similarity: 62, maxDrawdown: 12.4, outcome: 'Stabilized in ~2 months, new highs within 6 months', recoveryDays: 65 },
    { date: 'Oct 2023', description: 'Rate spike + geopolitical risk — 10y yield hit 5%, gold surged',      similarity: 55, maxDrawdown: 10.9, outcome: 'Recovered in 6 weeks as rates fell back to 4.5%', recoveryDays: 42 },
    { date: 'Sep 2022', description: 'Peak inflation + aggressive Fed — bear market, SPY -25% YTD',         similarity: 44, maxDrawdown: 25.4, outcome: 'Bottomed Oct 2022, full recovery took ~14 months', recoveryDays: 420 },
  ].sort((a, b) => b.similarity - a.similarity);
}

// ─── Stress history (items: { date, score }) ─────────────────────────────────

function buildHistory(current) {
  const now = Date.now();
  const history = [];
  let val = Math.max(10, current - 15 + Math.random() * 5);
  for (let i = 29; i >= 0; i--) {
    val = Math.min(100, Math.max(5, val + (Math.random() - 0.45) * 4));
    history.push({
      date: new Date(now - i * 86400000).toISOString().slice(0, 10),
      score: Math.round(val),
    });
  }
  history[history.length - 1].score = current;
  return history;
}

// ─── Regime transitions (items: { to, probability }) ─────────────────────────

function buildTransitions(score) {
  // probability used as r.probability * 2 → percentage width, so 0–50 range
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

// ─── Holdings by persona ──────────────────────────────────────────────────────

function buildHoldings(persona) {
  // weight is 0–1, hedgeEfficiency is 0–1 (mapped to 0–100 via *100 in scatter)
  if (persona === 'blackrock') return [
    { ticker: 'SPY',  name: 'S&P 500 ETF',          weight: 0.35, drawdownBeta: 1.0,  hedgeEfficiency: 0.45 },
    { ticker: 'QQQ',  name: 'Nasdaq-100 ETF',        weight: 0.20, drawdownBeta: 1.4,  hedgeEfficiency: 0.32 },
    { ticker: 'TLT',  name: 'Long-Term Bonds',       weight: 0.15, drawdownBeta: -0.3, hedgeEfficiency: 0.82 },
    { ticker: 'GLD',  name: 'Gold ETF',              weight: 0.10, drawdownBeta: -0.1, hedgeEfficiency: 0.78 },
    { ticker: 'IWM',  name: 'Small Cap ETF',         weight: 0.10, drawdownBeta: 1.6,  hedgeEfficiency: 0.28 },
    { ticker: 'CASH', name: 'Cash & Money Market',   weight: 0.10, drawdownBeta: 0.0,  hedgeEfficiency: 1.0  },
  ];
  if (persona === 'jpm') return [
    { ticker: 'SPY',  name: 'S&P 500 ETF',           weight: 0.40, drawdownBeta: 1.0,  hedgeEfficiency: 0.45 },
    { ticker: 'VXUS', name: 'International ETF',     weight: 0.15, drawdownBeta: 1.1,  hedgeEfficiency: 0.40 },
    { ticker: 'TLT',  name: 'Long-Term Bonds',       weight: 0.20, drawdownBeta: -0.3, hedgeEfficiency: 0.82 },
    { ticker: 'GLD',  name: 'Gold ETF',              weight: 0.10, drawdownBeta: -0.1, hedgeEfficiency: 0.78 },
    { ticker: 'CASH', name: 'Cash & Money Market',   weight: 0.15, drawdownBeta: 0.0,  hedgeEfficiency: 1.0  },
  ];
  return [
    { ticker: 'CASH', name: 'Cash & Money Market', weight: 1.0, drawdownBeta: 0.0, hedgeEfficiency: 1.0 },
  ];
}

// ─── Insights ─────────────────────────────────────────────────────────────────

function buildInsights() {
  return [
    {
      id: 'helium-crisis', title: 'Helium Supply Crisis', category: 'Critical Resource', priority: 'critical',
      summary: 'Qatar shutdown + Strait of Hormuz closure = 30% of global supply offline. Essential for chips, MRI machines, rockets.',
      details: [
        { label: 'Supply offline', value: '~30% globally' },
        { label: 'Remaining inventory', value: '~6 months' },
        { label: 'Primary use', value: 'Semiconductors, MRI, Space' },
        { label: 'Qatar offline since', value: 'March 2026' },
      ],
      tickers: [
        { symbol: 'LIN', name: 'Linde plc', price: 491.52, changePct: -0.8, marketCap: '$228B', pe: '33.6x', yearReturn: '+8.2%' },
        { symbol: 'APD', name: 'Air Products', price: 278.40, changePct: -0.4, marketCap: '$62B', pe: '22.1x', yearReturn: '+5.1%' },
      ],
    },
    {
      id: 'uranium-squeeze', title: 'Uranium Supply Squeeze', category: 'Energy Transition', priority: 'high',
      summary: 'Nuclear renaissance meets structural underinvestment in mining. Governments + Big Tech building reactors, old contracts expiring.',
      details: [
        { label: 'Capacity goal (2050)', value: '400 GW (4x current)' },
        { label: 'Enrichment increase needed', value: '12x domestic' },
        { label: 'Mine ramp-up time', value: '5+ years' },
        { label: 'Russian ban effective', value: '2028' },
      ],
      tickers: [
        { symbol: 'CCJ', name: 'Cameco Corp', price: 104.17, changePct: -0.48, marketCap: '$45B', pe: '106x', yearReturn: '+22%' },
        { symbol: 'URA', name: 'Global X Uranium ETF', price: 29.84, changePct: -0.6, marketCap: '$3.1B', pe: 'N/A', yearReturn: '+18%' },
      ],
    },
    {
      id: 'rare-earth', title: 'Rare Earth Supply Bottleneck', category: 'Critical Materials', priority: 'high',
      summary: 'China restricts 7+ rare earth elements. Western supply chains scrambling for alternatives.',
      details: [
        { label: '2025 export decline', value: '-15.8% vs avg' },
        { label: 'Demand growth by 2050', value: '7-10x current' },
        { label: 'Alternative supply ETA', value: '2027+' },
        { label: 'Elements restricted', value: '7+ (April 2025)' },
      ],
      tickers: [
        { symbol: 'MP',   name: 'MP Materials', price: 51.84, changePct: 0.28, marketCap: '$9.2B', pe: 'N/A', yearReturn: '+34%' },
        { symbol: 'REMX', name: 'VanEck Rare Earth ETF', price: 58.20, changePct: 0.1, marketCap: '$0.8B', pe: 'N/A', yearReturn: '+19%' },
      ],
    },
    {
      id: 'copper-deficit', title: 'Structural Copper Deficit', category: 'Industrial Metals', priority: 'moderate',
      summary: 'EV transition requires 3-4x more copper than ICE. New mine lead times 7-10 years, ore grades declining.',
      details: [
        { label: 'EV copper intensity', value: '3-4x conventional' },
        { label: 'New mine lead time', value: '7-10 years' },
        { label: 'Price forecast', value: '$12,000+/ton' },
        { label: 'Ore grade decline', value: 'Accelerating globally' },
      ],
      tickers: [
        { symbol: 'COPX', name: 'Global X Copper Miners ETF', price: 71.33, changePct: 0.62, marketCap: '$3.2B', pe: 'N/A', yearReturn: '+28%' },
        { symbol: 'FCX',  name: 'Freeport-McMoRan', price: 44.81, changePct: 0.5, marketCap: '$64B', pe: '19.2x', yearReturn: '+12%' },
      ],
    },
  ];
}

// ─── Personas ─────────────────────────────────────────────────────────────────

const personas = {
  retail: {
    id: 'retail', name: 'Retail Investor', subtitle: '$1M to Invest',
    investorType: 'retail', capital: 1e6, capitalLabel: '$1M',
    riskTolerance: 'moderate',
    description: 'Individual investor with $1M in cash looking to build a diversified long-term portfolio. Focus on simplicity, low-cost ETFs, and phased entry to avoid timing risk.',
    deployConfig: { immediateDefensivePct: 25, initialEquityPct: 25, broadeningPct: 30, reservePct: 20,
      bondTarget: 15, goldTarget: 10, equityTarget: 50, cashTarget: 15, intlTarget: 10 },
  },
  blackrock: {
    id: 'blackrock', name: 'BlackRock', subtitle: 'Multi-Asset Institutional',
    investorType: 'institutional', capital: 24e8, capitalLabel: '$2.4B AUM',
    riskTolerance: 'conservative',
    description: 'BlackRock-style multi-asset institutional portfolio. Diversified across equity, fixed income, international, commodities, and alternatives. Emphasis on risk management, benchmark tracking, and capital preservation with measured exposure.',
    deployConfig: { immediateDefensivePct: 30, initialEquityPct: 25, broadeningPct: 25, reservePct: 20,
      bondTarget: 33, goldTarget: 5, equityTarget: 40, cashTarget: 12, intlTarget: 10 },
  },
  jpm: {
    id: 'jpm', name: 'JPMorgan', subtitle: 'Active Equity Growth',
    investorType: 'institutional', capital: 85e7, capitalLabel: '$850M AUM',
    riskTolerance: 'moderate',
    description: 'JPMorgan-style actively managed equity-heavy portfolio. Concentrated in large-cap US growth names with satellite positions in international, fixed income, and alternatives. Higher conviction, higher beta, seeking alpha through active selection.',
    deployConfig: { immediateDefensivePct: 20, initialEquityPct: 30, broadeningPct: 30, reservePct: 20,
      bondTarget: 15, goldTarget: 8, equityTarget: 55, cashTarget: 12, intlTarget: 10 },
  },
};

// ─── Report builder ───────────────────────────────────────────────────────────

async function buildReport(persona = 'retail') {
  const q = await getQuotes();
  const score = stressScore(q);
  const vix = q['^VIX']?.price ?? 20;
  const vixChg = q['^VIX']?.changePercent ?? 0;
  const spyChg = q['SPY']?.changePercent ?? 0;
  const spyPrice = q['SPY']?.price ?? 640;
  const hygChg = q['HYG']?.changePercent ?? 0;
  const gldChg = q['GLD']?.changePercent ?? 0;
  const gldPrice = q['GLD']?.price ?? 416;
  const tltPrice = q['TLT']?.price ?? 86;

  const tier = actionTier(score);
  const velocity = score > 45 ? 'Rising' : score > 30 ? 'Stable' : 'Falling';
  const velocityNum = Math.round(Math.random() * 20 + 5);
  const velocityReading = `${velocity} (+${velocityNum})`;

  // topFactors → plain strings
  const topFactors = [
    `VIX at ${vix.toFixed(1)}, ${vixChg >= 0 ? 'up' : 'down'} ${Math.abs(vixChg).toFixed(1)}% today — ${vix > 25 ? 'elevated fear' : 'moderate volatility'}`,
    `SPY ${spyChg >= 0 ? '+' : ''}${spyChg.toFixed(1)}% — ${spyChg < -1.5 ? 'correction territory' : spyChg < -0.5 ? 'mild pressure' : 'holding steady'}`,
    `Credit stress: HYG ${hygChg >= 0 ? '+' : ''}${hygChg.toFixed(2)}%${hygChg < -0.3 ? ', spreads widening' : ', stable'}`,
    `Gold ${gldChg >= 0 ? '+' : ''}${gldChg.toFixed(1)}% today — ${gldChg > 3 ? 'massive defensive flows' : gldChg > 1 ? 'safe-haven demand building' : 'steady'}`,
  ];

  // portfolioImpact → plain number (negative %)
  const portfolioImpact = parseFloat(-(score / 10).toFixed(1));

  // severity → { mild, moderate, sharp, severe } all numbers (% probability)
  const severity = {
    mild:     Math.round(Math.max(5,  40 - score * 0.2)),
    moderate: Math.round(Math.max(5,  30 + score * 0.1)),
    sharp:    Math.round(Math.max(5,  20 + score * 0.15)),
    severe:   Math.round(Math.max(2,  10 + score * 0.05)),
  };

  // recovery → { estimatedDays, pace, confidenceLevel }
  const recovery = {
    estimatedDays: Math.round(Math.max(3, (score - 20) * 1.5)),
    pace: score > 55 ? 'Slow' : score > 35 ? 'Moderate' : 'Fast',
    confidenceLevel: Math.round(Math.max(40, 85 - score * 0.3)),
  };

  // tickers (top bar) — array of objects with symbol, label, price, changePercent
  const tickers = [
    { symbol: 'SPY', label: 'SPY', price: q['SPY']?.price ?? 640, changePercent: spyChg },
    { symbol: 'QQQ', label: 'QQQ', price: q['QQQ']?.price ?? 568, changePercent: q['QQQ']?.changePercent ?? 0 },
    { symbol: '^VIX', label: 'VIX', price: vix, changePercent: vixChg },
    { symbol: 'HYG', label: 'HYG', price: q['HYG']?.price ?? 78.75, changePercent: hygChg },
    { symbol: 'GLD', label: 'GLD', price: gldPrice, changePercent: gldChg },
  ];

  return {
    timestamp: new Date().toISOString(),
    persona: personas[persona] ?? personas.retail,

    stressScore: {
      score,
      trend: velocity,
      day5:  Math.min(100, score + Math.round(Math.random() * 6 - 3) + 5),
      day10: Math.min(100, score + Math.round(Math.random() * 8 - 4) + 8),
      day20: Math.min(100, score + Math.round(Math.random() * 6 - 3) + 6),
    },

    regime: regime(score),
    velocity,
    velocityReading,
    actionTier: tier,

    // plain strings
    topFactors,
    // plain number
    portfolioImpact,

    severity,
    // { to, probability } — probability used as r.probability * 2 for bar width %
    regimeTransitions: buildTransitions(score),

    tickers,
    marketData: {
      quotes: q,
      sentiment: sentiment(score, spyChg),
    },

    signals: buildSignals(q),
    // items: { date (YYYY-MM-DD), similarity, maxDrawdown, description, resolution }
    historicalAnalogs: buildAnalogs(score),
    // items: { date (YYYY-MM-DD), score }
    stressHistory: buildHistory(score),
    // { estimatedDays, pace, confidenceLevel }
    recovery,

    holdings: buildHoldings(persona),
    insights: buildInsights(),
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get('/api/defense-report', async (req, res) => {
  try {
    const report = await buildReport(req.query.persona || 'retail');
    res.json(report);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('*', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

app.listen(PORT, () => console.log(`APDS running on http://localhost:${PORT}`));
