---
phase: 09-backend-lexicon-holdings-import-export-tech-debt
plan: 03
subsystem: services
tags: [persona, holdings, reportBuilder, forecast, DEBT-02, INT-MED-1, 3-step-precedence]

# Dependency graph
requires:
  - phase: 09-01-holding-schema-persona-schema
    provides: personaCreateSchema.holdings (optional array), shared holdingSchema module
  - phase: 05-persona-crud-presets
    provides: personaStore createPersona/updatePersona CRUD skeleton
  - phase: 07-forecast-persona
    provides: holdingsFromDeployConfig + isAllCash helpers (previously in forecast.js)
provides:
  - Shared src/services/holdingsDerivation.js as single source of truth for deployConfig → holdings derivation
  - personaStore createPersona/updatePersona accept optional persona.holdings with service-level weight-sum validation (±0.01)
  - updatePersona treats holdings:null in PATCH as "clear field back to fallback chain" (persisted record has no holdings key)
  - personaUpdateSchema extended to accept null on holdings field (deviation Rule 3) — personaCreateSchema unchanged
  - forecast.js /persona/:id handler inserts persona.holdings as Step 1 of 3-step precedence (PHLD-02)
  - reportBuilder buildReport 3-step precedence (PHLD-03, DEBT-02): persona.holdings → preset → deployConfig fallback
  - reportBuilder output envelope gains holdingsSource: 'persona_holdings' | 'preset_holdings' | 'deploy_config_fallback'
  - DEBT-02 silent-retail-fallback closed atomically (line 59 fix + test rewrite in same commit dc7db36)
affects:
  - 09-04 (persona import/export — imported personas now round-trip the holdings field through the new createPersona signature)
  - Phase 10 (frontend wizard holdings step — backend contract for persona.holdings is stable and documented via holdingsSource)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "3-step holdings precedence with observability label: persona.holdings → preset_holdings → deploy_config_fallback"
    - "Atomic code-and-test commit for contract inversions (DEBT-02 reversed the v1.1 silent-retail-fallback; test rewrite MUST land with code fix)"
    - "Service-layer weight-sum validation (1.0 ± 0.01 tolerance) parallel to portfolioStore pattern"
    - "null-in-PATCH as clear-field semantics — service destructures existing.holdings out, conditionally re-spreads to avoid persisting null"
    - "Shared helper extraction to prevent drift (holdingsFromDeployConfig used by both forecast and reportBuilder)"

key-files:
  created:
    - src/services/holdingsDerivation.js
    - tests/reports.spec.mjs
  modified:
    - src/services/personaStore.js
    - src/services/reportBuilder.js
    - src/routes/forecast.js
    - src/schemas/personaSchema.js
    - tests/personaStore.test.mjs
    - tests/reportBuilder.test.mjs
    - tests/personas.spec.mjs

key-decisions:
  - "Extracted holdingsFromDeployConfig from src/routes/forecast.js into src/services/holdingsDerivation.js (09-RESEARCH Open Question 3 recommendation) — single source of truth prevents drift between forecast and report code paths"
  - "reportBuilder preset detection uses `personaId in PERSONAS && PRESET_HOLDINGS[personaId]` (matches personas.js:45 pattern) rather than persona.isPreset UI decoration"
  - "null-clear in updatePersona uses explicit destructuring (`const { holdings: existingHoldings, ...existingWithoutHoldings } = existing`) to drop the key from JSON.stringify output cleanly, rather than setting holdings:undefined inside the spread which would still write undefined after the existing value"
  - "personaUpdateSchema overrides holdings field with .nullable().optional() (deviation Rule 3) — create path stays strict (no null accepted), patch path accepts null to clear"
  - "Defensive empty-array branch in reportBuilder's 3-step chain guards the theoretically-unreachable (non-preset ID + no deployConfig) case rather than throwing — preserves report envelope shape for any test that bypasses the route"

