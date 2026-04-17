// ─── Portfolio Schemas ────────────────────────────────────────────────────────
// Validates request bodies for portfolio CRUD endpoints.
// Weight sum validation (must equal 1.0) is a service-layer business rule — not here.

import { z } from 'zod';

const holdingSchema = z.object({
  ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
  weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
  drawdownBeta: z.number().optional(),
  hedgeEfficiency: z.number().min(0).max(1).optional(),
  name: z.string().optional(),
});

export const portfolioCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  holdings: z.array(holdingSchema).min(1, 'Holdings must not be empty'),
});

export const portfolioUpdateSchema = portfolioCreateSchema.partial();
