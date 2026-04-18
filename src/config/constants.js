export const PORT = process.env.PORT || 5000;

export const TRACKED_SYMBOLS = ['SPY', 'QQQ', '^VIX', 'HYG', 'GLD', 'TLT', 'IWM', 'SHY'];

export const FALLBACK_PRICES = {
  SPY: 640, QQQ: 568, '^VIX': 29, HYG: 78.75,
  GLD: 416, TLT: 86, IWM: 195, SHY: 84,
};

export const CACHE_TTL_MS = 60_000; // 1 minute quote cache

export const REFETCH_INTERVAL_MS = 60_000;

export const PERSONAS = {
  retail: {
    id: 'retail', name: 'Retail Investor', subtitle: '$1M to Invest',
    investorType: 'retail', capital: 1e6, capitalLabel: '$1M',
    riskTolerance: 'moderate',
    description: 'Individual investor with $1M in cash looking to build a diversified long-term portfolio. Focus on simplicity, low-cost ETFs, and phased entry to avoid timing risk.',
    deployConfig: {
      immediateDefensivePct: 25, initialEquityPct: 25, broadeningPct: 30, reservePct: 20,
      bondTarget: 15, goldTarget: 10, equityTarget: 50, cashTarget: 15, intlTarget: 10,
    },
  },
  blackrock: {
    id: 'blackrock', name: 'BlackRock', subtitle: 'Multi-Asset Institutional',
    investorType: 'institutional', capital: 24e8, capitalLabel: '$2.4B AUM',
    riskTolerance: 'conservative',
    description: 'BlackRock-style multi-asset institutional portfolio. Diversified across equity, fixed income, international, commodities, and alternatives. Emphasis on risk management, benchmark tracking, and capital preservation with measured exposure.',
    deployConfig: {
      immediateDefensivePct: 30, initialEquityPct: 25, broadeningPct: 25, reservePct: 20,
      bondTarget: 33, goldTarget: 5, equityTarget: 40, cashTarget: 12, intlTarget: 10,
    },
  },
  jpm: {
    id: 'jpm', name: 'JPMorgan', subtitle: 'Active Equity Growth',
    investorType: 'institutional', capital: 85e7, capitalLabel: '$850M AUM',
    riskTolerance: 'moderate',
    description: 'JPMorgan-style actively managed equity-heavy portfolio. Concentrated in large-cap US growth names with satellite positions in international, fixed income, and alternatives. Higher conviction, higher beta, seeking alpha through active selection.',
    deployConfig: {
      immediateDefensivePct: 20, initialEquityPct: 30, broadeningPct: 30, reservePct: 20,
      bondTarget: 15, goldTarget: 8, equityTarget: 55, cashTarget: 12, intlTarget: 10,
    },
  },
};

export const PRESET_HOLDINGS = {
  retail: [
    { ticker: 'CASH', name: 'Cash & Money Market', weight: 1.0, drawdownBeta: 0.0, hedgeEfficiency: 1.0 },
  ],
  blackrock: [
    { ticker: 'SPY',  name: 'S&P 500 ETF',        weight: 0.35, drawdownBeta: 1.0,  hedgeEfficiency: 0.45 },
    { ticker: 'QQQ',  name: 'Nasdaq-100 ETF',      weight: 0.20, drawdownBeta: 1.4,  hedgeEfficiency: 0.32 },
    { ticker: 'TLT',  name: 'Long-Term Bonds',     weight: 0.15, drawdownBeta: -0.3, hedgeEfficiency: 0.82 },
    { ticker: 'GLD',  name: 'Gold ETF',            weight: 0.10, drawdownBeta: -0.1, hedgeEfficiency: 0.78 },
    { ticker: 'IWM',  name: 'Small Cap ETF',       weight: 0.10, drawdownBeta: 1.6,  hedgeEfficiency: 0.28 },
    { ticker: 'CASH', name: 'Cash & Money Market', weight: 0.10, drawdownBeta: 0.0,  hedgeEfficiency: 1.0  },
  ],
  jpm: [
    { ticker: 'SPY',  name: 'S&P 500 ETF',         weight: 0.40, drawdownBeta: 1.0,  hedgeEfficiency: 0.45 },
    { ticker: 'VXUS', name: 'International ETF',   weight: 0.15, drawdownBeta: 1.1,  hedgeEfficiency: 0.40 },
    { ticker: 'TLT',  name: 'Long-Term Bonds',     weight: 0.20, drawdownBeta: -0.3, hedgeEfficiency: 0.82 },
    { ticker: 'GLD',  name: 'Gold ETF',            weight: 0.10, drawdownBeta: -0.1, hedgeEfficiency: 0.78 },
    { ticker: 'CASH', name: 'Cash & Money Market', weight: 0.15, drawdownBeta: 0.0,  hedgeEfficiency: 1.0  },
  ],
};

// ─── Phase 7: Company-name disambiguation for NewsAPI queries (P-NW-2) ─────
// Every ticker in TRACKED_SYMBOLS must have a human-readable name so the news
// query is `${ticker} OR "${companyName}"` — avoids ambiguous matches
// (e.g., "APPLE" in a ticker-only query could match pie recipes or fruit news).
export const COMPANY_NAMES = {
  SPY:   'S&P 500 ETF',
  QQQ:   'Nasdaq 100 ETF',
  '^VIX': 'CBOE Volatility Index',
  HYG:   'High Yield Corporate Bond ETF',
  GLD:   'SPDR Gold Shares',
  TLT:   'Long Treasury ETF',
  IWM:   'Russell 2000 ETF',
  SHY:   'Short Treasury ETF',
};
