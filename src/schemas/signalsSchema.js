// ─── Signals Schemas ─────────────────────────────────────────────────────────
// Validates :ticker path param. Normalizes to uppercase for cache-key consistency.

import { z } from 'zod';

// Tickers are alphanumeric, may include ^ prefix for indices (^VIX), up to 10 chars.
export const tickerParamSchema = z.object({
  ticker: z.string()
    .min(1, 'Ticker required')
    .max(10, 'Ticker too long')
    .regex(/^\^?[A-Za-z0-9.\-]+$/, 'Ticker must be alphanumeric (^VIX, SPY, BRK.B permitted)')
    .transform(s => s.toUpperCase()),
});
