// ─── Persona Import Schema ────────────────────────────────────────────────────
// Envelope-level validation ONLY — per-row persona validation happens inside the
// /import handler so per-row errors can be caught and reported in the partial-
// failure summary (PIO-03).
//
// Pitfall 7 (09-RESEARCH.md): the inner array uses z.unknown() at the envelope
// level; per-row personaCreateSchema.parse() happens in the route handler so
// failures produce clean {index, name, reason} rather than a global 400.

import { z } from 'zod';

// Envelope form: { schemaVersion?, exportedAt?, count?, personas: unknown[] }
const envelopeSchema = z.object({
  schemaVersion: z.literal(1).optional(),
  exportedAt: z.string().optional(),
  count: z.number().optional(),
  personas: z.array(z.unknown()),
});

// Bare-array form (manual authoring or third-party tools)
const bareArraySchema = z.array(z.unknown());

// Union: envelope OR bare array. Both branches accept z.unknown() inside so per-
// row validation is deferred to the handler.
export const importBodySchema = z.union([envelopeSchema, bareArraySchema]);

// Server-generated fields that must be stripped BEFORE per-row personaCreateSchema
// validation (Pitfall 6). These are regenerated on the server when createPersona
// runs, so any incoming values are ignored.
const SERVER_FIELDS = ['id', 'createdAt', 'updatedAt', 'capitalLabel', 'deployConfig'];

/**
 * Strip server-generated fields from an incoming raw persona object.
 * Returns a NEW object containing only caller-supplied fields. Does not mutate.
 * Always returns a plain object even for null/undefined input.
 *
 * @param {unknown} raw
 * @returns {object}
 */
export function stripServerGeneratedFields(raw) {
  if (raw === null || raw === undefined || typeof raw !== 'object') return {};
  const cleaned = { ...raw };
  for (const key of SERVER_FIELDS) delete cleaned[key];
  return cleaned;
}

/**
 * Resolve a unique name against an existing-names list. Case-insensitive,
 * trimmed comparison. Suffixes with ' (imported)', ' (imported 2)', etc.
 *
 * @param {string} name     incoming name
 * @param {string[]} existingNames  current persona names (case variations preserved)
 * @returns {string} a name that does not collide with existingNames
 */
export function resolveUniqueName(name, existingNames) {
  const lower = (s) => s.trim().toLowerCase();
  const taken = new Set(existingNames.map(lower));
  if (!taken.has(lower(name))) return name;

  const candidate = `${name} (imported)`;
  if (!taken.has(lower(candidate))) return candidate;

  let n = 2;
  while (taken.has(lower(`${name} (imported ${n})`))) n++;
  return `${name} (imported ${n})`;
}
