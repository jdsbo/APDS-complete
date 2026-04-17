import { Router } from 'express';
import { access, constants as fsConstants } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildReport } from '../services/reportBuilder.js';
import { getQuotes, getQuotesForSymbols, getCacheMetadata } from '../services/marketData.js';
import {
  getPortfolios, getPortfolio, createPortfolio,
  updatePortfolio, deletePortfolio, stressTestPortfolio,
  getWatchlists, getWatchlist, createWatchlist,
  updateWatchlist, deleteWatchlist, getWatchlistWithQuotes,
} from '../services/portfolioStore.js';
import { quotesLimiter } from '../middleware/rateLimiter.js';
import { ValidationError } from '../errors/AppError.js';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

const router = Router();

// ─── Health Component Checks ─────────────────────────────────────────────────

function checkMarketData() {
  const { isLive, cacheAge, dataSource } = getCacheMetadata();
  let status;
  if (isLive) {
    status = 'ok';
  } else if (dataSource !== 'none') {
    status = 'degraded';
  } else {
    status = 'error';
  }
  return { status, isLive, cacheAge, dataSource };
}

async function checkFileStorage() {
  try {
    await access(DATA_DIR, fsConstants.R_OK | fsConstants.W_OK);
    return { status: 'ok' };
  } catch {
    return { status: 'error', error: 'Data directory not accessible' };
  }
}

async function checkUpstreamApi() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  timer.unref();
  const start = Date.now();
  try {
    const res = await fetch('https://finance.yahoo.com', { method: 'HEAD', signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      return { status: 'ok', latencyMs: Date.now() - start };
    }
    return { status: 'degraded', latencyMs: Date.now() - start };
  } catch {
    clearTimeout(timer);
    return { status: 'degraded', reachable: false };
  }
}

// ─── Health ──────────────────────────────────────────────────────────────────

router.get('/health', async (_req, res) => {
  const results = await Promise.allSettled([
    checkMarketData(),
    checkFileStorage(),
    checkUpstreamApi(),
  ]);

  const [marketData, fileStorage, upstreamApi] = results.map(r =>
    r.status === 'fulfilled' ? r.value : { status: 'error', error: r.reason?.message ?? 'Check failed' }
  );

  const allOk = [marketData, fileStorage, upstreamApi].every(c => c.status === 'ok');

  res
    .status(allOk ? 200 : 503)
    .json({
      ok: allOk,
      status: allOk ? 'ok' : 'degraded',
      components: { marketData, fileStorage, upstreamApi },
    });
});

// ─── Defense Report ──────────────────────────────────────────────────────────

router.get('/defense-report', async (req, res, next) => {
  try {
    const report = await buildReport(req.query.persona || 'retail');
    res.json(report);
  } catch (err) {
    next(err);
  }
});

// ─── Live Quotes ─────────────────────────────────────────────────────────────

router.get('/quotes', quotesLimiter, async (req, res, next) => {
  try {
    const symbols = req.query.symbols
      ? req.query.symbols.split(',').map(s => s.trim().toUpperCase())
      : null;

    if (symbols) {
      // Symbol-specific path: getQuotesForSymbols returns raw quotes object (no metadata)
      const quotes = await getQuotesForSymbols(symbols);
      const { isLive, cacheAge, dataSource } = getCacheMetadata();
      res.json({ quotes, isLive, cacheAge, dataSource, warnings: [] });
    } else {
      // Tracked-symbols path: getQuotes returns enriched metadata
      const { quotes, isLive, cacheAge, dataSource, warnings } = await getQuotes();
      res.json({ quotes, isLive, cacheAge, dataSource, warnings });
    }
  } catch (err) {
    next(err);
  }
});

// ─── Custom Portfolios ──────────────────────────────────────────────────────

router.get('/portfolios', async (_req, res, next) => {
  try {
    res.json(await getPortfolios());
  } catch (err) {
    next(err);
  }
});

router.get('/portfolios/:id', async (req, res, next) => {
  try {
    const portfolio = await getPortfolio(req.params.id);
    if (!portfolio) return res.status(404).json({ status: 404, message: 'Portfolio not found', code: 'NOT_FOUND' });
    res.json(portfolio);
  } catch (err) {
    next(err);
  }
});

router.post('/portfolios', async (req, res, next) => {
  try {
    const { name, holdings } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return next(new ValidationError('Name is required'));
    }
    if (!Array.isArray(holdings) || holdings.length === 0) {
      return next(new ValidationError('Holdings array is required and must not be empty'));
    }

    for (const h of holdings) {
      if (!h.ticker || typeof h.ticker !== 'string') {
        return next(new ValidationError('Each holding must have a ticker string'));
      }
      if (typeof h.weight !== 'number' || h.weight < 0 || h.weight > 1) {
        return next(new ValidationError(`Invalid weight for ${h.ticker}: must be 0–1`));
      }
    }

    const portfolio = await createPortfolio({ name: name.trim(), holdings });
    res.status(201).json(portfolio);
  } catch (err) {
    next(err);
  }
});

router.put('/portfolios/:id', async (req, res, next) => {
  try {
    const { name, holdings } = req.body;

    if (holdings) {
      if (!Array.isArray(holdings) || holdings.length === 0) {
        return next(new ValidationError('Holdings must be a non-empty array'));
      }
      for (const h of holdings) {
        if (!h.ticker || typeof h.weight !== 'number' || h.weight < 0 || h.weight > 1) {
          return next(new ValidationError(`Invalid holding: ${JSON.stringify(h)}`));
        }
      }
    }

    const updated = await updatePortfolio(req.params.id, {
      name: name?.trim(),
      holdings,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/portfolios/:id', async (req, res, next) => {
  try {
    await deletePortfolio(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/portfolios/:id/stress-test', async (req, res, next) => {
  try {
    const { quotes } = await getQuotes();
    const result = await stressTestPortfolio(req.params.id, quotes);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ─── Watchlists ──────────────────────────────────────────────────────────────

router.get('/watchlists', async (_req, res, next) => {
  try {
    res.json(await getWatchlists());
  } catch (err) {
    next(err);
  }
});

router.get('/watchlists/:id', async (req, res, next) => {
  try {
    const watchlist = await getWatchlistWithQuotes(req.params.id);
    res.json(watchlist);
  } catch (err) {
    next(err);
  }
});

router.post('/watchlists', async (req, res, next) => {
  try {
    const { name, symbols } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return next(new ValidationError('Name is required'));
    }
    if (!Array.isArray(symbols) || symbols.length === 0) {
      return next(new ValidationError('Symbols array is required and must not be empty'));
    }

    const watchlist = await createWatchlist({ name: name.trim(), symbols });
    res.status(201).json(watchlist);
  } catch (err) {
    next(err);
  }
});

router.put('/watchlists/:id', async (req, res, next) => {
  try {
    const { name, symbols } = req.body;
    const updated = await updateWatchlist(req.params.id, {
      name: name?.trim(),
      symbols,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/watchlists/:id', async (req, res, next) => {
  try {
    await deleteWatchlist(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
