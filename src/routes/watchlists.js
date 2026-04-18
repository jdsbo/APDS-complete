import { Router } from 'express';
import {
  getWatchlists, createWatchlist,
  updateWatchlist, deleteWatchlist, getWatchlistWithQuotes,
} from '../services/portfolioStore.js';
import { watchlistCreateSchema, watchlistUpdateSchema } from '../schemas/watchlistSchema.js';
import { parseOrThrow } from './helpers.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await getWatchlists());
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const watchlist = await getWatchlistWithQuotes(req.params.id);
    res.json(watchlist);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, symbols } = parseOrThrow(watchlistCreateSchema, req.body);
    const watchlist = await createWatchlist({ name, symbols });
    res.status(201).json(watchlist);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name, symbols } = parseOrThrow(watchlistUpdateSchema, req.body);
    const updated = await updateWatchlist(req.params.id, { name, symbols });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await deleteWatchlist(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
