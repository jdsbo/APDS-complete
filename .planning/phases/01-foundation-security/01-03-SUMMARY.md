---
phase: 01-foundation-security
plan: "03"
subsystem: api
tags: [express, helmet, cors, rate-limiting, error-handling, middleware]

# Dependency graph
requires:
  - phase: 01-foundation-security-plan-01
    provides: AppError class hierarchy (NotFoundError, ValidationError, UpstreamError) and validateEnv()
  - phase: 01-foundation-security-plan-02
    provides: buildCorsOptions(), apiLimiter, quotesLimiter, errorHandler, notFoundHandler

provides:
  - Restructured server.js middleware stack with all Phase 1 security middleware in correct order
  - portfolioStore.js throwing typed NotFoundError/ValidationError instead of plain Error
  - api.js routes using next(err) pattern throughout with quotesLimiter on /quotes
  - Full Phase 1 requirements satisfied (ERR-01, ERR-02, ERR-03, ENV-01, ENV-02, SEC-01..SEC-04)

affects:
  - phase-02
  - phase-03
  - phase-04

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "next(err) propagation: all async route catch blocks delegate to errorHandler via next(err)"
    - "Typed service errors: NotFoundError/ValidationError propagate cleanly through errorHandler"
    - "Middleware order: helmet -> cors -> apiLimiter -> json -> static -> routes -> notFound -> errorHandler"
    - "Fail-fast startup: validateEnv() called before app creation, exits immediately on invalid PORT"

key-files:
  created: []
  modified:
    - server.js
    - src/routes/api.js
    - src/services/portfolioStore.js

key-decisions:
  - "portfolioStore GET /portfolios/:id route retains null check with structured 404 JSON (not throwing) since getPortfolio() returns null by design for not-found"
  - "All catch blocks in api.js now use next(err) only — error shape determined by errorHandler reading err.statusCode from AppError subclasses"
  - "validateEnv() called before any other imports in server.js to guarantee dotenv has loaded before cors/routes evaluate process.env"

patterns-established:
  - "next(err): every async route handler has try-catch calling next(err) in catch — no inline res.status in catch blocks"
  - "Typed throws: service layer throws NotFoundError/ValidationError, routes never inspect err.message"
  - "Middleware ordering: helmet first, errorHandler absolute last"

requirements-completed:
  - ERR-01
  - ERR-02
  - ERR-03
  - ENV-01
  - ENV-02
  - SEC-01
  - SEC-02
  - SEC-03
  - SEC-04

# Metrics
duration: 2min
completed: 2026-04-14
---

# Phase 01 Plan 03: Integration — Wire Phase 1 Infrastructure Summary

**Full Phase 1 security infrastructure wired: helmet+CORS+rate-limiting middleware stack in server.js, typed NotFoundError/ValidationError throws in portfolioStore.js, and next(err) propagation in all api.js route handlers**

## Performance

- **Duration:** 2 min
- **Started:** 2026-04-14T20:10:09Z
- **Completed:** 2026-04-14T20:12:01Z
- **Tasks:** 2 executed (1 auto-approved checkpoint)
- **Files modified:** 3

## Accomplishments

- Restructured server.js from 22-line minimal server to full security middleware stack with validateEnv fail-fast startup, helmet, CORS allowlist, rate limiting, body size limit, and proper error handler ordering
- Migrated portfolioStore.js to throw typed NotFoundError (6 sites) and ValidationError (2 sites) instead of plain Error, enabling errorHandler to return structured JSON automatically
- Replaced all 6 string-match error detection patterns and 13 inline catch responses in api.js with `next(err)`, adding quotesLimiter as route-level middleware on /quotes

## Task Commits

Each task was committed atomically:

1. **Task 1: Migrate portfolioStore.js to throw typed errors** - `1f7950e` (feat)
2. **Task 2: Restructure server.js and migrate api.js error handling** - `b40f65b` (feat)

## Files Created/Modified

- `server.js` - Full rewrite: validateEnv() first, helmet/cors/apiLimiter/json/static/routes/notFound/errorHandler in correct order
- `src/routes/api.js` - All catch blocks replaced with next(err), quotesLimiter mounted on /quotes route, next param added to all async handlers
- `src/services/portfolioStore.js` - Import added for NotFoundError/ValidationError; all 8 plain throw new Error() replaced with typed errors

## Decisions Made

- `getPortfolio()` returns null by design (not throwing), so the GET /portfolios/:id route retains an explicit null check returning structured `{ status: 404, message, code }` JSON — this is correct behavior, not a string-match pattern
- `validateEnv()` placed before other imports in server.js to ensure dotenv has loaded before any module evaluates `process.env` (correct load order)
- All inline `res.status().json()` calls in catch blocks removed — error status codes now derive from `err.statusCode` in errorHandler, eliminating the brittle string-match detection

## Deviations from Plan

None — plan executed exactly as written. All 8 portfolioStore throw sites replaced, all 6 string-match patterns removed, all catch blocks use next(err), server.js middleware in exact specified order.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Phase 1 complete: all 9 requirements satisfied (ERR-01..03, ENV-01..02, SEC-01..04)
- Server starts cleanly with npm start, logs APDS startup message
- Security headers (X-Frame-Options, X-Content-Type-Options) on every response via helmet
- SPA dashboard loads without going blank (CSP disabled per D-05)
- CORS rejects unlisted origins
- All service errors return JSON { status, message, code } — never { error: ... } or HTML
- Rate limit headers appear on /api responses
- Stack traces hidden in production (NODE_ENV=production)
- Ready for Phase 2 (structured logging) and Phase 3 (Zod validation)

## Self-Check

### Files exist:
- server.js — present (rewritten)
- src/routes/api.js — present (migrated)
- src/services/portfolioStore.js — present (typed errors)

### Commits exist:
- 1f7950e — Task 1 (portfolioStore typed errors)
- b40f65b — Task 2 (server.js + api.js migration)

## Self-Check: PASSED

---
*Phase: 01-foundation-security*
*Completed: 2026-04-14*
