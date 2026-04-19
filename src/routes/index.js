import { Router } from 'express';
import health from './health.js';
import quotes from './quotes.js';
import reports from './reports.js';
import portfolios from './portfolios.js';
import watchlists from './watchlists.js';
import personas from './personas.js';
import personasImportExport from './personasImportExport.js';
import forecast from './forecast.js';
import signals from './signals.js';
import version from './version.js';

const router = Router();

// Flat (path defined in sub-router):
router.use(health);   // GET /health
router.use(quotes);   // GET /quotes
router.use(reports);  // GET /defense-report
router.use(version);  // GET /version

// Prefixed (sub-router paths are relative):
router.use('/portfolios', portfolios);
router.use('/watchlists', watchlists);
// CRITICAL ORDER: personasImportExport mounts /export and /import as literal segments.
// These MUST be registered BEFORE the /:id handler in `personas`, otherwise Express
// would dispatch "export"/"import" as if they were persona IDs (Pitfall 2 in 09-RESEARCH).
router.use('/personas', personasImportExport);
router.use('/personas', personas);
router.use('/forecast', forecast);
router.use('/signals', signals);

export default router;
