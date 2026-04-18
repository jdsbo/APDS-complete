import { Router } from 'express';
import { getQuotes, getQuotesForSymbols, getCacheMetadata } from '../services/marketData.js';
import { quotesLimiter } from '../middleware/rateLimiter.js';
import { quotesQuerySchema } from '../schemas/quotesSchema.js';
import { parseOrThrow } from './helpers.js';

const router = Router();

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

export default router;
