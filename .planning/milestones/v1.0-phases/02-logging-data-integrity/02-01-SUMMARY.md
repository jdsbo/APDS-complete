---
phase: 02-logging-data-integrity
plan: "01"
subsystem: infra
tags: [pino, pino-http, pino-pretty, structured-logging, correlation-id, express-middleware]

# Dependency graph
requires:
  - phase: 01-foundation-security
    provides: validateEnv() with LOG_LEVEL/NODE_ENV already loaded into process.env; errorHandler 4-arg signature

provides:
  - pino singleton logger exported from src/middleware/logger.js
  - pino-http httpLogger middleware with auto-generated per-request correlation IDs
  - structured JSON HTTP access logs on every request (req.id correlation)
  - req.log.error() in errorHandler linking error logs to access logs via correlation ID
  - development mode: pino-pretty colored human-readable output
  - production mode: raw JSON log lines
  - no console.* calls in server.js or errorHandler.js

affects: [02-02, api, services, testing]

# Tech tracking
tech-stack:
  added:
    - pino@10.3.1 (production)
    - pino-http@11.0.0 (production)
    - pino-pretty@13.1.3 (devDependency)
  patterns:
    - Logger singleton: one pino instance in src/middleware/logger.js, imported by consumers
    - httpLogger first: app.use(httpLogger) before all other middleware to log rejected requests
    - req.log for request-scoped logging: error handler uses req.log.error for correlation ID propagation
    - Transport gating: pino-pretty only in NODE_ENV !== production

key-files:
  created:
    - src/middleware/logger.js
  modified:
    - server.js
    - src/middleware/errorHandler.js
    - package.json
    - package-lock.json

key-decisions:
  - "pino-http receives logger instance via pinoHttp({ logger }) — never bare pinoHttp() — so req.log shares stream and correlation context with global logger"
  - "LOG_LEVEL read from process.env.LOG_LEVEL directly in logger.js (not config object) because logger.js initializes at module load time, after validateEnv() writes back to process.env"
  - "httpLogger mounted first in middleware stack (before helmet/cors) so requests rejected by security middleware still appear in access logs"
  - "errorHandler uses req.log ?? logger pattern — req.log is primary (carries correlation ID), global logger is defensive fallback only"

patterns-established:
  - "Pattern: Logger singleton — import { logger } from src/middleware/logger.js — never import pino directly in services"
  - "Pattern: req.log for middleware/route handlers — req.log.error/warn for any code with Express req context"
  - "Pattern: global logger for services — marketData.js, reportBuilder.js use logger.warn/error (no req access)"

requirements-completed: [LOG-01, LOG-02, LOG-03]

# Metrics
duration: 2min
completed: 2026-04-17
---

# Phase 02 Plan 01: Pino Logger Singleton Summary

**Pino structured logging wired into Express via pino-http as first middleware, with per-request correlation IDs and pino-pretty in development**

## Performance

- **Duration:** 2 min
- **Started:** 2026-04-17T19:02:19Z
- **Completed:** 2026-04-17T19:03:38Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Created src/middleware/logger.js exporting `logger` (pino singleton) and `httpLogger` (pino-http middleware) — 13 lines
- Mounted httpLogger as the first app.use() call in server.js, before helmet/cors/rate-limiting
- Replaced console.log startup message in server.js with logger.info({ port }, 'APDS running')
- Added req.log.error({ err, statusCode }, message) to errorHandler.js for correlation ID-linked error logging
- Installed pino@10.3.1, pino-http@11.0.0 (production) and pino-pretty@13.1.3 (dev)
- Development mode: pino-pretty colored human-readable output confirmed working

## Task Commits

Each task was committed atomically:

1. **Task 1: Create pino logger singleton** - `16ab0a9` (feat)
2. **Task 2: Wire httpLogger into server.js and add req.log.error to errorHandler** - `43bffe7` (feat)

**Plan metadata:** _(to be recorded after final commit)_

## Files Created/Modified

- `src/middleware/logger.js` - Pino singleton (logger) and pino-http middleware (httpLogger) exports
- `server.js` - Added httpLogger as first middleware; replaced console.log with logger.info
- `src/middleware/errorHandler.js` - Added req.log.error({ err, statusCode }, message) with correlation ID; logger as fallback
- `package.json` - Added pino, pino-http (prod), pino-pretty (dev)
- `package-lock.json` - Updated lockfile

## Decisions Made

- Used `process.env.LOG_LEVEL ?? 'info'` directly in logger.js rather than importing config object, because logger.js evaluates at import time (after validateEnv() has written LOG_LEVEL back to process.env via side effect)
- httpLogger must receive the existing logger instance (`pinoHttp({ logger })`), not be constructed independently — two separate pino instances cannot share correlation IDs (shared stream is required)
- Transport gated strictly on `process.env.NODE_ENV !== 'production'` per pino-pretty pitfall — ANSI escape codes in production logs break log aggregators
- req.log is primary logging path in errorHandler (carries correlation ID); global logger is defensive fallback only

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

Port 5000 was already in use during server startup test. Re-ran with PORT=5099 which confirmed pino-pretty colored output and APDS running log line as expected. Not a code issue.

## Known Stubs

None — all three exports (logger, httpLogger, req.log.error) are fully wired and producing real output.

## User Setup Required

None - no external service configuration required. pino-pretty runs automatically in development (NODE_ENV !== production).

## Next Phase Readiness

- Logger singleton ready for Phase 02 Plan 02 (data integrity / marketData.js console.warn replacements)
- marketData.js still uses console.warn (lines 55, 77) — those will be replaced in 02-02
- api.js quotes/report endpoints still return getQuotes() without metadata fields — Phase 02-02 will add isLive/cacheAge/dataSource/warnings
- errorHandler now logs errors via req.log.error with correlation ID — correlated tracing fully functional

---
*Phase: 02-logging-data-integrity*
*Completed: 2026-04-17*
