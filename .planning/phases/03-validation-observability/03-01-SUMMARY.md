---
phase: 03-validation-observability
plan: 01
subsystem: api
tags: [zod, validation, schemas, error-handling]

requires:
  - phase: 01-foundation-security
    provides: AppError class hierarchy (ValidationError base class)

provides:
  - quotesQuerySchema: comma-separated symbols transform with 50-symbol cap
  - portfolioCreateSchema / portfolioUpdateSchema: Zod-based portfolio validation
  - watchlistCreateSchema / watchlistUpdateSchema: Zod-based watchlist validation
  - ValidationError statusCode changed from 400 to 422

affects:
  - 03-02 (route wiring): consumes all exported schemas
  - 04-e2e-testing: end-to-end tests will exercise 422 responses

tech-stack:
  added: [zod@^3.24.0]
  patterns:
    - "Zod schema-first validation: schemas declared in isolation, piped to route handlers"
    - "transform().pipe() pattern for comma-separated string → validated array"
    - "partial() pattern for update schemas derived from create schemas"

key-files:
  created:
    - src/schemas/quotesSchema.js
    - src/schemas/portfolioSchema.js
    - src/schemas/watchlistSchema.js
    - tests/schemas.test.mjs
  modified:
    - src/errors/AppError.js

key-decisions:
  - "ValidationError uses HTTP 422 (Unprocessable Entity) not 400 — phase success criterion explicitly requires 422 with field-level error details"
  - "Weight sum validation excluded from schemas — remains a service-layer business rule in portfolioStore"
  - "Zod transform().pipe() pattern chosen for symbols: transforms comma string to array, then validates each element independently"

patterns-established:
  - "Schema isolation pattern: schema files import only zod, no route or service imports — enables independent testing"
  - "Update schema derived from create schema via .partial() — single source of truth for field definitions"
  - "SYMBOL_PATTERN constant /^[A-Z0-9.\\-\\^]{1,10}$/ shared across quotes and watchlist schemas"

requirements-completed: [VAL-01, VAL-02, VAL-03]

duration: 2min
completed: 2026-04-17
---

# Phase 03 Plan 01: Schema Layer Summary

**Zod schema layer for all validated endpoints with HTTP 422 ValidationError — isolated, testable, ready for route wiring in Plan 02**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-04-17T19:23:35Z
- **Completed:** 2026-04-17T19:25:10Z
- **Tasks:** 2 (+ TDD test commit)
- **Files modified:** 6

## Accomplishments
- Installed zod@^3.24.0 and created all three schema files in src/schemas/
- quotesQuerySchema transforms and validates comma-separated symbols with 50-symbol cap
- portfolioCreateSchema / portfolioUpdateSchema and watchlistCreateSchema / watchlistUpdateSchema with proper partial() update patterns
- ValidationError updated from 400 to 422 to match phase success criteria
- TDD test suite covers all schemas with RED (failing) then GREEN (passing) cycle

## Task Commits

Each task was committed atomically:

1. **TDD RED - failing tests** - `53f2ef4` (test)
2. **Task 1: Schema files + zod install** - `a2db6f9` (feat)
3. **Task 2: ValidationError 422** - `2f27227` (fix)

## Files Created/Modified

- `src/schemas/quotesSchema.js` - quotesQuerySchema with comma-split transform, uppercase, 50-symbol cap
- `src/schemas/portfolioSchema.js` - portfolioCreateSchema with holdingSchema, portfolioUpdateSchema via .partial()
- `src/schemas/watchlistSchema.js` - watchlistCreateSchema with SYMBOL_PATTERN validation, watchlistUpdateSchema via .partial()
- `tests/schemas.test.mjs` - TDD schema unit tests (19 assertions)
- `src/errors/AppError.js` - ValidationError statusCode 400 → 422
- `package.json` / `package-lock.json` - zod@^3.24.0 added

## Decisions Made

- ValidationError uses HTTP 422 (not 400): phase success criterion explicitly states "422 with field-level error details"; semantically correct for well-formed but invalid content
- Weight sum validation excluded from schemas: service-layer already enforces this in createPortfolio()/updatePortfolio(); schemas handle structural validation only
- Zod transform().pipe() pattern for quotes: cleanly separates string-to-array transform from per-element validation, preserving precise error messages

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All four schema exports ready for Plan 02 route wiring
- quotesQuerySchema, portfolioCreateSchema, portfolioUpdateSchema, watchlistCreateSchema, watchlistUpdateSchema all verified against plan spec
- ValidationError 422 aligns with error handler (reads statusCode field directly)
- No blockers for 03-02

---
*Phase: 03-validation-observability*
*Completed: 2026-04-17*

## Self-Check: PASSED

- FOUND: src/schemas/quotesSchema.js
- FOUND: src/schemas/portfolioSchema.js
- FOUND: src/schemas/watchlistSchema.js
- FOUND: tests/schemas.test.mjs
- FOUND: src/errors/AppError.js
- FOUND commit: 53f2ef4 (TDD RED)
- FOUND commit: a2db6f9 (feat schemas)
- FOUND commit: 2f27227 (fix 422)
