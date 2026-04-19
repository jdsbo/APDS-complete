---
phase: 09-backend-lexicon-holdings-import-export-tech-debt
plan: 01
subsystem: api
tags: [zod, schema, validation, persona, portfolio, holdings]

# Dependency graph
requires:
  - phase: 06-routes-preset-protection
    provides: personaCreateSchema / personaUpdateSchema (v1.1 custom persona Zod schemas)
  - phase: 03-validation-and-shutdown
    provides: portfolioCreateSchema holdingSchema inline shape
provides:
  - Shared src/schemas/holdingSchema.js as single source of truth for holding shape
  - Optional holdings field on personaCreateSchema / personaUpdateSchema (absent = fallback chain)
  - Re-export of holdingSchema from both portfolioSchema.js and personaSchema.js (downstream imports may target any of the three modules)
  - Zero-behavior-change extraction (portfolio callers unaffected)
affects:
  - 09-02 (Loughran-McDonald signal service — unrelated, parallel wave)
  - 09-03 (persona holdings service + DEBT-02 — consumes shared holdingSchema + personaCreateSchema.holdings field)
  - 09-04 (persona import/export — validates imported personas via personaCreateSchema including the new holdings field)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Shared Zod sub-schema extraction: extract reusable object shape to own module, import + re-export from consumer schemas to prevent drift"

key-files:
  created:
    - src/schemas/holdingSchema.js
  modified:
    - src/schemas/portfolioSchema.js
    - src/schemas/personaSchema.js
    - tests/schemas.test.mjs

key-decisions:
  - "holdingSchema extracted verbatim (including optional drawdownBeta/hedgeEfficiency/name fields) — re-exported unchanged from both consumer schemas so downstream plans can import from any of the three modules"
  - "holdings is OPTIONAL at schema layer; absent = use fallback chain; weight-sum validation deferred to personaStore service layer (Plan 09-03)"
  - "Empty-array rejection handled by service-layer sum-check (an empty array has sum 0, which violates sum !== 1.0 ± 0.01); not redundantly enforced at schema layer"
  - "Re-export from both portfolioSchema.js and personaSchema.js (not just import) — avoids breaking any existing consumers and gives downstream plans flexibility on import path"

patterns-established:
  - "Shared nested schema extraction pattern — when two or more Zod schemas need the same nested object shape, extract to own module and import + re-export"
  - "Optional field with downstream business-rule validation — schema validates shape, service validates constraints (weight-sum, name-uniqueness, preset-immutability)"

requirements-completed: [PHLD-01]

# Metrics
duration: 1m 42s
completed: 2026-04-19
---

# Phase 09 Plan 01: Holding Schema / Persona Schema Summary

**Extracted shared holdingSchema to src/schemas/holdingSchema.js and added optional holdings field to personaCreateSchema/personaUpdateSchema — single source of truth established for the holding shape across portfolio and persona validators (PHLD-01 schema layer).**

## Performance

- **Duration:** 1m 42s
- **Started:** 2026-04-19T01:09:51Z
- **Completed:** 2026-04-19T01:11:33Z
- **Tasks:** 2
- **Files modified:** 3 (+ 1 created)

## Accomplishments

- Created `src/schemas/holdingSchema.js` as the canonical `{ ticker, weight, drawdownBeta?, hedgeEfficiency?, name? }` Zod schema module
- Refactored `src/schemas/portfolioSchema.js` to import + re-export the shared schema (inline definition fully removed, zero behavior change)
- Extended `src/schemas/personaSchema.js` with `holdings: z.array(holdingSchema).optional()` on `personaCreateSchema` (inherited by `personaUpdateSchema` via `.partial()`) and re-exported the shared schema
- Extended `tests/schemas.test.mjs` with 7-assertion `testPersonaHoldingsSchema` coverage (module-existence, portfolio regression, optionality, valid-array parsing, weight-bound enforcement, update-schema patch, module-cache identity)
- Full unit-test suite (161 tests across 28 suites) green — zero regression

## Task Commits

Each task was committed atomically via TDD RED → GREEN:

1. **Task 1: Write failing tests for shared holdingSchema + persona.holdings (RED)** — `10bc128` (test)
2. **Task 2: Extract holdingSchema and wire both consumers (GREEN)** — `d7f2ded` (feat)

_Note: Task 1 (RED) and Task 2 (GREEN) follow the locked TDD convention; no REFACTOR commit was needed — the GREEN implementation matched the target shape exactly on first attempt._

## Files Created/Modified

- `src/schemas/holdingSchema.js` (**created**) — Shared Zod schema for a single holding row (ticker, weight, plus optional drawdownBeta/hedgeEfficiency/name)
- `src/schemas/portfolioSchema.js` (modified) — Now imports `holdingSchema` from the shared module and re-exports it; `portfolioCreateSchema` unchanged in shape
- `src/schemas/personaSchema.js` (modified) — Imports + re-exports shared `holdingSchema`; `personaCreateSchema` gains `holdings: z.array(holdingSchema).optional()`; `personaUpdateSchema` inherits via `.partial()`
- `tests/schemas.test.mjs` (modified) — Added `testPersonaHoldingsSchema` async function and registered it in the `tests` runner array

## Decisions Made

- **Verbatim extraction of inline definition** — Kept optional `drawdownBeta`/`hedgeEfficiency`/`name` fields in the shared schema (per CONTEXT.md "Claude's discretion" note). Personas typically won't populate drawdownBeta/hedgeEfficiency but carrying them keeps the shape identical to the portfolio source-of-truth and leaves room for future tuning.
- **Re-export rather than just import** — Both consumer schemas (`portfolioSchema.js`, `personaSchema.js`) `export { holdingSchema }` so downstream plans (09-03 persona holdings wiring, 09-04 import/export) can import from whichever module is contextually closest. Matches the "single source of truth, many import paths" intent of the CONTEXT decision.
- **Deferred empty-array rejection to service layer** — `z.array(holdingSchema).optional()` accepts `[]` at the schema layer; the weight-sum service check (Plan 09-03) will reject it naturally since sum([]) = 0 ≠ 1.0 ± 0.01. This matches the existing portfolioStore pattern (schema validates shape, store validates business rules) and avoids redundant validation.
- **TDD RED → GREEN was sufficient** — Implementation matched target shape on first attempt (verbatim lift from the existing inline definition); no REFACTOR step was needed.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. All verification steps passed on first run:
- Task 1 RED: `node tests/schemas.test.mjs` exited non-zero with "Cannot find module '.../src/schemas/holdingSchema.js'" — exactly as the plan's acceptance criteria specified.
- Task 2 GREEN: `node tests/schemas.test.mjs` exited 0 with all 5 test functions passing; `npm run test:unit` showed 161/161 green (zero regression).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Downstream plans can now import `holdingSchema` from any of: `src/schemas/holdingSchema.js`, `src/schemas/portfolioSchema.js`, `src/schemas/personaSchema.js` (module-cache identity guaranteed by Test G).
- `personaCreateSchema` / `personaUpdateSchema` accept optional `holdings` — Plan 09-03 (persona holdings service) can now accept the field at the route boundary and add service-layer weight-sum validation.
- Plan 09-04 (persona import/export) can validate imported personas via `personaCreateSchema` and round-trip the new `holdings` field through JSON export/import unchanged.
- No blockers.

## Self-Check: PASSED

**Files:**
- FOUND: src/schemas/holdingSchema.js
- FOUND: src/schemas/portfolioSchema.js (modified)
- FOUND: src/schemas/personaSchema.js (modified)
- FOUND: tests/schemas.test.mjs (modified)

**Commits:**
- FOUND: 10bc128 (Task 1 RED — test-only commit)
- FOUND: d7f2ded (Task 2 GREEN — feat commit)

**Verification:**
- `node tests/schemas.test.mjs` → 5/5 passed, exit 0
- `npm run test:unit` → 161/161 passed across 28 suites, exit 0
- `grep -rn "from './holdingSchema.js'" src/schemas/` → exactly 2 matches (portfolio + persona)
- No residual inline `const holdingSchema` in `portfolioSchema.js`

---
*Phase: 09-backend-lexicon-holdings-import-export-tech-debt*
*Completed: 2026-04-19*