patterns-established:
  - "Shared deployConfig-derivation service — when two consumers need the same ~20 lines of logic, extract rather than duplicate"
  - "3-step precedence with observability label — each fallback branch assigns a canonical holdingsSource string so UI and tests can verify which path fired"
  - "Atomic contract-inversion commit — when fixing a behavior that has a test asserting the OLD behavior, rewrite the test IN THE SAME COMMIT so the test suite never goes red between commits"

requirements-completed: [PHLD-01, PHLD-02, PHLD-03, DEBT-02]

# Metrics
duration: 7m 38s
completed: 2026-04-19
---

# Phase 09 Plan 03: Persona Holdings Service + DEBT-02 Summary

**Closed INT-MED-1 integration gap (DEBT-02) atomically in `dc7db36` by replacing `reportBuilder.js:59`'s silent `PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` with a 3-step precedence chain (persona.holdings → preset → deployConfig) and rewriting the test that asserted the OLD behavior in the same commit; extended personaStore with optional holdings + weight-sum validation, wired the new Step 1 into forecast.js, and added end-to-end coverage via tests/reports.spec.mjs + tests/personas.spec.mjs.**

## Performance

- **Duration:** 7m 38s
- **Started:** 2026-04-19T01:19:33Z
- **Completed:** 2026-04-19T01:27:11Z
- **Tasks:** 5 (all executed)
- **Commits:** 6 (5 task commits + 1 RED-phase commit for TDD)
- **Files modified:** 7 (+ 2 created)
- **Net test delta:** +27 (+23 unit, +4 E2E) compared to baseline

## Accomplishments

- **Task 1 — Shared service extraction (refactor):** Created `src/services/holdingsDerivation.js` with verbatim-lifted `holdingsFromDeployConfig` + `isAllCash`; refactored `src/routes/forecast.js` to import from it. Zero behavior change; closes 09-RESEARCH Open Question 3.
- **Task 2 — Holdings CRUD + weight-sum validation (TDD RED → GREEN):**
  - RED (`f94ce80`): added 7 new tests in `Persona Holdings CRUD (PHLD-01 service layer)` describe block; all 7 failed as expected.
  - GREEN (`d233fef`): extended `createPersona` to accept optional holdings with spread-only-if-defined pattern; extended `updatePersona` with destructuring-based null-clear flow; added `assertValidHoldingsSum` helper with 1.0 ± 0.01 tolerance.
- **Task 3 — forecast.js PHLD-02 (`b71d3de`):** inserted `persona.holdings` as Step 1 of the handler's precedence chain; `holdingsSource: 'persona_holdings'` now emits when explicit holdings are present. 3-step ordering (persona.holdings → preset → deployConfig).
- **Task 4 — reportBuilder PHLD-03 + DEBT-02 ATOMIC COMMIT (`dc7db36`):**
  - Replaced `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` (line 59) with a 3-step precedence block computed before the return.
  - Added `holdingsSource` observability field to the returned report envelope.
  - Rewrote `tests/reportBuilder.test.mjs:114-126` (the test that asserted the OLD silent-retail-fallback behavior) in the SAME commit with 4 replacement tests. `git log -1 --name-only` on `dc7db36` shows BOTH `src/services/reportBuilder.js` AND `tests/reportBuilder.test.mjs` — atomic as required.
  - Added `'holdingsSource'` to `EXPECTED_REPORT_KEYS` so the shape assertion continues to validate.
- **Task 5 — E2E coverage + schema fix (`8e23778`):**
  - Extended `tests/personas.spec.mjs` with `API: Holdings on custom personas (PHLD-01 end-to-end)` describe block (3 tests).
  - Created `tests/reports.spec.mjs` with 4 tests covering preset retail/blackrock + custom with/without holdings.
  - Deviation Rule 3 fix: extended `personaUpdateSchema` to accept `null` on holdings field (see Deviations below).

## Task Commits

