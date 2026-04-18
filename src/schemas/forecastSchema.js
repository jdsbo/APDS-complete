// ─── Forecast Schemas ─────────────────────────────────────────────────────────
// Validates query params for /api/forecast/* endpoints.
// horizon: required enum matching frontend selector values
// seed: optional integer (as query string) for deterministic tests
// runs: optional integer 100..2000 (W-4 ceiling — matches env.js SIMULATION_RUNS max)
//
// W-4 revision: runs ceiling lowered from 10000 → 2000. Monte Carlo is CPU-bound;
// 2000 runs × 240 monthly steps is already ≈500k FP multiplications per request.

import { z } from 'zod';

// Coerce positive-integer query-string values to numbers.
const intString = z
  .string()
  .regex(/^\d+$/, 'must be a non-negative integer string')
  .transform(s => parseInt(s, 10));

export const forecastQuerySchema = z.object({
  horizon: z.enum(['1y', '5y', '10y', '20y'], {
    errorMap: () => ({ message: 'horizon must be one of 1y, 5y, 10y, 20y' }),
  }),
  seed: intString.optional(),
  runs: intString
    .refine(n => n >= 100 && n <= 2000, { message: 'runs must be between 100 and 2000' })
    .optional(),
});

// Horizon → simulation step configuration.
// Rationale (07-CONTEXT.md): daily resolution for 1y (252 trading days);
// monthly resolution for ≥5y — 21× speedup on long horizons with negligible accuracy loss on P10/P50/P90.
export const HORIZON_CONFIG = {
  '1y':  { years: 1,  steps: 252, stepSize: 'daily' },
  '5y':  { years: 5,  steps: 60,  stepSize: 'monthly' },
  '10y': { years: 10, steps: 120, stepSize: 'monthly' },
  '20y': { years: 20, steps: 240, stepSize: 'monthly' },
};
