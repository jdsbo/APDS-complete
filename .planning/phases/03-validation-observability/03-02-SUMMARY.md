---
phase: 03-validation-observability
plan: 02
subsystem: api
tags: [zod, validation, express, schema]

# Dependency graph
requires:
  - phase: 03-01
    provides: Zod schema files (quotesSchema.js, portfolioSchema.js, watchlistSchema.js) and ValidationError class with 422

provides:
  - Zod-validated GET /quotes route with 50-symbol cap enforced before any Yahoo Finance call
  - Zod-validated POST /portfolios with field-level error messages on name/weight failures
  - Zod-validated PUT /portfolios/:id with partial schema enforcement
  - Zod-validated POST /watchlists with name and symbol format enforcement
  - Zod-validated PUT /watchlists/:id (previously zero validation — gap filled)
  - parseOrThrow module-level helper bridging ZodError to ValidationError

affects: [03-03, phase-04-e2e-testing]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - parseOrThrow helper: module-level function converts ZodError to ValidationError — single bridge, no duplication per handler
    - Schema-at-boundary: all user-controlled inputs parsed via schema.parse at route entry, before service calls

key-files:
  created: []
  modified:
    - src/routes/api.js

key-decisions:
  - "parseOrThrow placed at module level (not per-route) — single source of ZodError-to-ValidationError bridge logic"
  - "GET /quotes symbols now validated pre-Yahoo Finance call: 51-symbol request returns 422 without touching upstream API"
  - "PUT /watchlists/:id gained first-ever input validation via watchlistUpdateSchema — closes security gap identified in plan"

patterns-established:
  - "parseOrThrow(schema, data): canonical Zod bridge pattern for all future route validation in this codebase"

requirements-completed: [VAL-01, VAL-02, VAL-03]

# Metrics
duration: 1min
completed: 2026-04-17
---

# Phase 03 Plan 02: Zod Schema Wiring Summary

**parseOrThrow bridge wires five route handlers to Zod schemas, enforcing 50-symbol cap, portfolio field validation, and first-ever watchlist PUT validation via a single module-level helper**

## Performance

- **Duration:** 1 min
- **Started:** 2026-04-17T19:26:56Z
- **Completed:** 2026-04-17T19:28:06Z
- **Tasks:** 1 (+ 1 auto-approved checkpoint)
- **Files modified:** 1

## Accomplishments

- Replaced all manual if-chain validation in five route handlers with Zod schema calls
- Added `parseOrThrow` module-level helper that bridges `ZodError` to `ValidationError` — raw Zod output never reaches clients
- Filled the PUT /watchlists/:id zero-validation gap (previously no validation at all on this route)
- GET /quotes now enforces 50-symbol maximum before any Yahoo Finance network call

## Task Commits

Each task was committed atomically:

1. **Task 1: Wire Zod schemas into api.js routes** - `f1cafed` (feat)

## Files Created/Modified

- `src/routes/api.js` - Added ZodError import, three schema imports, parseOrThrow helper; replaced manual validation in GET /quotes, POST /portfolios, PUT /portfolios/:id, POST /watchlists, PUT /watchlists/:id

## Decisions Made

- `parseOrThrow` placed at module level — single bridge function, not duplicated per handler. Future routes follow the same pattern.
- `portfolioUpdateSchema.partial()` (established in Plan 01) allows PUT to accept any subset of fields — no additional code needed in the route handler.
- Zod `.trim()` on name fields means `name?.trim()` calls removed from route handlers — schema handles normalization.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All Zod validation is live and bridged to the global error handler chain
- VAL-01, VAL-02, VAL-03 requirements satisfied
- Phase 03 Plan 03 (E2E observability tests or graceful shutdown) can proceed immediately
- No blockers

---
*Phase: 03-validation-observability*
*Completed: 2026-04-17*