1. **Task 1 (refactor):** `ca2a936` — extract holdingsFromDeployConfig to shared holdingsDerivation service
2. **Task 2 RED (test):** `f94ce80` — add failing tests for persona holdings CRUD
3. **Task 2 GREEN (feat):** `d233fef` — accept + persist optional persona.holdings with weight-sum validation (PHLD-01)
4. **Task 3 (feat):** `b71d3de` — forecast uses persona.holdings as Step 1 of precedence (PHLD-02)
5. **Task 4 (fix) — ATOMIC DEBT-02:** `dc7db36` — reportBuilder 3-step holdings precedence, no silent retail fallback (PHLD-03, DEBT-02)
6. **Task 5 (test):** `8e23778` — E2E coverage for persona.holdings CRUD + defense-report 3-step precedence

## Files Created/Modified

**Created:**
- `src/services/holdingsDerivation.js` — Shared helpers extracted from forecast.js; exports `holdingsFromDeployConfig` and `isAllCash`
- `tests/reports.spec.mjs` — 4 E2E tests covering defense-report holdingsSource across preset/persona_holdings/deploy_config_fallback paths

**Modified:**
- `src/services/personaStore.js` — added `assertValidHoldingsSum` helper; extended `createPersona` with optional holdings param; extended `updatePersona` with null-clear destructuring flow
- `src/services/reportBuilder.js` — imports `holdingsFromDeployConfig`; replaced line 59 with 3-step precedence block; added `holdingsSource` to return envelope
- `src/routes/forecast.js` — imports from shared holdingsDerivation service; inserted `persona.holdings` as Step 1 of 3-step precedence
- `src/schemas/personaSchema.js` — extended `personaUpdateSchema` to accept null on holdings field (deviation Rule 3)
- `tests/personaStore.test.mjs` — added 7-test `Persona Holdings CRUD (PHLD-01 service layer)` describe block
- `tests/reportBuilder.test.mjs` — rewrote lines 114-126 with 4 new DEBT-02 tests; added `'holdingsSource'` to `EXPECTED_REPORT_KEYS`
- `tests/personas.spec.mjs` — added `API: Holdings on custom personas (PHLD-01 end-to-end)` describe block (3 tests)

## Decisions Made

- **Extracted shared service (Task 1) rather than duplicating derivation logic in reportBuilder.** The ~20 lines of `holdingsFromDeployConfig` are now in `src/services/holdingsDerivation.js` and both consumers import from it. Prevents the drift risk called out in 09-RESEARCH Open Question 3.
- **null-clear uses explicit destructuring, not spread-with-undefined.** Setting `holdings: undefined` inside a spread-after-existing would still produce `holdings: undefined` in the object (overwritten after existing.holdings was spread), and `JSON.stringify` would then drop the key. But relying on that is fragile — if anyone ever refactors the spread order, the clear breaks. Explicit `{ holdings: existingHoldings, ...existingWithoutHoldings } = existing` + conditional re-add is airtight.
- **reportBuilder preset detection via `personaId in PERSONAS` (not `persona.isPreset`).** Matches the pattern at personas.js:45. `isPreset` is a UI decoration added by the GET /personas list handler, not a field on raw store records.
- **Defensive empty-array branch in reportBuilder's 3-step chain.** The (non-preset ID + no deployConfig) case is unreachable through the route (resolvePersona 404s), but a unit test that bypasses the route could hit it. Returning `holdings: []` with `holdingsSource: 'deploy_config_fallback'` preserves the report envelope shape rather than throwing.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Extended personaUpdateSchema to accept null on holdings field**

- **Found during:** Task 5 E2E — the `PUT /api/personas/:id { holdings: null }` test returned 422 instead of 200.
- **Issue:** `personaUpdateSchema = personaCreateSchema.partial()` inherits `holdings: z.array(holdingSchema).optional()` from create. `.partial()` makes each field optional (can be omitted) but does NOT make them nullable. Zod v3 rejects `null` for an array type even when `.optional()`. The plan + CONTEXT.md explicitly require "null in PATCH clears the field" — but that contract can't reach the service layer because the route-boundary schema rejects null first.
- **Fix:** Added `.extend({ holdings: z.array(holdingSchema).nullable().optional() })` to the `personaUpdateSchema` construction. The create schema is unchanged (create still rejects null, which is semantically correct — "create with null holdings" is nonsense). The service layer already handled the null→clear path correctly, so the fix was purely a schema-layer adjustment.
- **Files modified:** `src/schemas/personaSchema.js`
- **Commit:** `8e23778` (bundled with Task 5 test commit)

