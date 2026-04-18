---
phase: 06-routes-preset-protection
plan: "01"
subsystem: api
tags: [express, rest, crud, persona, zod, tdd, playwright, preset-guard, forbidden-error]

requires:
  - phase: 03-validation-observability
    provides: parseOrThrow helper, Zod → ValidationError bridge, 422 contract
  - phase: 05-schema-store-report-integration
    provides: personaCreateSchema, personaUpdateSchema, personaStore CRUD, resolvePersona
provides:
  - ForbiddenError class (403, PRESET_IMMUTABLE) in AppError hierarchy
  - GET /api/personas — combined preset + custom list with isPreset tag
  - GET /api/personas/:id — unified lookup via resolvePersona (preset + custom + 404)
  - POST /api/personas — 201 with cp_-prefixed persona (PERS-01 pipeline complete)
  - PUT /api/personas/:id — 200 on custom, 403 PRESET_IMMUTABLE on preset
  - DELETE /api/personas/:id — 204 on custom, 403 PRESET_IMMUTABLE on preset
  - tests/personas.spec.mjs — 17 Playwright E2E tests proving all 5 success criteria
affects: [06-02-defense-report-wiring, frontend-persona-selector, v1.2-future-work]

tech-stack:
  added: []
  patterns:
    - "Preset guard as FIRST line of write-handler try block — BEFORE parseOrThrow + store call"
    - "Combined-list route: Object.values(PERSONAS).map(isPreset:true) ++ store.getPersonas().map(isPreset:false)"
    - "204 DELETE: res.status(204).end() with empty body (HTTP spec compliance)"
    - "Playwright E2E co-located with unit tests (tests/personas.spec.mjs) — reuseExistingServer:true"
    - "Test isolation via runId = Date.now() suffix — survives case-insensitive name uniqueness"

key-files:
  created:
    - tests/personas.spec.mjs
    - .planning/phases/06-routes-preset-protection/deferred-items.md
  modified:
    - src/errors/AppError.js
    - src/routes/api.js

key-decisions:
  - "ForbiddenError signature: (message='Forbidden') → (message, 403, 'PRESET_IMMUTABLE') — matches existing AppError hierarchy pattern exactly (NotFoundError, ValidationError, UpstreamError)"
  - "Preset guard placement: FIRST statement inside PUT/DELETE try blocks — guarantees no parseOrThrow and no store call for preset IDs, satisfying 'no file I/O' in success criteria #4 and #5"
  - "GET /api/personas/:id uses resolvePersona (not getPersona) — single-source-of-truth lookup that handles presets synchronously and throws NotFoundError for unknown IDs"
  - "GET /api/personas (list) constructs preset entries inline (Object.values(PERSONAS).map) — avoids dragging resolvePersona into a plural-shaped call"
  - "Import ValidationError extended in-place: `{ ValidationError, ForbiddenError }` — single import line, no duplication"
  - "Unused getPersona import removed — resolver owns single-ID lookups; store imports kept minimal (getPersonas, createPersona, updatePersona, deletePersona)"

patterns-established:
  - "Route preset guard: `if (Object.keys(PERSONAS).includes(req.params.id)) throw new ForbiddenError(...)` — direct pattern for future preset-protected endpoints"
  - "E2E test scaffolding: safeDelete helper + runId suffix + test.afterAll cleanup — reusable for other plural-resource E2E suites"
  - "204 Playwright assertion: `const text = await delRes.text(); expect(text).toBe('')` — verifies empty body, not just status code"

requirements-completed: [PERS-02, PERS-03, PERS-04, PRES-01, PRES-02]

duration: 6min
completed: 2026-04-18
---

# Phase 6 Plan 01: Persona CRUD Routes with Preset Guard Summary

**Five REST endpoints (GET list, GET :id, POST, PUT, DELETE) wire Phase 5 persona store to HTTP with a PRESET_IMMUTABLE 403 guard running before any file I/O.**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-04-18T14:36:28Z
- **Completed:** 2026-04-18T14:41:52Z
- **Tasks:** 2 (RED + GREEN, both TDD)
- **Files modified:** 2 (AppError.js, api.js)
- **Files created:** 2 (personas.spec.mjs, deferred-items.md)

## Accomplishments

