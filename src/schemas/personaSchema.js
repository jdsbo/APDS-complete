// ─── Persona Schemas ──────────────────────────────────────────────────────────
// Validates request bodies for custom persona create/update endpoints.
// Name uniqueness and preset-ID collision are service-layer business rules — not here.
// Weight-sum validation on `holdings` lives in personaStore (service layer).
//
// PHLD-01: `holdings` is OPTIONAL. Absent = "use fallback chain" (deployConfig-derived
// in forecast/report). An explicit empty array `[]` is NOT accepted at the schema layer
// here, but the 1-or-more constraint is enforced by the service-level weight-sum check
// (which rejects sum !== 1.0 ± 0.01 — an empty array has sum 0).

import { z } from 'zod';
import { holdingSchema } from './holdingSchema.js';

// Re-export so downstream code can import holdingSchema from either location.
export { holdingSchema };

export const personaCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be 100 characters or fewer'),
  capital: z.number().positive('Capital must be positive').finite('Capital must be finite').max(1e12, 'Capital exceeds maximum of 1e12'),
  riskTolerance: z.enum(['conservative', 'moderate', 'aggressive'], {
    errorMap: () => ({ message: 'riskTolerance must be conservative, moderate, or aggressive' }),
  }),
  investorType: z.enum(['retail', 'institutional'], {
    errorMap: () => ({ message: 'investorType must be retail or institutional' }),
  }),
  description: z.string().max(500, 'Description must be 500 characters or fewer').optional(),
  holdings: z.array(holdingSchema).optional(),
});

export const personaUpdateSchema = personaCreateSchema.partial();
