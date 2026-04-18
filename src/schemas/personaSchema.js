// ─── Persona Schemas ──────────────────────────────────────────────────────────
// Validates request bodies for custom persona create/update endpoints.
// Name uniqueness and preset-ID collision are service-layer business rules — not here.

import { z } from 'zod';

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
});

export const personaUpdateSchema = personaCreateSchema.partial();
