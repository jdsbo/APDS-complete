// ─── Portfolio Schemas ────────────────────────────────────────────────────────
// Validates request bodies for portfolio CRUD endpoints.
// Weight sum validation (must equal 1.0) is a service-layer business rule — not here.

import { z } from 'zod';
import { holdingSchema } from './holdingSchema.js';

// Re-export so existing imports (if any) continue to work and consumers can import either module.
export { holdingSchema };

export const portfolioCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  holdings: z.array(holdingSchema).min(1, 'Holdings must not be empty'),
});

export const portfolioUpdateSchema = portfolioCreateSchema.partial();
