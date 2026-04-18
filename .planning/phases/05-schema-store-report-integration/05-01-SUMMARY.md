---
phase: 05-schema-store-report-integration
plan: "01"
subsystem: api
tags: [zod, persona, crud, validation, json-store, crypto-randomuuid, tdd]

requires:
  - phase: 03-validation-observability
    provides: Zod schema pattern (portfolioSchema), parseOrThrow bridge
  - phase: 04-test-coverage
    provides: APDS_DATA_DIR env var pattern, dynamic-import-in-before() test layout
provides:
  - personaCreateSchema / personaUpdateSchema (Zod v3) with enum riskTolerance
  - personaStore CRUD (getPersonas, getPersona, createPersona, updatePersona, deletePersona)
  - DEPLOY_TEMPLATES constant (conservative | moderate | aggressive — 9 fields each)
  - cp_-prefixed IDs via crypto.randomUUID (collision-safe)
  - Preset-ID collision guard running BEFORE file I/O on every write
  - Case-insensitive name uniqueness check
  - Independent deployConfig copy per persona (mutation isolation)
affects: [05-02-resolver, 06-routes, 06-preset-guard]

tech-stack:
  added: []
  patterns:
    - "Store layer: loadJson/saveJson fs/promises, APDS_DATA_DIR env var, immutable array slice updates"
    - "Defense-in-depth: preset-ID collision guard runs at BOTH schema/route AND store layer"
    - "TDD per task: failing test commit (RED) → minimal impl commit (GREEN), verified via npm run test:unit"

key-files:
  created:
    - src/schemas/personaSchema.js
    - src/services/personaStore.js
    - tests/personaStore.test.mjs
  modified:
    - tests/schemas.test.mjs (testPersonaSchema function added to runAll)
    - package.json (test:unit script extended with personaStore.test.mjs)

key-decisions:
  - "DEPLOY_TEMPLATES placed inline in personaStore.js (not constants.js) — single source of truth where derivation happens"
  - "Templates are exported for downstream reuse (05-02 resolver, 06 routes) without circular imports"
  - "capitalLabel auto-formatted server-side: $X.XB / $X.XM / $X,XXX — consistent with preset persona labels"
  - "updatePersona returns the constructed updatedPersona directly (not updatedList[idx]) — explicitly avoids Pitfall 8 stale-return pattern used in portfolioStore.js"
  - "Preset-collision guard (assertNotPresetId) runs as the FIRST line of updatePersona/deletePersona, BEFORE any file I/O"
  - "Name uniqueness is case-insensitive and trimmed — 'Unique One' and 'UNIQUE ONE' conflict"

patterns-established:
  - "Store tests: mkdtemp + APDS_DATA_DIR + dynamic import in before() + rm in after() — no writes to production data dir"
  - "Template clone pattern: spread DEPLOY_TEMPLATES[risk] on each persona creation — prevents shared-reference mutation"
  - "Defense-in-depth guard: assertNotPresetId runs even on updatePersona/deletePersona where presets are never in the store, to catch any future ID-generation regression"

requirements-completed:
  - PERS-01
  - PERS-05
  - PVAL-01
  - PVAL-02

duration: 4min
completed: 2026-04-18
---

# Phase 5 Plan 01: Persona Schema + Store Summary

**Zod persona validation schema and JSON-backed persona store with cp_ prefix, crypto.randomUUID IDs, preset-ID collision guard, and auto-derived deployConfig templates — tested via 23 new unit/integration scenarios.**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-04-18T13:55:52Z
- **Completed:** 2026-04-18T13:59:47Z
- **Tasks:** 2 (both TDD)
- **Files modified:** 5 (2 created source, 1 created test, 2 modified)

## Accomplishments

- `personaCreateSchema` / `personaUpdateSchema` (Zod) with enum riskTolerance, enum investorType, positive-finite-max capital, trimmed-bounded name, optional description — follows portfolioSchema pattern verbatim
- `personaStore` with 5 CRUD async exports + `DEPLOY_TEMPLATES` constant (exported for Plan 05-02 reuse)
- `cp_${randomUUID()}` ID generation — avoids timestamp/random flakiness (Pitfall 7)
- Preset-ID collision guard running BEFORE file I/O on create/update/delete — 422 ValidationError for retail/blackrock/jpm
- Case-insensitive name uniqueness (Pitfall 9)
- Independent deployConfig copy per persona (mutation isolation proven by test)
- Explicit `return updatedPersona` in updatePersona (NOT `return updated[idx]`) — avoids stale-return Pitfall 8 that portfolioStore.js still exhibits

## Task Commits

Each task was committed atomically following TDD (test → implementation):

1. **Task 1 RED:** test(05-01): add failing tests for personaCreateSchema/personaUpdateSchema — `639dd9f`
2. **Task 1 GREEN:** feat(05-01): implement personaCreateSchema and personaUpdateSchema — `c93bdcd`
3. **Task 2 RED:** test(05-01): add failing integration tests for personaStore — `9a782e7`
4. **Task 2 GREEN:** feat(05-01): implement personaStore with DEPLOY_TEMPLATES and preset-ID guard — `afa2c16`

