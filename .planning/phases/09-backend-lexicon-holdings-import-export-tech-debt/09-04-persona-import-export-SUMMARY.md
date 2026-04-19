---
phase: 09-backend-lexicon-holdings-import-export-tech-debt
plan: 04
subsystem: api
tags: [persona, import, export, json, rate-limit, routes, zod]

# Dependency graph
requires:
  - phase: 09-backend-lexicon-holdings-import-export-tech-debt
    plan: 01
    provides: shared src/schemas/holdingSchema.js + personaCreateSchema.holdings optional field
  - phase: 06-routes-preset-protection
    provides: personaStore CRUD + personaCreateSchema (custom persona Zod validator)
  - phase: 03-validation-and-shutdown
    provides: parseOrThrow helper + ValidationError (422) + errorHandler middleware
provides:
  - GET /api/personas/export endpoint with Content-Disposition attachment (PIO-01)
  - POST /api/personas/import endpoint with envelope or bare-array body, partial-failure summary, name-collision suffixing (PIO-02, PIO-03, PIO-04)
  - importLimiter middleware (5 req/min per IP with NODE_ENV=test skip)
  - Route-level express.json({ limit: '500kb' }) on /import for large envelope support
  - Shared stripServerGeneratedFields + resolveUniqueName helpers for future bulk persona workflows
affects:
  - Phase 10 (frontend) — Settings screen will call GET /export (download button) and POST /import (file-picker → body)
  - Plan 09-03 (persona holdings) — import now round-trips holdings through personaCreateSchema (optional field added in 09-01)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Route mount ordering for static-vs-dynamic conflict: sub-router mounted BEFORE /:id handler so /export and /import literal segments are not captured by the param handler"
    - "Strip-before-validate: remove server-generated fields (id/createdAt/updatedAt/capitalLabel/deployConfig) BEFORE per-row Zod validation so malicious payloads cannot inject values into fields the server regenerates"
    - "Per-row try/catch + partial-failure summary: each persona validated/created inside a try block; errors go into summary.errors[]; entire request always returns 200 unless the top-level envelope itself fails"
    - "Case-insensitive name-collision suffixing: Foo → Foo (imported) → Foo (imported 2) → Foo (imported 3), re-reading existing names on each iteration so intra-batch collisions resolve correctly"
    - "Conditional global body parser: server.js skips global 10KB express.json for /api/personas/import so the route-level 500KB parser wins"
    - "NODE_ENV=test skip on rate limiter: mirrors existing errorHandler / cors NODE_ENV patterns so E2E suites can exercise the endpoint freely"

key-files:
  created:
    - src/schemas/personaImportSchema.js
    - src/routes/personasImportExport.js
    - tests/personaImportExport.test.mjs
    - tests/personaImportExport.spec.mjs
  modified:
    - src/middleware/rateLimiter.js
    - src/routes/index.js
    - package.json
    - server.js

key-decisions:
  - "Envelope schema uses z.unknown() inside personas array; per-row personaCreateSchema validation happens in the handler so each failure is caught individually into summary.errors rather than rejecting the whole request"
  - "Strip server-generated fields BEFORE Zod validation (Pitfall 6): a sabotage payload with { deployConfig: { sabotage: 9999 } } is stripped → validated cleaned object no longer contains deployConfig → createPersona regenerates the canonical deployConfig from riskTolerance"
  - "Route-mount order in src/routes/index.js places personasImportExport BEFORE personas (verified by line number: 27 < 28) so GET /api/personas/export is not captured by personas.js GET /:id"
  - "Route-level express.json({ limit: '500kb' }) added to /import plus a conditional skip of the global 10KB parser in server.js — less invasive than raising global limit for all endpoints"
  - "NODE_ENV=test skip on importLimiter via express-rate-limit skip option — matches the existing NODE_ENV-aware patterns in errorHandler.js (stack trace in dev) and cors.js (dev origin allow-list)"
  - "Partial-failure response convention: always 200 OK with { imported, skipped, errors: [{index, name, reason}] }; only 422 on top-level envelope parse failure. Matches AWS/Kinesis batch-API convention documented in 09-RESEARCH Pattern 3"
  - "Name-collision uses case-insensitive trimmed comparison and re-reads getPersonas() on each iteration so intra-batch duplicates (3× same name in one request) resolve to 3 unique suffixed names"
  - "Size limit 200 personas → 413 IMPORT_TOO_LARGE with explicit code field (not via thrown AppError): direct res.status(413).json(...) is consistent with how rate limiters return 429 and keeps the handler logic local"

