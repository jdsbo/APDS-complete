import { Router } from 'express';
import {
  getPortfolios, getPortfolio, createPortfolio,
  updatePortfolio, deletePortfolio, stressTestPortfolio,
} from '../services/portfolioStore.js';
import { getQuotes } from '../services/marketData.js';
import { portfolioCreateSchema, portfolioUpdateSchema } from '../schemas/portfolioSchema.js';
import { parseOrThrow } from './helpers.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await getPortfolios());
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const portfolio = await getPortfolio(req.params.id);
    if (!portfolio) return res.status(404).json({ status: 404, message: 'Portfolio not found', code: 'NOT_FOUND' });
    res.json(portfolio);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, holdings } = parseOrThrow(portfolioCreateSchema, req.body);
    const portfolio = await createPortfolio({ name, holdings });
    res.status(201).json(portfolio);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name, holdings } = parseOrThrow(portfolioUpdateSchema, req.body);
    const updated = await updatePortfolio(req.params.id, { name, holdings });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await deletePortfolio(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/stress-test', async (req, res, next) => {
  try {
    const { quotes } = await getQuotes();
    const result = await stressTestPortfolio(req.params.id, quotes);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
