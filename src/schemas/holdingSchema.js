// ─── Holding Schema ───────────────────────────────────────────────────────────
// Shared Zod schema for a single holding row. Used by portfolioSchema (holdings
// required) and personaSchema (holdings optional). Extracted in Phase 9 (PHLD-01)
// to prevent drift between portfolio and persona validators.

import { z } from 'zod';

export const holdingSchema = z.object({
  ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
  weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
  drawdownBeta: z.number().optional(),
  hedgeEfficiency: z.number().min(0).max(1).optional(),
  name: z.string().optional(),
});
