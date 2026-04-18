// ─── Signals Route ───────────────────────────────────────────────────────────
// Express sub-router mounted at /signals from src/routes/index.js.
// Two endpoints:
//   GET /api/signals        (SIG-01) — aggregate per-ticker signals
//   GET /api/signals/:ticker (SIG-02) — detailed single-ticker signal with top 5 articles
//
// Every envelope carries `disclaimer: "Not investment advice..."` (P-NW-7, preps SIG-05).
// Fail-soft behavior (api_key_missing / quota_exhausted / upstream_error) is enforced
// inside signalService — this router simply relays envelopes.
// Rate-limited to 10 req/min per IP via router.use(newsLimiter) (INF-04).

import { Router } from 'express';
import { newsLimiter } from '../middleware/rateLimiter.js';
import { tickerParamSchema } from '../schemas/signalsSchema.js';
import { getSignalForTicker, getSignalsForAllTickers, DISCLAIMER } from '../services/signalService.js';
import { parseOrThrow } from './helpers.js';

const router = Router();

// Apply newsLimiter to every route (INF-04 compliance — 10/min per IP)
router.use(newsLimiter);

// ─── GET /api/signals  (SIG-01) ───────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const signals = await getSignalsForAllTickers();
    res.json({
      signals,
      disclaimer: DISCLAIMER,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/signals/:ticker  (SIG-02) ───────────────────────────────────────
router.get('/:ticker', async (req, res, next) => {
  try {
    const { ticker } = parseOrThrow(tickerParamSchema, req.params);
    const envelope = await getSignalForTicker(ticker);
    res.json(envelope);
  } catch (err) {
    next(err);
  }
});

export default router;
