// ─── Persona Import/Export Routes ─────────────────────────────────────────────
// Two endpoints for persona portability:
//   GET  /api/personas/export  (PIO-01) — download all custom personas as JSON
//   POST /api/personas/import  (PIO-02/03/04) — ingest a previously-exported file,
//        regenerate cp_* IDs, suffix duplicate names, return partial-failure summary
//
// CRITICAL: This router MUST be mounted BEFORE the /personas/:id sub-router in
// src/routes/index.js; otherwise GET /api/personas/export would be captured by the
// existing GET /:id handler and returned as 404 (see 09-RESEARCH Pitfall 2).

import express, { Router } from 'express';
import { importLimiter } from '../middleware/rateLimiter.js';
import { importBodySchema, stripServerGeneratedFields, resolveUniqueName } from '../schemas/personaImportSchema.js';
import { personaCreateSchema } from '../schemas/personaSchema.js';
import { getPersonas, createPersona } from '../services/personaStore.js';
import { parseOrThrow } from './helpers.js';

const router = Router();

const MAX_IMPORT_SIZE = 200; // 09-CONTEXT.md size limit

// Route-level JSON parser override. The global server.js limit is 10KB (protects
// most endpoints against abuse), but an import envelope of 200 personas — each
// potentially carrying a holdings array — can reach ~400KB. This override lets
// the handler's MAX_IMPORT_SIZE check emit a clean 413 IMPORT_TOO_LARGE rather
// than body-parser's generic PayloadTooLargeError.
const importJsonParser = express.json({ limit: '500kb' });

// ─── GET /api/personas/export (PIO-01) ───────────────────────────────────────
router.get('/export', async (_req, res, next) => {
  try {
    const personas = await getPersonas(); // custom personas only — presets never in store
    const envelope = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      count: personas.length,
      personas,
    };
    const dateStr = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="apds-personas-${dateStr}.json"`);
    res.json(envelope);
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/personas/import (PIO-02/03/04) ────────────────────────────────
router.post('/import', importJsonParser, importLimiter, async (req, res, next) => {
  try {
    // Envelope-level validation — accepts either { personas: [...] } or bare [...]
    const parsed = parseOrThrow(importBodySchema, req.body);
    const incoming = Array.isArray(parsed) ? parsed : parsed.personas;

    // Size cap (defense-in-depth, single-user dashboard)
    if (incoming.length > MAX_IMPORT_SIZE) {
      return res.status(413).json({
        status: 413,
        message: `Import exceeds max of ${MAX_IMPORT_SIZE} personas`,
        code: 'IMPORT_TOO_LARGE',
      });
    }

    const summary = { imported: 0, skipped: 0, errors: [] };

    for (let i = 0; i < incoming.length; i++) {
      const raw = incoming[i];
      let rawName = null;
      try {
        // Strip server-generated fields BEFORE validating (Pitfall 6)
        const cleaned = stripServerGeneratedFields(raw);
        rawName = cleaned?.name ?? null;

        // Per-row validation — ZodError → ValidationError via parseOrThrow
        const validated = parseOrThrow(personaCreateSchema, cleaned);

        // Name-collision suffixing (re-read on each iteration so names created
        // earlier in THIS batch are visible for collision resolution)
        const existing = await getPersonas();
        const existingNames = existing.map(p => p.name);
        const uniqueName = resolveUniqueName(validated.name, existingNames);

        // Create — server re-generates cp_{uuid} ID, capitalLabel, deployConfig, timestamps
        await createPersona({ ...validated, name: uniqueName });
        summary.imported++;
      } catch (err) {
        summary.errors.push({
          index: i,
          name: rawName,
          reason: err?.message ?? String(err),
        });
        summary.skipped++;
      }
    }

    // Always 200 — partial failures live in summary.errors (Pattern 3)
    res.status(200).json(summary);
  } catch (err) {
    // Top-level envelope parse failure → 422 via errorHandler (ValidationError)
    next(err);
  }
});

export default router;
