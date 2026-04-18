import { Router } from 'express';
import { access, constants as fsConstants } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { ZodError } from 'zod';
import { buildReport } from '../services/reportBuilder.js';
import { getQuotes, getQuotesForSymbols, getCacheMetadata } from '../services/marketData.js';
import {
  getPortfolios, getPortfolio, createPortfolio,
  updatePortfolio, deletePortfolio, stressTestPortfolio,
  getWatchlists, getWatchlist, createWatchlist,
  updateWatchlist, deleteWatchlist, getWatchlistWithQuotes,
} from '../services/portfolioStore.js';
import {
  getPersonas, createPersona,
  updatePersona, deletePersona,
} from '../services/personaStore.js';
import { resolvePersona } from '../services/personaResolver.js';
import { quotesLimiter } from '../middleware/rateLimiter.js';
import { ValidationError, ForbiddenError } from '../errors/AppError.js';
import { quotesQuerySchema } from '../schemas/quotesSchema.js';
import { portfolioCreateSchema, portfolioUpdateSchema } from '../schemas/portfolioSchema.js';
import { watchlistCreateSchema, watchlistUpdateSchema } from '../schemas/watchlistSchema.js';
import { personaCreateSchema, personaUpdateSchema } from '../schemas/personaSchema.js';
import { PERSONAS } from '../config/constants.js';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

function parseOrThrow(schema, data) {
  try {
    return schema.parse(data);
  } catch (err) {
    if (err instanceof ZodError) {
      const msg = err.issues.map(i => `${i.path.join('.') || 'value'}: ${i.message}`).join('; ');
      throw new ValidationError(msg);
    }
    throw err;
  }
}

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
    const personaId = req.query.persona || 'retail';
    const persona = await resolvePersona(personaId);
    const report = await buildReport(personaId, persona);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

// ─── Live Quotes ─────────────────────────────────────────────────────────────

router.get('/quotes', quotesLimiter, async (req, res, next) => {
  try {
    const { symbols } = parseOrThrow(quotesQuerySchema, req.query);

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
    const { name, holdings } = parseOrThrow(portfolioCreateSchema, req.body);
    const portfolio = await createPortfolio({ name, holdings });
    res.status(201).json(portfolio);
  } catch (err) {
    next(err);
  }
});

router.put('/portfolios/:id', async (req, res, next) => {
  try {
    const { name, holdings } = parseOrThrow(portfolioUpdateSchema, req.body);
    const updated = await updatePortfolio(req.params.id, { name, holdings });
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
    const { name, symbols } = parseOrThrow(watchlistCreateSchema, req.body);
    const watchlist = await createWatchlist({ name, symbols });
    res.status(201).json(watchlist);
  } catch (err) {
    next(err);
  }
});

router.put('/watchlists/:id', async (req, res, next) => {
  try {
    const { name, symbols } = parseOrThrow(watchlistUpdateSchema, req.body);
    const updated = await updateWatchlist(req.params.id, { name, symbols });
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

// ─── Personas ────────────────────────────────────────────────────────────────

router.get('/personas', async (_req, res, next) => {
  try {
    const presets = Object.values(PERSONAS).map(p => ({ ...p, isPreset: true }));
    const custom = (await getPersonas()).map(p => ({ ...p, isPreset: false }));
    res.json([...presets, ...custom]);
  } catch (err) {
    next(err);
  }
});

router.get('/personas/:id', async (req, res, next) => {
  try {
    const persona = await resolvePersona(req.params.id);
    res.json(persona);
  } catch (err) {
    next(err);
  }
});

router.post('/personas', async (req, res, next) => {
  try {
    const input = parseOrThrow(personaCreateSchema, req.body);
    const persona = await createPersona(input);
    res.status(201).json(persona);
  } catch (err) {
    next(err);
  }
});

router.put('/personas/:id', async (req, res, next) => {
  try {
    if (Object.keys(PERSONAS).includes(req.params.id)) {
      throw new ForbiddenError('Preset personas cannot be modified');
    }
    const patch = parseOrThrow(personaUpdateSchema, req.body);
    const updated = await updatePersona(req.params.id, patch);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/personas/:id', async (req, res, next) => {
  try {
    if (Object.keys(PERSONAS).includes(req.params.id)) {
      throw new ForbiddenError('Preset personas cannot be deleted');
    }
    await deletePersona(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
