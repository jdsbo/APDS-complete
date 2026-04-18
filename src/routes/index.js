import { Router } from 'express';
import health from './health.js';
import quotes from './quotes.js';
import reports from './reports.js';
import portfolios from './portfolios.js';
import watchlists from './watchlists.js';
import personas from './personas.js';

const router = Router();

// Flat (path defined in sub-router):
router.use(health);   // GET /health
router.use(quotes);   // GET /quotes
router.use(reports);  // GET /defense-report

// Prefixed (sub-router paths are relative):
router.use('/portfolios', portfolios);
router.use('/watchlists', watchlists);
router.use('/personas', personas);

export default router;
