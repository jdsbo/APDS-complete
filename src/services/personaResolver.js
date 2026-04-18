// ─── Persona Resolver ─────────────────────────────────────────────────────────
// Unified persona lookup. Callers pass a string id; this function decides whether
// the id is a preset (constants.js) or a custom persona (personaStore). buildReport
// depends on this abstraction — it never knows about the two sources.
//
// Pitfall 2 (PITFALLS.md): buildReport must NOT host dual-source resolution.
// Pitfall 6 (PITFALLS.md): No silent fallback to PERSONAS.retail — unknown IDs throw 404.

import { PERSONAS } from '../config/constants.js';
import { getPersona } from './personaStore.js';
import { NotFoundError } from '../errors/AppError.js';

export async function resolvePersona(id) {
  // Preset-first path: synchronous, no I/O.
  if (id && Object.prototype.hasOwnProperty.call(PERSONAS, id)) {
    return PERSONAS[id];
  }

  // Custom path: load from personas.json.
  const custom = await getPersona(id);
  if (custom) return custom;

  throw new NotFoundError(`Persona ${id} not found`);
}