- `ForbiddenError` class added to `src/errors/AppError.js` — extends `AppError`, statusCode 403, code `'PRESET_IMMUTABLE'`, `isOperational:true`. Auto-handled by the existing `errorHandler` middleware — no handler changes required.
- Five new persona CRUD routes landed in `src/routes/api.js` under a new `// ─── Personas ───` section. Existing portfolio, watchlist, defense-report, quotes, and health routes are byte-identical (no regression risk).
- Preset-immutability guard runs as the FIRST statement inside PUT and DELETE `try` blocks. When `req.params.id` is `retail`, `blackrock`, or `jpm`, `ForbiddenError` throws before `parseOrThrow` and before any `personaStore` call — proving "no file I/O occurs" (success criteria #4 and #5).
- Combined `GET /api/personas` merges presets-first (with `isPreset:true`) and custom personas (with `isPreset:false`) into a single array. Fulfils success criterion #1 and the frontend selector contract.
- 17-test Playwright E2E suite (`tests/personas.spec.mjs`) exercises every route + all 5 success criteria. All 17 tests pass GREEN; all 78 Phase 5 unit tests still pass.

## Task Commits

1. **Task 1: Add ForbiddenError + failing E2E tests (RED)** — `ccb5f8c` (test)
   - `src/errors/AppError.js`: `ForbiddenError` class appended after `UpstreamError`
   - `tests/personas.spec.mjs`: 17 Playwright tests across 5 describe blocks
   - All 17 tests fail against current server (routes don't exist) — expected RED state

2. **Task 2: Implement persona CRUD routes with preset guard (GREEN)** — `a316929` (feat)
   - `src/routes/api.js`: +64 lines, −1 line (import line adjustment)
   - All 17 persona E2E tests pass
   - All 78 unit tests still pass
   - Portfolio/watchlist/defense-report routes untouched (grep-verified counts: 6, 5, 1)

## Files Created/Modified

- **`src/errors/AppError.js`** — Added `ForbiddenError` class after `UpstreamError`. Existing `AppError`, `NotFoundError`, `ValidationError`, `UpstreamError` byte-identical.
- **`src/routes/api.js`** — Added 5 route handlers under `// ─── Personas ───` section. Extended import line to include `ForbiddenError` + new imports for `personaStore` functions, `resolvePersona`, persona schemas, and `PERSONAS` constant. File grew from 242 → 304 LOC.
- **`tests/personas.spec.mjs`** — New 291-line Playwright E2E suite. Five `test.describe` blocks (GET list, POST, GET :id, PUT, DELETE) with 17 tests. Uses `runId = Date.now()` suffix + `safeDelete` helper for run-to-run isolation.
- **`.planning/phases/06-routes-preset-protection/deferred-items.md`** — Documents 8 pre-existing E2E failures (rate-limit header format upgrade, old 400→422 contract in portfolio/watchlist tests, health endpoint environmental flakiness) that are out of scope for Plan 06-01.

## Decisions Made

- **Preset guard placement (CRITICAL):** The guard is the first statement inside the write-handler try block. If moved below `parseOrThrow`, preset IDs would get a 422 instead of 403 whenever the body was invalid, and file I/O could happen during update flows. Placing it first guarantees 403 regardless of body shape.
- **`getPersona` not imported into routes:** `GET /personas/:id` delegates to `resolvePersona` (which wraps `getPersona` + preset lookup + NotFoundError). Importing both would be redundant and risk future divergence. Only store functions actually called from the route layer are imported.
- **204 DELETE body assertion:** Added `const text = await delRes.text(); expect(text).toBe('')` to prove the empty-body contract, not just the status code. Some implementations leak `{deleted: true}` in 204 responses — this test catches that regression.
- **`safeDelete` helper in tests:** Wraps the cleanup DELETE in try/swallow to avoid cascading test failures when a prior test already deleted the persona (e.g., Task 14 exercising `DELETE /:id` then asserting 404).
- **Test isolation via `runId = Date.now()`:** Phase 5 established case-insensitive name uniqueness at the store layer. Without a timestamp suffix, a second test run would hit 422 `already exists` on `POST` for the same persona name. `runId` survives across parallel runs on the same machine.

## Deviations from Plan

None in the implementation path. One documentation artifact was added:

- **`deferred-items.md`** (Rule 2 / scope-boundary compliance): Pre-existing E2E failures in `security.spec.mjs` (rate-limit header format upgrade) and `e2e.spec.mjs` (old 400→422 Zod contract, environmental health flakiness) were discovered while running regression checks. Per the scope-boundary rule, these are logged rather than fixed in Plan 06-01. Verified as pre-existing via `git stash` + re-run — failures reproduce without my changes.

## Issues Encountered

**Pre-existing E2E failures in `security.spec.mjs` and `e2e.spec.mjs`** — 8 tests fail against the current `main` branch due to library-upgrade drift and old Zod-vs-Joi contract expectations. Not caused by Plan 06-01. Documented in `deferred-items.md`. Recommend a small cleanup plan to update these tests to the current contracts (rate-limit quoted-policy format + 422/VALIDATION_ERROR).

## User Setup Required

None — all changes are server-side routes and error classes. No new environment variables, no external services, no secrets.

## Next Phase Readiness

**Plan 06-02 dependencies are satisfied:**
- `ForbiddenError` class available for any future preset-protected resources
- `resolvePersona` already wired through `GET /personas/:id` — Plan 06-02 will wire it into `/defense-report` as well
- E2E test pattern established (`tests/personas.spec.mjs` as reference) for Plan 06-02's custom-persona defense-report test
- The existing `/defense-report` route is intentionally UNCHANGED in 06-01 — the `unknown persona falls back to retail` test at `tests/e2e.spec.mjs:92` still passes because `buildReport` retains its `PERSONAS[personaId] ?? PERSONAS.retail` fallback. Plan 06-02 will rewire this handler and update the fallback test.

**Blockers for 06-02:** None.

## Self-Check: PASSED

Verified every acceptance criterion and file claim:

**Files present (all paths absolute):**
- `/home/claude/projects/jdsbo/APDS-complete/src/errors/AppError.js` — FOUND (ForbiddenError class at lines 33-37)
- `/home/claude/projects/jdsbo/APDS-complete/src/routes/api.js` — FOUND (304 LOC, 5 persona routes)
- `/home/claude/projects/jdsbo/APDS-complete/tests/personas.spec.mjs` — FOUND (291 lines, 17 tests)
- `/home/claude/projects/jdsbo/APDS-complete/.planning/phases/06-routes-preset-protection/deferred-items.md` — FOUND

**Commits present:**
- `ccb5f8c` (RED): `test(06-01): add failing E2E tests for persona CRUD + preset guards` — FOUND in git log
- `a316929` (GREEN): `feat(06-01): implement persona CRUD routes with preset guard` — FOUND in git log

**Grep verifications:**
- `grep -c "export class ForbiddenError" src/errors/AppError.js` = 1 ✓
- `grep -c "export class " src/errors/AppError.js` = 5 ✓ (AppError, NotFoundError, ValidationError, UpstreamError, ForbiddenError)
- `grep -cE "router\.(get|post|put|delete)\('/personas" src/routes/api.js` = 5 ✓
- `grep -c "new ForbiddenError" src/routes/api.js` = 2 ✓ (PUT + DELETE)
- `grep -c "Object.keys(PERSONAS).includes(req.params.id)" src/routes/api.js` = 2 ✓
- `grep -c "res.status(204).end()" src/routes/api.js` = 1 ✓
- `grep -c "isPreset: true" src/routes/api.js` = 1 ✓
- `grep -c "isPreset: false" src/routes/api.js` = 1 ✓
- `grep -c "resolvePersona" src/routes/api.js` = 2 ✓ (import + call)
- `grep -c "parseOrThrow(personaCreateSchema" src/routes/api.js` = 1 ✓
- `grep -c "parseOrThrow(personaUpdateSchema" src/routes/api.js` = 1 ✓
- `grep -cE "router\.(get|post|put|delete)\('/portfolios" src/routes/api.js` = 6 ✓ (unchanged)
- `grep -cE "router\.(get|post|put|delete)\('/watchlists" src/routes/api.js` = 5 ✓ (unchanged)
- `grep -c "router.get('/defense-report'" src/routes/api.js` = 1 ✓ (unchanged — Plan 06-02 owns this)

**Test runs:**
- `npm run test:unit` → 78/78 pass (Phase 5 baseline preserved) ✓
- `npx playwright test tests/personas.spec.mjs` → 17/17 pass ✓
- Playwright regressions in `security.spec.mjs` + `e2e.spec.mjs` confirmed pre-existing via `git stash` → identical failures ✓

All success criteria met. No scope creep. No CLAUDE.md rules violated (no mutation of req.body/params, immutable array spreads, try/catch everywhere, 2-space indent, ES modules, section-divider convention preserved).

---
*Phase: 06-routes-preset-protection*
*Completed: 2026-04-18*
