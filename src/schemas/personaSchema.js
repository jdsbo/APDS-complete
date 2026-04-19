// ─── Persona Schemas ──────────────────────────────────────────────────────────
// Validates request bodies for custom persona create/update endpoints.
// Name uniqueness and preset-ID collision are service-layer business rules — not here.
// Weight-sum validation on `holdings` lives in personaStore (service layer).
//
// PHLD-01: `holdings` is OPTIONAL on create (absent = "use fallback chain"). On
// PATCH (personaUpdateSchema), `holdings` additionally accepts `null` to clear
// the field back to the fallback chain — see 09-CONTEXT.md "personaStore CRUD"
// and Plan 09-03 Task 5 E2E-C which requires PUT { holdings: null } → 200.
// Empty-array `[]` is NOT accepted by the service-level weight-sum check (sum 0).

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

// PATCH schema: all fields optional; holdings additionally nullable so callers
// can clear the field via { holdings: null }. The personaStore updatePersona
// service interprets `null` as "remove the persisted holdings key entirely"
// (see src/services/personaStore.js).
export const personaUpdateSchema = personaCreateSchema.partial().extend({
  holdings: z.array(holdingSchema).nullable().optional(),
});
