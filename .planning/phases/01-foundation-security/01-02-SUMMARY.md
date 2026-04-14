---
phase: 01-foundation-security
plan: "02"
subsystem: api
tags: [security, cors, rate-limiting, error-handling, helmet, express-rate-limit]

# Dependency graph
requires:
  - phase: 01-foundation-security/01-01
    provides: AppError class hierarchy (isOperational, statusCode, code properties consumed at runtime)
provides:
  - CORS options builder from ALLOWED_ORIGINS env var (src/config/cors.js)
  - Global apiLimiter (500/15min) and quotesLimiter (30/60s) rate limiters (src/middleware/rateLimiter.js)
  - 4-arg Express error handler returning JSON { status, message, code } (src/middleware/errorHandler.js)
  - 404 not-found handler for unmatched routes (src/middleware/notFoundHandler.js)
affects: [01-foundation-security/01-03, server.js wiring]

# Tech tracking
tech-stack:
  added:
    - helmet@^8.1.0 (security headers — contentSecurityPolicy disabled for SPA compat)
    - express-rate-limit@^8.3.2 (IP-based rate limiting, v8 API)
  patterns:
    - isOperational flag on errors to distinguish safe vs opaque messages in error handler
    - express-rate-limit v8 API — use limit (not max), standardHeaders: 'draft-8' (not true)
    - CORS origin allowlist from ALLOWED_ORIGINS env var, null origin allowed for same-origin SPA

key-files:
  created:
    - src/config/cors.js
    - src/middleware/rateLimiter.js
    - src/middleware/errorHandler.js
    - src/middleware/notFoundHandler.js
    - src/middleware/errorHandler.test.mjs
  modified:
    - package.json (added helmet, express-rate-limit)
    - package-lock.json

key-decisions:
  - "express-rate-limit v8 API: use limit (not max) and standardHeaders: 'draft-8' (not true) per v8 deprecation"
  - "errorHandler 4-arg signature is mandatory — Express identifies error handlers by arity; removing next breaks it"
  - "Non-operational errors: always return Internal server error message, never leak internal error details"
  - "null origin allowed in CORS for same-origin SPA requests (D-13)"

patterns-established:
  - "Error response shape: { status: number, message: string, code: string } (D-01)"
  - "isOperational pattern: AppError subclasses set isOperational=true, allows errorHandler to expose message safely"
  - "Production guard: process.env.NODE_ENV !== production for stack trace inclusion (D-03)"

requirements-completed: [ERR-02, ERR-03, SEC-01, SEC-02, SEC-03, SEC-04]

# Metrics
duration: 2min
completed: 2026-04-14
---

# Phase 01 Plan 02: Security Middleware Summary

**CORS origin allowlist, rate limiters (500/15min + 30/60s), and 4-arg error handler with operational/non-operational error distinction and production stack suppression**

## Performance

- **Duration:** 2 min
- **Started:** 2026-04-14T20:06:24Z
- **Completed:** 2026-04-14T20:08:06Z
- **Tasks:** 2 (plus TDD test commit)
- **Files modified:** 7

## Accomplishments

- Installed helmet@^8.1.0 and express-rate-limit@^8.3.2
- Built CORS options builder from ALLOWED_ORIGINS env var with null origin support (D-12, D-13)
- Built global apiLimiter (500 req/15min) and quotesLimiter (30 req/60s) using express-rate-limit v8 API (D-08, D-09)
- Built 4-arg Express error handler with isOperational flag for safe vs opaque message exposure (D-01, D-03, D-04)
- Built not-found handler returning 404 JSON with method/path in message and NOT_FOUND code
- 8 unit tests pass (TDD: RED then GREEN)

## Task Commits

1. **Task 1: Install security packages and create CORS + rate limiter middleware** - `3ef3055` (feat)
2. **Task 2: TDD RED — failing tests for errorHandler and notFoundHandler** - `d08b16b` (test)
3. **Task 2: TDD GREEN — implement errorHandler and notFoundHandler** - `473d58c` (feat)

## Files Created/Modified

- `src/config/cors.js` — buildCorsOptions() from ALLOWED_ORIGINS env var, null origin allowed (D-12, D-13)
- `src/middleware/rateLimiter.js` — apiLimiter (500/15min) and quotesLimiter (30/60s), v8 API (D-08, D-09)
- `src/middleware/errorHandler.js` — 4-arg Express error handler, { status, message, code } shape (D-01, D-03, D-04)
- `src/middleware/notFoundHandler.js` — 404 JSON handler for unmatched routes
- `src/middleware/errorHandler.test.mjs` — 8 unit tests for both middleware
- `package.json` — added helmet@^8.1.0 and express-rate-limit@^8.3.2
- `package-lock.json` — updated lockfile

## Decisions Made

- express-rate-limit v8 API enforced: `limit` (not `max`), `standardHeaders: 'draft-8'` (not `true`) to avoid deprecation warnings
- errorHandler must have exactly 4 parameters including `next` — Express identifies error middleware by arity
- Non-operational errors always return `'Internal server error'` and `'INTERNAL_ERROR'` code to prevent internal detail leakage
- CORS allows null origin for same-origin requests from the SPA (D-13)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

All four middleware modules are ready to wire into server.js in Plan 03:
- `buildCorsOptions()` for cors middleware
- `apiLimiter` for global /api rate limiting
- `quotesLimiter` for per-route mounting in api.js
- `errorHandler` as the last app.use() in server.js
- `notFoundHandler` before errorHandler for unmatched routes

No blockers.

---
*Phase: 01-foundation-security*
*Completed: 2026-04-14*
