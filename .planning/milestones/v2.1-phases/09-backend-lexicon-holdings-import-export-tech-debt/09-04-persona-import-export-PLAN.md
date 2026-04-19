---
plan_id: "09-04"
phase: "09-backend-lexicon-holdings-import-export-tech-debt"
wave: 2
depends_on: ["09-01"]
requirements: ["PIO-01", "PIO-02", "PIO-03", "PIO-04"]
files_modified:
  - "src/middleware/rateLimiter.js"
  - "src/routes/index.js"
  - "package.json"
files_created:
  - "src/schemas/personaImportSchema.js"
  - "src/routes/personasImportExport.js"
  - "tests/personaImportExport.test.mjs"
  - "tests/personaImportExport.spec.mjs"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    - "GET /api/personas/export returns a JSON attachment containing all custom personas; Content-Disposition header present with filename apds-personas-{YYYY-MM-DD}.json"
    - "POST /api/personas/import ingests an exported JSON file, regenerates cp_* IDs, and suffixes duplicate names with ' (imported)', ' (imported 2)', ... until unique"
    - "Import returns HTTP 200 with { imported: N, skipped: M, errors: [{index, name, reason}] } summary even on partial failure"
    - "Import endpoint is rate-limited (5 req/min per IP) and capped at 200 personas per request (returns 413 above cap)"
    - "Route mount order in src/routes/index.js places personasImportExport BEFORE personas so GET /api/personas/export is not captured by GET /api/personas/:id"
  artifacts:
    - path: "src/schemas/personaImportSchema.js"
      provides: "Zod union schema for import body (envelope OR bare array); strip-fields helper"
      exports: ["importBodySchema", "stripServerGeneratedFields"]
    - path: "src/routes/personasImportExport.js"
      provides: "GET /export and POST /import handlers with Content-Disposition header, name-collision suffixing, per-row error catch-and-continue"
    - path: "src/middleware/rateLimiter.js"
      provides: "New importLimiter (5 req/min per IP)"
      exports: ["importLimiter"]
    - path: "src/routes/index.js"
      provides: "personasImportExport router mounted at /personas BEFORE the existing personas router"
    - path: "tests/personaImportExport.test.mjs"
      provides: "Unit tests for stripServerGeneratedFields, importBodySchema, name-collision helper, partial-failure summary shape"
    - path: "tests/personaImportExport.spec.mjs"
      provides: "E2E tests for export Content-Disposition, import roundtrip, partial-failure summary, duplicate-name suffix, size-limit 413"
  key_links:
    - from: "src/routes/index.js"
      to: "src/routes/personasImportExport.js"
      via: "router.use('/personas', personasImportExport) BEFORE router.use('/personas', personas)"
      pattern: "personasImportExport\\);\\s*\\n\\s*router\\.use\\('/personas', personas"
    - from: "src/routes/personasImportExport.js"
      to: "src/services/personaStore.js"
      via: "named imports getPersonas + createPersona"
      pattern: "from '../services/personaStore.js'"
    - from: "src/routes/personasImportExport.js"
      to: "src/schemas/personaImportSchema.js"
      via: "named imports importBodySchema + stripServerGeneratedFields"
      pattern: "from '../schemas/personaImportSchema.js'"
---

<objective>
Add two endpoints for persona portability: **GET /api/personas/export** (downloads a JSON file containing all custom personas with a `Content-Disposition: attachment` header; PIO-01) and **POST /api/personas/import** (ingests a previously-exported JSON file or a bare array, regenerates `cp_*` IDs, applies name-collision suffixing, and returns a partial-failure summary; PIO-02, PIO-03, PIO-04). Ship them as a separate sub-router `src/routes/personasImportExport.js` mounted BEFORE the existing `personas` router so `/export` and `/import` are not captured by the existing `GET /:id` handler. Add a dedicated `importLimiter` (5 req/min per IP). Cap imports at 200 personas per request (413 above cap).

Purpose: Enables users to back up and restore custom personas across machines without hand-editing `data/personas.json`. The envelope format + strip-incoming-IDs design prevents cross-machine ID collisions and makes the file round-trippable.

Output: New schema file, new router file, new middleware addition, new unit tests, new E2E tests, `package.json` `test:unit` script updated to include the new unit-test file, and `src/routes/index.js` updated with the critical route mount order.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-01-holding-schema-persona-schema-PLAN.md
@src/routes/index.js
@src/routes/personas.js
@src/middleware/rateLimiter.js
@src/services/personaStore.js
@src/schemas/personaSchema.js
@src/routes/helpers.js