Outside of this one fix, the plan executed exactly as written.

## Issues Encountered

- **Parallel-wave coordination:** Plan 09-04 was running in parallel with its own Express server on port 5000 using `APDS_DATA_DIR=/tmp/apds-test-data-09-04`. That directory didn't exist at one point and persona creates failed with ENOENT. Created the directory (`mkdir -p /tmp/apds-test-data-09-04`) so the existing 09-04-owned server could serve my E2E tests without having to spawn a conflicting second server. No 09-04-owned files were touched by this plan; 09-04's own commits landed independently between my commits (see `0e68b56` and `0f1fd1b` in the log).
- **ESM module-cache timing:** After committing the schema fix in `src/schemas/personaSchema.js`, I had to wait for the 09-04-owned server to restart (it was running in `--watch` mode) before my E2E test for the null-clear PUT would see the updated schema. Observed via curl after the restart.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plan 09-04 (persona import/export):** imports from `src/schemas/personaSchema.js` (`personaCreateSchema` for per-row validation). The create schema is unchanged by this plan, so 09-04's import flow continues to work without adjustment. Imported personas with explicit `holdings` arrays will now be persisted via the extended `createPersona` and honored by forecast/report.
- **Phase 10 (frontend):** The backend contract is stable: `persona.holdings` is an optional array at the schema boundary; PATCH `{ holdings: null }` clears; report + forecast both emit `holdingsSource` for UI differentiation.
- **No blockers.**

## Self-Check: PASSED

**Files:**
- FOUND: src/services/holdingsDerivation.js (created)
- FOUND: src/services/personaStore.js (modified)
- FOUND: src/services/reportBuilder.js (modified)
- FOUND: src/routes/forecast.js (modified)
- FOUND: src/schemas/personaSchema.js (modified — deviation)
- FOUND: tests/reports.spec.mjs (created)
- FOUND: tests/personaStore.test.mjs (modified)
- FOUND: tests/reportBuilder.test.mjs (modified)
- FOUND: tests/personas.spec.mjs (modified)

**Commits:**
- FOUND: ca2a936 (Task 1 refactor)
- FOUND: f94ce80 (Task 2 RED)
- FOUND: d233fef (Task 2 GREEN — PHLD-01)
- FOUND: b71d3de (Task 3 — PHLD-02)
- FOUND: dc7db36 (Task 4 — DEBT-02 ATOMIC)
- FOUND: 8e23778 (Task 5 — E2E + schema deviation)

**Verification:**
- `git log -1 --name-only dc7db36` → BOTH `src/services/reportBuilder.js` AND `tests/reportBuilder.test.mjs` present in same commit (ATOMIC DEBT-02 requirement satisfied)
- `npm run test:unit` → 204/204 passing across 35 suites, exit 0 (baseline was 177/177; net +27 from this plan's new tests)
- `npx playwright test tests/personas.spec.mjs tests/reports.spec.mjs` → 24/24 passing
- `grep "PRESET_HOLDINGS\[personaId\] ?? PRESET_HOLDINGS.retail" src/services/reportBuilder.js` → 0 matches (DEBT-02 line gone; only residual match is in a comment explaining the absence)
- `grep "holdingsSource" src/services/reportBuilder.js` → 6 matches (3 assignments + declaration + comment + return-object field)
- `grep "persona_holdings" src/routes/forecast.js src/services/reportBuilder.js` → 2 matches (one per consumer)
- `grep "holdingsFromDeployConfig" src/services/reportBuilder.js src/routes/forecast.js` → 5 matches across both consumers via the shared helper

---
*Phase: 09-backend-lexicon-holdings-import-export-tech-debt*
*Completed: 2026-04-19*
