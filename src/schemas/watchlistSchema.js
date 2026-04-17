// ─── Watchlist Schemas ────────────────────────────────────────────────────────
// Validates request bodies for watchlist CRUD endpoints.

import { z } from 'zod';

const SYMBOL_PATTERN = /^[A-Z0-9.\-\^]{1,10}$/;

const symbolSchema = z
  .string()
  .transform(s => s.toUpperCase())
  .pipe(z.string().regex(SYMBOL_PATTERN, 'Invalid symbol format'));

export const watchlistCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  symbols: z.array(symbolSchema).min(1, 'Symbols must not be empty'),
});

export const watchlistUpdateSchema = watchlistCreateSchema.partial();
