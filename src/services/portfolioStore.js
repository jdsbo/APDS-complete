import { readFile, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { getQuotesForSymbols } from './marketData.js';
import { computeStressScore } from './stressEngine.js';
import { NotFoundError, ValidationError } from '../errors/AppError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.APDS_DATA_DIR
  ?? path.join(__dirname, '..', '..', 'data');
const PORTFOLIOS_FILE = path.join(DATA_DIR, 'portfolios.json');
const WATCHLISTS_FILE = path.join(DATA_DIR, 'watchlists.json');

async function loadJson(filePath, fallback) {
  try {
    const raw = await readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function saveJson(filePath, data) {
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

// ─── Portfolios ──────────────────────────────────────────────────────────────

export async function getPortfolios() {
  return loadJson(PORTFOLIOS_FILE, []);
}

export async function getPortfolio(id) {
  const all = await getPortfolios();
  return all.find(p => p.id === id) ?? null;
}

export async function createPortfolio({ name, holdings }) {
  const all = await getPortfolios();
  const id = `pf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const totalWeight = holdings.reduce((sum, h) => sum + h.weight, 0);
  if (Math.abs(totalWeight - 1.0) > 0.01) {
    throw new ValidationError(`Holdings weights must sum to 1.0 (got ${totalWeight.toFixed(4)})`);
  }

  const portfolio = {
    id,
    name,
    holdings,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updated = [...all, portfolio];
  await saveJson(PORTFOLIOS_FILE, updated);
  return portfolio;
}

export async function updatePortfolio(id, { name, holdings }) {
  const all = await getPortfolios();
  const idx = all.findIndex(p => p.id === id);
  if (idx === -1) throw new NotFoundError(`Portfolio ${id} not found`);

  if (holdings) {
    const totalWeight = holdings.reduce((sum, h) => sum + h.weight, 0);
    if (Math.abs(totalWeight - 1.0) > 0.01) {
      throw new ValidationError(`Holdings weights must sum to 1.0 (got ${totalWeight.toFixed(4)})`);
    }
  }

  const updated = [
    ...all.slice(0, idx),
    {
      ...all[idx],
      ...(name !== undefined ? { name } : {}),
      ...(holdings !== undefined ? { holdings } : {}),
      updatedAt: new Date().toISOString(),
    },
    ...all.slice(idx + 1),
  ];

  await saveJson(PORTFOLIOS_FILE, updated);
  return updated[idx];
}

export async function deletePortfolio(id) {
  const all = await getPortfolios();
  const filtered = all.filter(p => p.id !== id);
  if (filtered.length === all.length) throw new NotFoundError(`Portfolio ${id} not found`);
  await saveJson(PORTFOLIOS_FILE, filtered);
}

export async function stressTestPortfolio(id, marketQuotes) {
  const portfolio = await getPortfolio(id);
  if (!portfolio) throw new NotFoundError(`Portfolio ${id} not found`);

  const stressScore = computeStressScore(marketQuotes);
  const tickers = portfolio.holdings
    .filter(h => h.ticker !== 'CASH')
    .map(h => h.ticker);

  const holdingQuotes = tickers.length > 0
    ? await getQuotesForSymbols(tickers)
    : {};

  const enrichedHoldings = portfolio.holdings.map(h => {
    const quote = holdingQuotes[h.ticker];
    const price = quote?.price ?? 0;
    const changePercent = quote?.changePercent ?? 0;
    const drawdownBeta = h.drawdownBeta ?? 1.0;
    const estimatedDrawdown = stressScore > 50
      ? -(stressScore / 10) * drawdownBeta
      : -(stressScore / 20) * drawdownBeta;

    return {
      ...h,
      currentPrice: h.ticker === 'CASH' ? 1 : price,
      dayChange: h.ticker === 'CASH' ? 0 : changePercent,
      estimatedDrawdown: Math.round(estimatedDrawdown * 100) / 100,
      contribution: Math.round(h.weight * estimatedDrawdown * 100) / 100,
    };
  });

  const portfolioDrawdown = enrichedHoldings.reduce((sum, h) => sum + h.contribution, 0);
  const hedgeRatio = enrichedHoldings
    .filter(h => (h.drawdownBeta ?? 1) <= 0)
    .reduce((sum, h) => sum + h.weight, 0);

  return {
    portfolio: { ...portfolio, holdings: enrichedHoldings },
    stressScore,
    estimatedPortfolioDrawdown: Math.round(portfolioDrawdown * 100) / 100,
    hedgeRatio: Math.round(hedgeRatio * 100) / 100,
    riskRating: portfolioDrawdown < -5 ? 'HIGH' : portfolioDrawdown < -2 ? 'MODERATE' : 'LOW',
  };
}

// ─── Watchlists ──────────────────────────────────────────────────────────────

export async function getWatchlists() {
  return loadJson(WATCHLISTS_FILE, []);
}

export async function getWatchlist(id) {
  const all = await getWatchlists();
  return all.find(w => w.id === id) ?? null;
}

export async function createWatchlist({ name, symbols }) {
  const all = await getWatchlists();
  const id = `wl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const watchlist = {
    id,
    name,
    symbols: [...new Set(symbols.map(s => s.toUpperCase()))],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updated = [...all, watchlist];
  await saveJson(WATCHLISTS_FILE, updated);
  return watchlist;
}

export async function updateWatchlist(id, { name, symbols }) {
  const all = await getWatchlists();
  const idx = all.findIndex(w => w.id === id);
  if (idx === -1) throw new NotFoundError(`Watchlist ${id} not found`);

  const updated = [
    ...all.slice(0, idx),
    {
      ...all[idx],
      ...(name !== undefined ? { name } : {}),
      ...(symbols !== undefined ? { symbols: [...new Set(symbols.map(s => s.toUpperCase()))] } : {}),
      updatedAt: new Date().toISOString(),
    },
    ...all.slice(idx + 1),
  ];

  await saveJson(WATCHLISTS_FILE, updated);
  return updated[idx];
}

export async function deleteWatchlist(id) {
  const all = await getWatchlists();
  const filtered = all.filter(w => w.id !== id);
  if (filtered.length === all.length) throw new NotFoundError(`Watchlist ${id} not found`);
  await saveJson(WATCHLISTS_FILE, filtered);
}

export async function getWatchlistWithQuotes(id) {
  const watchlist = await getWatchlist(id);
  if (!watchlist) throw new NotFoundError(`Watchlist ${id} not found`);

  const quotes = await getQuotesForSymbols(watchlist.symbols);

  return {
    ...watchlist,
    quotes: watchlist.symbols.map(symbol => ({
      symbol,
      ...(quotes[symbol] ?? { price: 0, change: 0, changePercent: 0 }),
    })),
  };
}