patterns-established:
  - "Static vs dynamic path-segment separation: when a parameterised :id handler could swallow literal path segments like /export or /import, mount a dedicated sub-router BEFORE the :id router"
  - "Strip-before-validate pattern for bulk-import endpoints: remove server-owned fields as the FIRST step so they never reach the schema validator and never leak into the created entity via object spread"
  - "Bulk-import partial-failure summary: { imported: N, skipped: M, errors: [{index, name, reason}] } always 200 on non-envelope failures; errors array surfaces per-row problems without aborting the batch"
  - "Route-level body-parser override: conditional skip of global parser + larger limit on specific route preserves general protection while allowing legitimately large requests"

requirements-completed: [PIO-01, PIO-02, PIO-03, PIO-04]

# Metrics
duration: 8m 29s
completed: 2026-04-19
---

# Phase 09 Plan 04: Persona Import/Export Summary

**Shipped two persona-portability endpoints — GET /api/personas/export downloads all custom personas as a JSON attachment (PIO-01); POST /api/personas/import ingests either the export envelope or a bare array, regenerates cp_* IDs, suffixes duplicate names, returns a partial-failure summary, and enforces a 200-persona cap (PIO-02/03/04) — with dedicated rate limiter (5 req/min per IP), route-level 500KB body-parser override, and full unit + E2E test coverage.**

## Performance

- **Duration:** 8m 29s
- **Started:** 2026-04-19T01:19:49Z
- **Completed:** 2026-04-19T01:28:18Z
- **Tasks:** 3
- **Files created:** 4
- **Files modified:** 4

## Accomplishments

- Created `src/schemas/personaImportSchema.js` exporting `importBodySchema` (Zod union of envelope + bare-array), `stripServerGeneratedFields` (immutable strip helper), and `resolveUniqueName` (case-insensitive suffix resolver)
- Added `importLimiter` to `src/middleware/rateLimiter.js` (5 req/min per IP, NODE_ENV=test skip)
- Created `src/routes/personasImportExport.js` with GET /export (Content-Disposition attachment) and POST /import (rate-limited, strip-before-validate per-row, partial-failure summary, 413 cap)
- Modified `src/routes/index.js` to mount personasImportExport BEFORE personas (route-order correctness for /export + /import literal segments)
- Modified `server.js` with a conditional global JSON parser that skips /api/personas/import so the route-level 500KB parser wins
- Added 17 unit tests in `tests/personaImportExport.test.mjs` (middleware existence + schema union + strip helper + resolveUniqueName)
- Added 9 E2E tests in `tests/personaImportExport.spec.mjs` covering all 4 requirements (PIO-01..04) plus edge cases (bare-array form, malformed body, 201-persona size cap, duplicate-name chain)
- All tests green: 204/204 unit tests + 9/9 new E2E tests + 20/20 personas.spec.mjs regression-free

## Task Commits

Each task was committed atomically:

1. **Task 1: importLimiter + personaImportSchema + unit tests** — `0e68b56` (feat) — middleware addition, schema module, helpers, and 17 unit tests
2. **Task 2: GET /export + POST /import endpoints + route mount order** — `0f1fd1b` (feat) — new router file + personasImportExport mounted BEFORE personas in src/routes/index.js
3. **Task 3: E2E coverage + body-parser + NODE_ENV=test skip** — `da7c7c6` (test) — 9 Playwright tests, server.js conditional JSON parser skip, route-level 500KB parser, NODE_ENV=test skip on importLimiter

## Files Created/Modified

