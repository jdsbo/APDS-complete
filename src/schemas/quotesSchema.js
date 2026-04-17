// ─── Quotes Query Schema ──────────────────────────────────────────────────────
// Validates GET /api/quotes query parameters.
// Transforms comma-separated symbols string into a validated, uppercased array.

import { z } from 'zod';

const SYMBOL_PATTERN = /^[A-Z0-9.\-\^]{1,10}$/;

const symbolSchema = z.string().transform(s => s.trim().toUpperCase()).pipe(
  z.string().regex(SYMBOL_PATTERN, 'Invalid symbol format')
);

const symbolsArraySchema = z
  .string()
  .transform(s => s.split(',').map(t => t.trim().toUpperCase()).filter(t => t.length > 0))
  .pipe(
    z.array(symbolSchema).min(1, 'At least one symbol is required').max(50, 'Maximum 50 symbols per request')
  );

export const quotesQuerySchema = z.object({
  symbols: symbolsArraySchema.optional(),
});