## Files Created/Modified

- `src/schemas/personaSchema.js` — NEW. 19 lines. Zod create/update schemas with enum riskTolerance and investorType.
- `src/services/personaStore.js` — NEW. 167 lines. Full CRUD, DEPLOY_TEMPLATES, helpers (loadJson/saveJson, formatCapitalLabel, cloneDeployConfig, assertNotPresetId, assertUniqueName).
- `tests/personaStore.test.mjs` — NEW. 172 lines. 19 test scenarios covering DEPLOY_TEMPLATES shape, CRUD, preset guards, name uniqueness, template isolation, capitalLabel formatting.
- `tests/schemas.test.mjs` — MODIFIED. +115 lines. Added `testPersonaSchema` covering 11 valid/invalid scenarios, registered in `runAll()` tests array.
- `package.json` — MODIFIED. 1-line change. `test:unit` script now runs `tests/personaStore.test.mjs`.

## Decisions Made

All plan-prescribed decisions honored verbatim from CONTEXT.md D-01 and D-02:

- DEPLOY_TEMPLATES values locked exactly as specified in CONTEXT.md D-02 (conservative/moderate/aggressive 9-field configs)
- `cp_` prefix + `crypto.randomUUID()` — avoids timestamp-race flakiness that portfolioStore uses
- `personaUpdateSchema = personaCreateSchema.partial()` — single source of truth pattern (same as portfolioUpdateSchema)
- Enum `conservative | moderate | aggressive` for riskTolerance — aligns 1:1 with DEPLOY_TEMPLATES keys
- Enum `retail | institutional` for investorType — matches preset persona values

Claude's discretionary choices within the plan's latitude:
- Description defaults to empty string (`''`) when omitted — consistent with portfolio shape
- capitalLabel auto-formatted (<1M: `$X,XXX`; 1M-1B: `$X.XM`; >=1B: `$X.XB`) — matches preset persona labels like `$2.4B AUM`
- `cloneDeployConfig` helper extracted rather than inline spread — easier to read and keeps spread intent explicit

## Deviations from Plan

None — plan executed exactly as written. All acceptance criteria grep checks passed; all verification steps (`node tests/schemas.test.mjs`, `node --test tests/personaStore.test.mjs`, `npm run test:unit`) exited 0.

## Issues Encountered

None. No failing tests on first GREEN run for either task.

## Test Results

- **Schema tests:** 4 passed, 0 failed (quotesQuerySchema, portfolioCreateSchema, watchlistCreateSchema, **personaCreateSchema NEW**)
- **personaStore tests:** 19 passed, 0 failed (1 DEPLOY_TEMPLATES shape test + 18 CRUD scenarios)
- **Full `npm run test:unit`:** 60 passed, 0 failed across 7 test suites

## User Setup Required

None — no external services configured in this plan. `data/personas.json` will be auto-created by the store on first `createPersona` call.

## Next Phase Readiness

**Ready for Plan 05-02 (resolvePersona + buildReport integration):**
- `personaStore.getPersona(id)` returns the full CustomPersona shape (id, name, capital, capitalLabel, investorType, riskTolerance, description, deployConfig, createdAt, updatedAt)
- `DEPLOY_TEMPLATES` is exported and reusable in the resolver layer
- Zero changes to `reportBuilder.js`, `api.js`, `server.js`, or `constants.js` — clean separation preserves Phase 6 isolation for routes

**Downstream dependency table:**
- `src/services/personaResolver.js` (Plan 05-02) will import `getPersona` from this store
- `src/routes/api.js` (Phase 6) will import `personaCreateSchema` / `personaUpdateSchema` for route validation and all 5 CRUD exports for handlers
- Preset 403/422 responses (Phase 6) will re-run the same collision check at the route layer — defense-in-depth pattern already proven here at the store layer

## Self-Check: PASSED

Verified on disk:
- `src/schemas/personaSchema.js` FOUND (19 lines)
- `src/services/personaStore.js` FOUND (167 lines)
- `tests/personaStore.test.mjs` FOUND (172 lines)
- `tests/schemas.test.mjs` has `testPersonaSchema` FOUND
- `package.json` `test:unit` includes `tests/personaStore.test.mjs` FOUND

Verified commits (all in `git log --oneline`):
- `639dd9f` (Task 1 RED) FOUND
- `c93bdcd` (Task 1 GREEN) FOUND
- `9a782e7` (Task 2 RED) FOUND
- `afa2c16` (Task 2 GREEN) FOUND

No stubs, no TODO/FIXME, no placeholder data. Persona data layer is production-complete — routes deferred to Phase 6 per plan scope.

---
*Phase: 05-schema-store-report-integration*
*Completed: 2026-04-18*