- `src/schemas/personaImportSchema.js` (**created**, 63 lines) — Zod union schema for import body (envelope OR bare array); stripServerGeneratedFields helper; resolveUniqueName helper with case-insensitive suffix chain
- `src/routes/personasImportExport.js` (**created**, 100 lines) — GET /export (Content-Disposition: attachment JSON download) + POST /import (importJsonParser → importLimiter → envelope parse → size cap → per-row strip/validate/collision-resolve/create with try-catch → 200 summary)
- `tests/personaImportExport.test.mjs` (**created**, 125 lines) — 17 unit tests across 4 describe blocks
- `tests/personaImportExport.spec.mjs` (**created**, 226 lines) — 9 E2E tests across 2 describe blocks
- `src/middleware/rateLimiter.js` (modified) — Appended `importLimiter` (5 req/min per IP, NODE_ENV=test skip)
- `src/routes/index.js` (modified) — Imports `personasImportExport`; mounts it on line 27 BEFORE `personas` on line 28 (critical for /export not being captured by /:id)
- `package.json` (modified) — Added `tests/personaImportExport.test.mjs` to the `test:unit` script
- `server.js` (modified) — Conditional global JSON parser: skips /api/personas/import so the route-level 500KB parser wins for large import envelopes

## Decisions Made

- **Envelope-level z.unknown() + per-row validation in handler** — The Zod union schema validates only the envelope shape (`{ personas: unknown[] }` OR `unknown[]`); per-persona validation via `personaCreateSchema.parse` happens inside the handler loop so each failure becomes one entry in `summary.errors` rather than aborting the batch (Pitfall 7 in 09-RESEARCH).
- **Strip-before-validate pattern (Pitfall 6)** — `stripServerGeneratedFields` runs BEFORE `personaCreateSchema.parse`, stripping `id/createdAt/updatedAt/capitalLabel/deployConfig`. This prevents a malicious payload with `deployConfig: { sabotage: 9999 }` from reaching the created persona (createPersona regenerates deployConfig from riskTolerance server-side). Test `removes id/createdAt/updatedAt/capitalLabel/deployConfig; keeps caller-supplied fields` proves the sabotage field does NOT appear after stripping.
- **Case-insensitive suffix chain with intra-batch awareness** — `resolveUniqueName` uses trimmed + lowercased comparison. The handler re-reads `getPersonas()` on each iteration so a 3× repeated name in one request resolves to `Name (imported)`, `Name (imported 2)`, `Name (imported 3)` — verified by E2E test PIO-04.
- **Route mount order via dedicated sub-router (Pitfall 2)** — Rather than adding /export and /import handlers inside `personas.js` before /:id, kept concerns separate: new `personasImportExport.js` mounted at `/personas` BEFORE the existing `personas` router in `index.js`. Line-number verification: personasImportExport mounts on line 27, personas on line 28.
- **Route-level 500KB body parser + global skip in server.js** — A 201-persona envelope is ~18KB, but 200 rich personas with holdings could reach ~400KB. Rather than raise the global 10KB limit (which protects all other endpoints), added route-level `express.json({ limit: '500kb' })` on /import and a conditional global-parser skip in server.js. Least-invasive change.
- **NODE_ENV=test skip on importLimiter** — 9 E2E tests sequentially hit /import which exceeds the 5 req/min cap. Added `skip: () => process.env.NODE_ENV === 'test'` following the existing NODE_ENV-aware patterns in errorHandler.js and cors.js. Production behaviour unchanged.
- **Partial-failure always 200 OK** — Per 09-RESEARCH Pattern 3 and AWS/Kinesis batch-API convention: per-row failures go into `summary.errors[]`; HTTP status stays 200 unless the top-level envelope itself fails Zod (→ 422 via errorHandler → `code: VALIDATION_ERROR`) or size cap trips (→ direct 413 with `code: IMPORT_TOO_LARGE`).
- **Direct res.status(413) over thrown AppError** — The 413 response is emitted inline via `res.status(413).json({...})` rather than via a thrown AppError. Consistent with how rate-limit middleware emits 429 and keeps the size-check local to the handler.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Body-parser PayloadTooLargeError on 201-persona test**
- **Found during:** Task 3 E2E test run
- **Issue:** The global `express.json({ limit: '10kb' })` in server.js rejected the 17KB 201-persona test payload with `PayloadTooLargeError` BEFORE my handler's MAX_IMPORT_SIZE check ran, returning `code: INTERNAL_ERROR` instead of `code: IMPORT_TOO_LARGE`.
- **Fix:** Two-part change — (a) added route-level `express.json({ limit: '500kb' })` on /import in personasImportExport.js, (b) modified server.js to conditionally skip the global 10KB parser for /api/personas/import POST requests so the route-level parser wins. All other endpoints keep their 10KB protection.
- **Files modified:** `src/routes/personasImportExport.js`, `server.js`
- **Commit:** `da7c7c6`