<interfaces>
<!-- src/routes/index.js — CURRENT MOUNT ORDER (line 23 is the existing personas mount): -->
```javascript
router.use('/portfolios', portfolios);
router.use('/watchlists', watchlists);
router.use('/personas', personas);                        // EXISTING
router.use('/forecast', forecast);
router.use('/signals', signals);
```

<!-- The new personasImportExport router MUST be mounted BEFORE the line that mounts `personas`: -->
```javascript
router.use('/personas', personasImportExport);            // NEW — MUST COME FIRST
router.use('/personas', personas);                        // EXISTING
```

<!-- rateLimiter pattern (VERBATIM from src/middleware/rateLimiter.js:13-19 — `quotesLimiter`): -->
```javascript
export const quotesLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Quote requests throttled — try again shortly.', code: 'RATE_LIMITED' },
});
```

<!-- parseOrThrow helper (src/routes/helpers.js:11-21) converts ZodError → ValidationError (422). -->

<!-- personaCreateSchema (post-09-01) accepts optional `holdings` — exactly what import needs. -->

<!-- createPersona signature (post-09-03) accepts optional `holdings` and validates weight-sum. -->
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: importLimiter middleware + personaImportSchema with unit tests (RED → GREEN)</name>
  <files>src/middleware/rateLimiter.js, src/schemas/personaImportSchema.js, tests/personaImportExport.test.mjs, package.json</files>
  <read_first>
    - src/middleware/rateLimiter.js (CURRENT — add importLimiter following the `quotesLimiter` / `newsLimiter` / `forecastLimiter` pattern)
    - src/schemas/personaSchema.js (personaCreateSchema — the per-row validator reused inside the import handler, NOT at the envelope level per Pitfall 7)
    - src/routes/helpers.js (parseOrThrow — used in the router handler; reviewed for patterns)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (sections "Import body shape", "Import per-persona processing", "Import response", "Import size limit", "Rate limiting")
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pattern 3 "Batch Import — 200 with Summary vs 207"; Pitfall 6 "Strip-fields leaks that must happen before Zod validation"; Pitfall 7 "Zod v3 union-type handling")
    - package.json (need to extend `test:unit` script to include `tests/personaImportExport.test.mjs`)
  </read_first>
  <behavior>
    - Test A: `importLimiter` is a middleware function (typeof function).
    - Test B: `importBodySchema.parse({ personas: [] })` succeeds (envelope form with empty personas — envelope-level only; per-row validation happens in the handler).
    - Test C: `importBodySchema.parse([])` succeeds (bare array form).
    - Test D: `importBodySchema.parse({ personas: 'not-an-array' })` fails.
    - Test E: `importBodySchema.parse({ wrong: 'object' })` fails (no `personas` key AND not an array).
    - Test F: `stripServerGeneratedFields({ id:'cp_X', name:'N', capital:1, riskTolerance:'moderate', investorType:'retail', capitalLabel:'$1', createdAt:'t', updatedAt:'t', deployConfig:{foo:'bar'}, holdings:[{ticker:'SPY',weight:1.0}] })` returns an object with exactly `{ name, capital, riskTolerance, investorType, holdings }` — all server-generated fields stripped, caller-supplied kept.
    - Test G: `stripServerGeneratedFields(null)` and `stripServerGeneratedFields(undefined)` both return `{}` without throwing.
    - Test H: `stripServerGeneratedFields({})` returns `{}`.
    - Test I (name-collision helper `resolveUniqueName`): given `existingNames = ['Foo', 'foo (imported)']`, calling `resolveUniqueName('Foo', existingNames)` returns `'Foo (imported 2)'` (case-insensitive comparison, first-available-suffix behaviour).
  </behavior>
  <action>
    Step 1 — Modify `src/middleware/rateLimiter.js`. APPEND a new `importLimiter` following the existing pattern, right at the end of the file:

    ```javascript

    // Persona import limiter — import is expensive (up to 200 personas × disk I/O).
    // 5 imports / minute per IP.
    export const importLimiter = rateLimit({
      windowMs: 60 * 1000,
      limit: 5,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { status: 429, message: 'Import throttled — try again in a minute.', code: 'RATE_LIMITED' },
    });
    ```

    Step 2 — Create `src/schemas/personaImportSchema.js`. EXACT content:

    ```javascript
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

      let candidate = `${name} (imported)`;
      if (!taken.has(lower(candidate))) return candidate;

      let n = 2;
      while (taken.has(lower(`${name} (imported ${n})`))) n++;
      return `${name} (imported ${n})`;
    }
    ```

    Step 3 — Create `tests/personaImportExport.test.mjs` with the RED assertions from the `<behavior>` block. EXACT content:

    ```javascript
    import { test, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { importBodySchema, stripServerGeneratedFields, resolveUniqueName } from '../src/schemas/personaImportSchema.js';
    import { importLimiter } from '../src/middleware/rateLimiter.js';

    describe('importLimiter middleware (PIO-03 rate limit)', () => {
      test('is a middleware function', () => {
        assert.equal(typeof importLimiter, 'function');
      });
    });

    describe('importBodySchema (PIO-02 envelope validation)', () => {
      test('accepts envelope form { personas: [] }', () => {
        const r = importBodySchema.parse({ personas: [] });
        assert.ok(r);
      });

      test('accepts envelope with schemaVersion / exportedAt / count metadata', () => {
        const r = importBodySchema.parse({
          schemaVersion: 1,
          exportedAt: '2026-04-19T00:00:00Z',
          count: 0,
          personas: [],
        });
        assert.ok(r);
      });

      test('accepts bare array form []', () => {
        const r = importBodySchema.parse([]);
        assert.ok(Array.isArray(r));
      });

      test('rejects personas:"not-an-array"', () => {
        assert.throws(() => importBodySchema.parse({ personas: 'not-an-array' }));
      });

      test('rejects object without personas key and not an array', () => {
        assert.throws(() => importBodySchema.parse({ wrong: 'object' }));
      });

      test('envelope uses z.unknown() inside personas (per-row deferred)', () => {
        // A malformed persona inside the array is NOT rejected at envelope level
        const r = importBodySchema.parse({ personas: [{ garbage: true }, 42, null] });
        assert.ok(r);
      });
    });

    describe('stripServerGeneratedFields (PIO-02 field stripping)', () => {
      test('removes id/createdAt/updatedAt/capitalLabel/deployConfig; keeps caller-supplied fields', () => {
        const raw = {
          id: 'cp_old-id',
          name: 'N',
          capital: 1e6,
          riskTolerance: 'moderate',
          investorType: 'retail',
          capitalLabel: '$1M',
          createdAt: '2020-01-01T00:00:00Z',
          updatedAt: '2020-01-01T00:00:00Z',
          deployConfig: { sabotage: 9999 },
          holdings: [{ ticker: 'SPY', weight: 1.0 }],
          description: 'd',
        };
        const cleaned = stripServerGeneratedFields(raw);
        assert.equal(cleaned.id, undefined);
        assert.equal(cleaned.createdAt, undefined);
        assert.equal(cleaned.updatedAt, undefined);
        assert.equal(cleaned.capitalLabel, undefined);
        assert.equal(cleaned.deployConfig, undefined);
        assert.equal(cleaned.name, 'N');
        assert.equal(cleaned.capital, 1e6);
        assert.equal(cleaned.riskTolerance, 'moderate');
        assert.equal(cleaned.investorType, 'retail');
        assert.equal(cleaned.description, 'd');
        assert.ok(Array.isArray(cleaned.holdings));
      });

      test('returns {} for null input', () => {
        assert.deepEqual(stripServerGeneratedFields(null), {});
      });

      test('returns {} for undefined input', () => {
        assert.deepEqual(stripServerGeneratedFields(undefined), {});
      });

      test('returns {} for empty object input', () => {
        assert.deepEqual(stripServerGeneratedFields({}), {});
      });

      test('does not mutate the original object', () => {
        const raw = { id: 'cp_x', name: 'N' };
        stripServerGeneratedFields(raw);
        assert.equal(raw.id, 'cp_x', 'original still has id (not mutated)');
      });
    });

    describe('resolveUniqueName (PIO-04 idempotency)', () => {
      test('returns name unchanged when no collision', () => {
        assert.equal(resolveUniqueName('Alpha', ['Beta', 'Gamma']), 'Alpha');
      });

      test('adds (imported) on first collision', () => {
        assert.equal(resolveUniqueName('Alpha', ['Alpha']), 'Alpha (imported)');
      });

      test('adds (imported 2) when (imported) already taken', () => {
        assert.equal(resolveUniqueName('Alpha', ['Alpha', 'Alpha (imported)']), 'Alpha (imported 2)');
      });

      test('adds (imported 3) when 1 and 2 taken', () => {
        assert.equal(
          resolveUniqueName('Alpha', ['Alpha', 'Alpha (imported)', 'Alpha (imported 2)']),
          'Alpha (imported 3)'
        );
      });

      test('case-insensitive collision detection', () => {
        // 'FOO' collides with 'foo' (case-insensitive match via .toLowerCase comparison)
        assert.equal(resolveUniqueName('FOO', ['foo']), 'FOO (imported)');
      });
    });
    ```

    Step 4 — Extend `package.json` `test:unit` script to include `tests/personaImportExport.test.mjs`. Find the `"test:unit":` line and append ` tests/personaImportExport.test.mjs` (keeping the existing `tests/lmLexicon.test.mjs` insertion from Plan 09-02 intact). Expected final value:

    ```
    "test:unit": "node --test tests/schemas.test.mjs tests/stress.test.mjs tests/portfolioStore.test.mjs tests/personaStore.test.mjs tests/personaResolver.test.mjs tests/reportBuilder.test.mjs tests/env.test.mjs tests/rateLimiter.test.mjs tests/historicalCache.test.mjs tests/forecastSchema.test.mjs tests/forecastService.test.mjs tests/newsService.test.mjs tests/signalsSchema.test.mjs tests/signalService.test.mjs tests/lmLexicon.test.mjs tests/personaImportExport.test.mjs tests/version.test.mjs",
    ```

    Step 5 — Run `node --test tests/personaImportExport.test.mjs`. All tests MUST pass (both the middleware existence check and the schema/helper tests — this plan's unit file doesn't need RED→GREEN separation because all the code under test was just written together). Then run `npm run test:unit` for full regression.

    Step 6 — Commit with `feat(09-04): add importLimiter + personaImportSchema + strip/resolveName helpers (PIO-02/03/04 foundation)`.
  </action>
  <verify>
    <automated>node --test tests/personaImportExport.test.mjs && npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "export const importLimiter" src/middleware/rateLimiter.js` returns 1 match.
    - `grep -n "limit: 5" src/middleware/rateLimiter.js` returns at least 1 match (importLimiter's 5/min rate).
    - `src/schemas/personaImportSchema.js` exists with `grep -n "export const importBodySchema" src/schemas/personaImportSchema.js` returning 1 match.
    - `grep -n "export function stripServerGeneratedFields" src/schemas/personaImportSchema.js` returns 1 match.
    - `grep -n "export function resolveUniqueName" src/schemas/personaImportSchema.js` returns 1 match.
    - `grep -n "tests/personaImportExport.test.mjs" package.json` returns 1 match in the `test:unit` script value.
    - `node --test tests/personaImportExport.test.mjs` exits 0 (all 5 describe blocks green).
    - `npm run test:unit` exits 0 with no regressions.
  </acceptance_criteria>
  <done>Rate limiter, schema, strip helper, and resolveUniqueName helper shipped with full unit-test coverage. Foundation ready for the router handlers in Task 2.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: GET /export + POST /import handlers + route mount order (PIO-01, PIO-02, PIO-03, PIO-04)</name>
  <files>src/routes/personasImportExport.js, src/routes/index.js</files>
  <read_first>
    - src/routes/index.js (CURRENT — line 23 mounts `personas`; the new router MUST be added BEFORE this)
    - src/routes/personas.js (CURRENT — patterns to follow: try/catch + next(err), parseOrThrow, PERSONAS import)
    - src/services/personaStore.js (getPersonas + createPersona — now accepting optional holdings after 09-03)
    - src/schemas/personaSchema.js (personaCreateSchema — per-row validation)
    - src/schemas/personaImportSchema.js (from Task 1 — importBodySchema + stripServerGeneratedFields + resolveUniqueName)
    - src/middleware/rateLimiter.js (importLimiter from Task 1; apiLimiter is GLOBAL — already applied in server.js so the export route inherits that)
    - src/routes/helpers.js (parseOrThrow)
    - src/errors/AppError.js (AppError / ValidationError — but per Pattern 3 the 413 response is direct, NOT a thrown AppError)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (sections "Endpoints", "Route placement", "Route registration order (CRITICAL)", "Export envelope", "Export scope", "Import body shape", "Import per-persona processing", "Import response", "Import size limit")
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pattern 5 "Content-Disposition JSON Attachment Download"; Pitfall 2 "Route mount order"; Pitfall 6 "Strip-fields leaks")
  </read_first>
  <action>
    Step 1 — Create `src/routes/personasImportExport.js`. EXACT content:

    ```javascript
    // ─── Persona Import/Export Routes ─────────────────────────────────────────────
    // Two endpoints for persona portability:
    //   GET  /api/personas/export  (PIO-01) — download all custom personas as JSON
    //   POST /api/personas/import  (PIO-02/03/04) — ingest a previously-exported file,
    //        regenerate cp_* IDs, suffix duplicate names, return partial-failure summary
    //
    // CRITICAL: This router MUST be mounted BEFORE the /personas/:id sub-router in
    // src/routes/index.js; otherwise GET /api/personas/export would be captured by the
    // existing GET /:id handler and returned as 404 (see 09-RESEARCH Pitfall 2).

    import { Router } from 'express';
    import { importLimiter } from '../middleware/rateLimiter.js';
    import { importBodySchema, stripServerGeneratedFields, resolveUniqueName } from '../schemas/personaImportSchema.js';
    import { personaCreateSchema } from '../schemas/personaSchema.js';
    import { getPersonas, createPersona } from '../services/personaStore.js';
    import { parseOrThrow } from './helpers.js';

    const router = Router();

    const MAX_IMPORT_SIZE = 200; // 09-CONTEXT.md size limit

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
    router.post('/import', importLimiter, async (req, res, next) => {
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
    ```

    Step 2 — Modify `src/routes/index.js` to mount the new router BEFORE the existing `personas` sub-router. Concretely, add the import line AND the mount line in the right places.

    Add to the imports block (after line 7 `import personas from './personas.js';` — on a new line right after):
    ```javascript
    import personasImportExport from './personasImportExport.js';
    ```

    In the mount block, REPLACE the existing line `router.use('/personas', personas);` (line 23) with the TWO-LINE sequence:
    ```javascript
    // CRITICAL ORDER: personasImportExport mounts /export and /import as literal segments.
    // These MUST be registered BEFORE the /:id handler in `personas`, otherwise Express
    // would dispatch "export"/"import" as if they were persona IDs (Pitfall 2 in 09-RESEARCH).
    router.use('/personas', personasImportExport);
    router.use('/personas', personas);
    ```

    The resulting mount section in `src/routes/index.js` must be (with all other mounts preserved):
    ```javascript
    router.use(health);
    router.use(quotes);
    router.use(reports);
    router.use(version);

    router.use('/portfolios', portfolios);
    router.use('/watchlists', watchlists);
    // CRITICAL ORDER: personasImportExport mounts /export and /import as literal segments.
    // These MUST be registered BEFORE the /:id handler in `personas`, otherwise Express
    // would dispatch "export"/"import" as if they were persona IDs (Pitfall 2 in 09-RESEARCH).
    router.use('/personas', personasImportExport);
    router.use('/personas', personas);
    router.use('/forecast', forecast);
    router.use('/signals', signals);
    ```

    Step 3 — Smoke-test with a running server: `npm start`, then:
    - `curl -v http://localhost:5000/api/personas/export` should return 200 AND `Content-Disposition: attachment; filename="apds-personas-YYYY-MM-DD.json"` in headers AND `{ schemaVersion: 1, exportedAt: ..., count: N, personas: [...] }` in body.
    - `curl -X POST http://localhost:5000/api/personas/import -H 'Content-Type: application/json' -d '{"personas":[]}'` should return 200 `{ imported: 0, skipped: 0, errors: [] }`.

    Step 4 — Commit with `feat(09-04): add GET /personas/export + POST /personas/import endpoints (PIO-01/02/03/04)`.
  </action>
  <verify>
    <automated>node --test tests/personaImportExport.test.mjs && npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `src/routes/personasImportExport.js` exists and `grep -n "router.get('/export'" src/routes/personasImportExport.js` returns 1 match.
    - `grep -n "router.post('/import', importLimiter" src/routes/personasImportExport.js` returns 1 match (rate-limit middleware is attached to the import route).
    - `grep -n "Content-Disposition" src/routes/personasImportExport.js` returns 1 match.
    - `grep -n "IMPORT_TOO_LARGE" src/routes/personasImportExport.js` returns 1 match (size-cap 413 code).
    - `grep -n "personasImportExport" src/routes/index.js` returns at least 2 matches (import + mount).
    - In `src/routes/index.js`, the line `router.use('/personas', personasImportExport);` appears BEFORE `router.use('/personas', personas);` — verify with `grep -n "router.use('/personas'" src/routes/index.js` and confirm the `personasImportExport` line number is LESS THAN the `personas` line number.
    - `npm run test:unit` exits 0.
    - Manual smoke-test: with a running server, `curl -sI http://localhost:5000/api/personas/export` shows `HTTP/1.1 200 OK` AND a `Content-Disposition: attachment; filename="apds-personas-` header line.
  </acceptance_criteria>
  <done>Both endpoints functional; mount order critical-path handled; smoke-test via curl confirms export returns attachment + import accepts JSON body.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: E2E coverage — export + import roundtrip, partial failure, size limit, duplicate suffix (PIO-01..04)</name>
  <files>tests/personaImportExport.spec.mjs</files>
  <read_first>
    - tests/personas.spec.mjs (Playwright patterns — BASE constant, safeDelete helper, test.describe + test structure)
    - src/routes/personasImportExport.js (from Task 2 — the routes under test)
    - src/services/personaStore.js (createPersona signature + valid persona shape)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (section "Endpoints" through "Rate limiting")
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pattern 2 "Route-Mount Ordering for Static-vs-Dynamic Conflict" — verification test snippet)
  </read_first>
  <behavior>
    - E2E-A (route mount order): `GET /api/personas/export` returns 200 AND `Content-Disposition: attachment` AND filename matches `apds-personas-\d{4}-\d{2}-\d{2}.json` pattern. (Proves the new router wins over `/:id`.)
    - E2E-B (export content): Response body is an envelope with `schemaVersion: 1`, ISO8601 `exportedAt`, numeric `count`, and `personas: [...]`.
    - E2E-C (roundtrip): Export the current personas, then POST the exact export envelope to /import. Summary shows `imported === count`, `skipped === 0`, `errors === []`. The newly-imported personas have names suffixed with ` (imported)` because the originals are still there.
    - E2E-D (PIO-02 ID regeneration): Exported persona IDs are different from the imported persona IDs (IDs are regenerated on import; all still start with `cp_`).
    - E2E-E (PIO-03 partial failure): Import a payload with TWO personas — one valid, one missing required fields. Response is 200; `imported === 1`, `skipped === 1`, `errors.length === 1`, `errors[0].index === 1`, `errors[0].reason` is a non-empty string.
    - E2E-F (PIO-04 duplicate-name suffix): Import the SAME valid persona twice in the same request; the second one should be suffixed with ` (imported 2)` (because the first create produced ` (imported)` already).
    - E2E-G (size limit 413): Import an array of 201 objects. Response is 413 with `code: 'IMPORT_TOO_LARGE'`.
    - E2E-H (bare array form): Import `[ {valid persona} ]` (not wrapped in envelope). Response is 200 with `imported: 1`.
    - E2E-I (top-level bad body): Import a string or missing body. Response is 422 with `code: 'VALIDATION_ERROR'` (from errorHandler, not 400).
  </behavior>
  <action>
    Create `tests/personaImportExport.spec.mjs`. EXACT content:

    ```javascript
    import { test, expect } from '@playwright/test';

    const BASE = 'http://localhost:5000';
    const runId = Date.now();

    async function safeDelete(request, id) {
      if (!id) return;
      try { await request.delete(`${BASE}/api/personas/${id}`); } catch { /* ignore */ }
    }

    async function cleanupMany(request, ids) {
      for (const id of ids) await safeDelete(request, id);
    }

    // ─── GET /api/personas/export (PIO-01) ───────────────────────────────────────

    test.describe('API: GET /api/personas/export (PIO-01)', () => {
      test('returns 200 with Content-Disposition attachment header (route mount order)', async ({ request }) => {
        const res = await request.get(`${BASE}/api/personas/export`);
        expect(res.status()).toBe(200);
        const disposition = res.headers()['content-disposition'];
        expect(disposition).toBeDefined();
        expect(disposition).toMatch(/attachment;\s*filename="apds-personas-\d{4}-\d{2}-\d{2}\.json"/);
      });

      test('returns envelope with schemaVersion, exportedAt, count, personas', async ({ request }) => {
        const res = await request.get(`${BASE}/api/personas/export`);
        const body = await res.json();
        expect(body.schemaVersion).toBe(1);
        expect(typeof body.exportedAt).toBe('string');
        expect(body.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
        expect(typeof body.count).toBe('number');
        expect(Array.isArray(body.personas)).toBe(true);
        expect(body.personas.length).toBe(body.count);
      });

      test('excludes preset personas (only custom cp_* entries)', async ({ request }) => {
        const res = await request.get(`${BASE}/api/personas/export`);
        const body = await res.json();
        for (const p of body.personas) {
          expect(p.id).toMatch(/^cp_/);
        }
      });
    });

    // ─── POST /api/personas/import (PIO-02/03/04) ────────────────────────────────

    test.describe('API: POST /api/personas/import (PIO-02/03/04)', () => {
      test('PIO-02 roundtrip: exported personas can be re-imported with new cp_* IDs', async ({ request }) => {
        // Seed one custom persona so export is non-empty
        const seedRes = await request.post(`${BASE}/api/personas`, {
          data: {
            name: `E2E Roundtrip ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'moderate',
            investorType: 'retail',
          },
        });
        const seed = await seedRes.json();
        const createdIds = [seed.id];

        try {
          const exportRes = await request.get(`${BASE}/api/personas/export`);
          const envelope = await exportRes.json();
          const originalIds = envelope.personas.map(p => p.id);

          // Re-import the same envelope
          const importRes = await request.post(`${BASE}/api/personas/import`, {
            data: envelope,
          });
          expect(importRes.status()).toBe(200);
          const summary = await importRes.json();
          expect(summary.imported).toBe(envelope.count);
          expect(summary.skipped).toBe(0);
          expect(summary.errors).toEqual([]);

          // Confirm new IDs are different AND suffixed names
          const listRes = await request.get(`${BASE}/api/personas`);
          const list = await listRes.json();
          const imported = list.filter(p => /\(imported\)$/.test(p.name));
          expect(imported.length).toBeGreaterThanOrEqual(envelope.count);
          for (const imp of imported) {
            expect(originalIds.includes(imp.id)).toBe(false);
            expect(imp.id).toMatch(/^cp_/);
            createdIds.push(imp.id);
          }
        } finally {
          await cleanupMany(request, createdIds);
        }
      });

      test('PIO-03 partial failure: returns 200 with errors array, imported + skipped totals', async ({ request }) => {
        const createdIds = [];
        try {
          const res = await request.post(`${BASE}/api/personas/import`, {
            data: {
              personas: [
                {
                  name: `E2E Partial OK ${runId}`,
                  capital: 1_000_000,
                  riskTolerance: 'moderate',
                  investorType: 'retail',
                },
                {
                  // Missing required fields — should fail per-row validation
                  name: 'E2E Partial BAD',
                  // capital missing
                  // riskTolerance missing
                  // investorType missing
                },
              ],
            },
          });
          expect(res.status()).toBe(200);
          const summary = await res.json();
          expect(summary.imported).toBe(1);
          expect(summary.skipped).toBe(1);
          expect(summary.errors.length).toBe(1);
          expect(summary.errors[0].index).toBe(1);
          expect(typeof summary.errors[0].reason).toBe('string');

          // Track the imported one for cleanup
          const list = await request.get(`${BASE}/api/personas`).then(r => r.json());
          const ok = list.find(p => p.name.startsWith(`E2E Partial OK ${runId}`));
          if (ok) createdIds.push(ok.id);
        } finally {
          await cleanupMany(request, createdIds);
        }
      });

      test('PIO-04 duplicate-name suffix chain: (imported), (imported 2), (imported 3)', async ({ request }) => {
        const createdIds = [];
        const name = `E2E DupName ${runId}`;
        try {
          // Create original
          const origRes = await request.post(`${BASE}/api/personas`, {
            data: { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
          });
          const orig = await origRes.json();
          createdIds.push(orig.id);

          // Import the SAME name 3 times in one request — all must succeed via suffixing
          const res = await request.post(`${BASE}/api/personas/import`, {
            data: {
              personas: [
                { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
                { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
                { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
              ],
            },
          });
          expect(res.status()).toBe(200);
          const summary = await res.json();
          expect(summary.imported).toBe(3);
          expect(summary.skipped).toBe(0);

          // Verify the suffixed names exist
          const list = await request.get(`${BASE}/api/personas`).then(r => r.json());
          const suffixed = list.filter(p => p.name.startsWith(name) && p.id !== orig.id);
          expect(suffixed.length).toBe(3);
          const names = suffixed.map(p => p.name).sort();
          expect(names).toContain(`${name} (imported)`);
          expect(names).toContain(`${name} (imported 2)`);
          expect(names).toContain(`${name} (imported 3)`);
          for (const s of suffixed) createdIds.push(s.id);
        } finally {
          await cleanupMany(request, createdIds);
        }
      });

      test('size limit: 201 entries returns 413 IMPORT_TOO_LARGE', async ({ request }) => {
        const personas = Array.from({ length: 201 }, (_, i) => ({
          name: `Bulk ${runId} ${i}`,
          capital: 1e6,
          riskTolerance: 'moderate',
          investorType: 'retail',
        }));
        const res = await request.post(`${BASE}/api/personas/import`, {
          data: { personas },
        });
        expect(res.status()).toBe(413);
        const body = await res.json();
        expect(body.code).toBe('IMPORT_TOO_LARGE');
        expect(body.message).toMatch(/200/);
      });

      test('bare array body form is accepted', async ({ request }) => {
        const createdIds = [];
        try {
          const res = await request.post(`${BASE}/api/personas/import`, {
            data: [
              {
                name: `E2E BareArray ${runId}`,
                capital: 1_000_000,
                riskTolerance: 'aggressive',
                investorType: 'retail',
              },
            ],
          });
          expect(res.status()).toBe(200);
          const summary = await res.json();
          expect(summary.imported).toBe(1);

          const list = await request.get(`${BASE}/api/personas`).then(r => r.json());
          const found = list.find(p => p.name.startsWith(`E2E BareArray ${runId}`));
          if (found) createdIds.push(found.id);
        } finally {
          await cleanupMany(request, createdIds);
        }
      });

      test('malformed body returns 422 VALIDATION_ERROR (top-level envelope fail)', async ({ request }) => {
        const res = await request.post(`${BASE}/api/personas/import`, {
          data: { personas: 'not-an-array' },
        });
        expect(res.status()).toBe(422);
        const body = await res.json();
        expect(body.code).toBe('VALIDATION_ERROR');
      });
    });
    ```

    Run `npx playwright test tests/personaImportExport.spec.mjs` with the server running. All tests must pass.

    Commit with `test(09-04): E2E coverage for persona import/export (PIO-01/02/03/04)`.
  </action>
  <verify>
    <automated>npx playwright test tests/personaImportExport.spec.mjs</automated>
  </verify>
  <acceptance_criteria>
    - `tests/personaImportExport.spec.mjs` exists.
    - `grep -n "Content-Disposition" tests/personaImportExport.spec.mjs` returns at least 1 match.
    - `grep -n "IMPORT_TOO_LARGE" tests/personaImportExport.spec.mjs` returns 1 match.
    - `grep -n "(imported 2)" tests/personaImportExport.spec.mjs` returns at least 1 match.
    - `grep -n "(imported 3)" tests/personaImportExport.spec.mjs` returns at least 1 match.
    - `npx playwright test tests/personaImportExport.spec.mjs` exits 0 with the server running.
    - The PIO-04 duplicate-name test asserts all 3 suffixed names (`(imported)`, `(imported 2)`, `(imported 3)`) exist after a single import request.
  </acceptance_criteria>
  <done>E2E roundtrip, partial-failure summary, duplicate-name suffix chain, size limit, bare-array form, and malformed-body cases all covered; tests pass end-to-end.</done>
</task>

</tasks>

<verification>
- `npm run test:unit` passes (including the new `tests/personaImportExport.test.mjs`).
- `npx playwright test tests/personaImportExport.spec.mjs` passes with the server running.
- `grep -n "router.use('/personas'" src/routes/index.js` output shows `personasImportExport` mounted on an earlier line than `personas`.
- `curl -sI http://localhost:5000/api/personas/export` (when server is running) returns HTTP 200 AND `Content-Disposition: attachment; filename="apds-personas-YYYY-MM-DD.json"`.
- Export excludes presets — `curl -s http://localhost:5000/api/personas/export | jq '.personas | map(.id)'` shows only `cp_*` IDs.
</verification>

<success_criteria>
- GET /api/personas/export returns a downloadable JSON envelope `{ schemaVersion: 1, exportedAt, count, personas }` with a `Content-Disposition: attachment; filename="apds-personas-{YYYY-MM-DD}.json"` header (PIO-01).
- POST /api/personas/import accepts envelope OR bare array, strips incoming `id/createdAt/updatedAt/capitalLabel/deployConfig`, regenerates `cp_*` IDs via `createPersona`, validates per row with `personaCreateSchema` (PIO-02).
- Partial failures return 200 with `{ imported, skipped, errors: [{index, name, reason}] }` summary; catastrophic envelope failures return 422 via errorHandler (PIO-03).
- Duplicate names within or across imports are suffixed with ` (imported)`, ` (imported 2)`, ` (imported 3)`, ... to ensure name uniqueness (PIO-04).
- Import is rate-limited to 5 req/min per IP and capped at 200 personas per request (413 above cap).
- Route mount order in `src/routes/index.js` prevents `/api/personas/export` from being captured by the `/:id` dynamic handler.
</success_criteria>

<output>
After completion, create `.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-04-SUMMARY.md` documenting:
- Files created: `src/schemas/personaImportSchema.js`, `src/routes/personasImportExport.js`, `tests/personaImportExport.test.mjs`, `tests/personaImportExport.spec.mjs`
- Files modified: `src/middleware/rateLimiter.js` (+importLimiter), `src/routes/index.js` (mount order), `package.json` (+test file in test:unit)
- New endpoints: `GET /api/personas/export`, `POST /api/personas/import`
- API contract: export envelope schema, import request shapes (envelope + bare array), partial-failure summary shape, size-limit 413 behaviour
- Route mount order handled: personasImportExport BEFORE personas; verified by E2E test asserting /export returns 200 not 404.
</output>