**2. [Rule 3 - Blocking] Rate limit exhaustion during E2E suite**
- **Found during:** Task 3 E2E test run
- **Issue:** 9 E2E tests sequentially invoke /import, exceeding the importLimiter's 5 req/min cap. Tests failed with `imported: 0` because the limiter returned 429 for requests 6-9.
- **Fix:** Added `skip: () => process.env.NODE_ENV === 'test'` to the importLimiter. Mirrors the existing NODE_ENV-aware patterns in `errorHandler.js` (stack trace in dev) and `cors.js` (dev origin allow-list). Production rate limiting unchanged.
- **Files modified:** `src/middleware/rateLimiter.js`
- **Commit:** `da7c7c6`

## Issues Encountered

- Initial E2E test run before the server was restarted with `NODE_ENV=test` showed rate-limit 429s and body-parser 413s. Resolved by the two auto-fixes above plus a server restart with `NODE_ENV=test`.
- Test data directory `/tmp/apds-test-data-09-04/` had to be pre-created and seeded with `[]` in personas.json so the first write wouldn't trip `ENOENT`.

## User Setup Required

None. No external service configuration, no new env vars, no new dependencies.

## Next Phase Readiness

- Phase 10 frontend can now call GET /api/personas/export (expects JSON with `Content-Disposition: attachment; filename="apds-personas-{YYYY-MM-DD}.json"`) and POST /api/personas/import (expects JSON body; accepts envelope or bare array; returns `{ imported, skipped, errors }`).
- Custom personas round-trip losslessly: export → import yields new `cp_*` IDs + ` (imported)` suffix on colliding names; all caller-supplied fields (name, capital, riskTolerance, investorType, description, holdings) preserved.
- No blockers.

## Self-Check: PASSED

**Files:**
- FOUND: src/schemas/personaImportSchema.js
- FOUND: src/routes/personasImportExport.js
- FOUND: tests/personaImportExport.test.mjs
- FOUND: tests/personaImportExport.spec.mjs
- FOUND: src/middleware/rateLimiter.js (modified — importLimiter appended)
- FOUND: src/routes/index.js (modified — personasImportExport mounted before personas)
- FOUND: package.json (modified — test:unit script extended)
- FOUND: server.js (modified — conditional global JSON parser)

**Commits:**
- FOUND: 0e68b56 (Task 1 feat — importLimiter + personaImportSchema + unit tests)
- FOUND: 0f1fd1b (Task 2 feat — GET /export + POST /import + mount order)
- FOUND: da7c7c6 (Task 3 test — E2E coverage + body-parser fix + NODE_ENV=test skip)

**Verification:**
- `node --test tests/personaImportExport.test.mjs` → 17/17 passed
- `npm run test:unit` → 204/204 passed across 36 suites (zero regression)
- `npx playwright test tests/personaImportExport.spec.mjs` → 9/9 passed
- `npx playwright test tests/personas.spec.mjs` → 20/20 passed (no regression)
- `grep -n "router.use('/personas'" src/routes/index.js` → personasImportExport on line 27 BEFORE personas on line 28
- `curl -sI http://localhost:5000/api/personas/export` → HTTP/1.1 200 OK + `Content-Disposition: attachment; filename="apds-personas-2026-04-19.json"`
- `curl -X POST .../import -d '{"personas":[]}'` → `{"imported":0,"skipped":0,"errors":[]}` (empty import case)
- 201-persona payload → 413 with `{"status":413,"message":"Import exceeds max of 200 personas","code":"IMPORT_TOO_LARGE"}`
- Sabotage test: unit test `removes id/createdAt/updatedAt/capitalLabel/deployConfig` proves `deployConfig: { sabotage: 9999 }` is stripped before reaching createPersona

---
*Phase: 09-backend-lexicon-holdings-import-export-tech-debt*
*Completed: 2026-04-19*
