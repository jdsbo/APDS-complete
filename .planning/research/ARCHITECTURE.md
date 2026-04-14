# Architecture Patterns: Security & Production Hardening for Express.js

**Project:** APDS — Portfolio Defense System
**Dimension:** Security middleware, structured logging, error handling layered into existing MVC
**Researched:** 2026-04-14
**Overall confidence:** HIGH (official Express docs + current library docs verified)

---

## Context: What Already Exists

The current architecture is a clean three-layer Express.js app:

```
server.js
  └── app.use(cors())             ← open, no origin restriction
  └── app.use(express.json())
  └── app.use(express.static())
  └── app.use('/api', apiRouter)
        └── src/routes/api.js    ← try-catch per route, console.error
              └── src/services/  ← business logic
                    └── src/config/constants.js
```

Known gaps: open CORS, no security headers, no rate limiting, console.log logging, no centralized error handling, no graceful shutdown.

The goal is to harden this stack without changing the route/service/data-access contract. All additions are middleware and cross-cutting concerns.

---

## Recommended Architecture: Hardened Middleware Stack

The hardening fits entirely into `server.js` and two new modules. Routes and services are untouched except for adopting a structured error class.

### Full Middleware Stack (in order)

```
server.js
  ├── [1] Environment validation (startup, not middleware)
  ├── [2] app.use(pinoHttp)          ← request/response logging
  ├── [3] app.use(helmet())          ← security headers
  ├── [4] app.use(cors(config))      ← restricted origin
  ├── [5] app.use(apiLimiter)        ← rate limiting on /api/*
  ├── [6] app.use(express.json())    ← body parsing
  ├── [7] app.use(express.static())  ← static frontend
  ├── [8] app.use('/api', apiRouter) ← routes (unchanged)
  ├── [9] app.use(notFoundHandler)   ← 404 for unmatched /api
  └── [10] app.use(errorHandler)     ← centralized 4-arg error handler
```

This ordering is load-bearing. Helmet and CORS must precede body parsing so security headers appear on every response including errors. The logging middleware comes first so every request is captured even if a later middleware rejects it. Rate limiting sits before route handlers but after CORS so rejected cross-origin requests don't consume rate limit budget.

---

## Component Boundaries

### New Components to Add

| Component | File | Responsibility | Communicates With |
|-----------|------|---------------|-------------------|
| Logger | `src/middleware/logger.js` | Create pino instance + pino-http middleware | server.js (mounts it), all other components can import the logger instance |
| Security Headers | `server.js` inline | Mount helmet() with CSP relaxed for SPA | No outbound — sets response headers |
| CORS Config | `src/config/cors.js` | Build cors options from env (allowed origins) | server.js mounts it |
| Rate Limiter | `src/middleware/rateLimiter.js` | express-rate-limit instances for /api | server.js mounts it |
| AppError Class | `src/errors/AppError.js` | Typed errors with statusCode + isOperational | Routes throw it, errorHandler catches it |
| Error Handler | `src/middleware/errorHandler.js` | Centralized 4-arg handler; logs + responds | Receives from all routes via next(err) |
| Not Found Handler | `src/middleware/notFoundHandler.js` | 404 for unmatched /api routes | Mounted before errorHandler |
| Env Validation | `src/config/env.js` | Parse + validate env vars at startup, fail fast | Imported by server.js before anything else |
| Graceful Shutdown | `server.js` inline | Handle SIGTERM/SIGINT, close server cleanly | server.listen return value |

### Existing Components (unchanged contract)

| Component | File | Notes |
|-----------|------|-------|
| API Router | `src/routes/api.js` | Routes change only to `throw new AppError(...)` instead of detecting status from message string |
| Services | `src/services/*.js` | No changes — they already throw descriptive errors |
| Config Constants | `src/config/constants.js` | PORT stays here; add ALLOWED_ORIGINS, RATE_LIMIT_* |

---

## Data Flow

### Request Lifecycle (Happy Path)

```
Client Request
  → pino-http logs incoming req
  → helmet sets security headers on res
  → cors validates Origin header (rejects non-allowed → 403)
  → rate limiter checks IP counter (rejects over-limit → 429)
  → express.json parses body
  → express.static serves frontend assets (short-circuits here for /)
  → apiRouter routes to handler
  → handler calls service
  → service returns data
  → handler calls res.json(data)
  → pino-http logs outgoing res with status + duration
```

### Request Lifecycle (Error Path)

```
Client Request
  → [same middleware stack]
  → handler throws new AppError(message, statusCode) or unexpected Error
  → next(err) invoked (manually in Express 4, automatically in Express 5)
  → pino errorHandler logs err.stack + req context
  → errorHandler sends:
      { success: false, error: err.message }  ← operational errors
      { success: false, error: 'Internal server error' }  ← unexpected (no leak)
```

### Logging Flow

```
All log events → pino (structured JSON to stdout)
  ├── Request log: { req, level: 'info', time, method, url, statusCode, responseTime }
  ├── Service warnings: logger.warn({ symbol }, 'Quote fetch failed, using fallback')
  ├── Error log: { err, req, level: 'error', time, stack }
  └── Startup log: { level: 'info', msg: 'APDS running', port, env }
```

In development, stdout can be piped through `pino-pretty` for human-readable output. In production, stdout is raw JSON consumed by any log aggregator.

---

## Patterns to Follow

### Pattern 1: AppError Class for Typed Operational Errors

The current pattern detects HTTP status from error message string (`err.message.includes('not found')`). This is fragile. Replace with a typed error class:

```javascript
// src/errors/AppError.js
export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // vs unexpected programmer errors
    Error.captureStackTrace(this, this.constructor);
  }
}
```

Routes then throw `new AppError('Portfolio not found', 404)` instead of detecting status from message strings. The centralized error handler reads `err.statusCode` directly.

### Pattern 2: Centralized Error Handler (4-arg Signature)

Express identifies error-handling middleware by its four-parameter signature. Position it last in `server.js` after all route and static middleware:

```javascript
// src/middleware/errorHandler.js
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  const isOperational = err.isOperational ?? false;

  // Log all errors — structured with pino
  req.log.error({ err, statusCode }, err.message);

  // Never leak unexpected error details to clients
  const message = isOperational ? err.message : 'Internal server error';

  res.status(statusCode).json({ success: false, error: message });
}
```

### Pattern 3: Middleware Ordering (Security-First)

Helmet before CORS, CORS before rate limiting, rate limiting before body parsing. This ensures:
- Security headers on ALL responses including early rejections
- CORS rejects before consuming rate-limit budget
- Body is only parsed for requests that pass all guards

### Pattern 4: Structured Logger as Singleton

Create one pino instance in `src/middleware/logger.js` and export it. Services import this logger directly instead of calling `console.log`. The pino-http middleware uses the same instance so request IDs and context propagate through the log stream.

```javascript
// src/middleware/logger.js
import pino from 'pino';

const isDev = process.env.NODE_ENV !== 'production';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: isDev ? { target: 'pino-pretty' } : undefined,
});

export { pinoHttp } from 'pino-http'; // re-export for server.js
```

### Pattern 5: CORS Locked to localhost

This is a single-user local dashboard. CORS should allow only `http://localhost:PORT`. The open `cors()` call currently allows all origins, which is unnecessary even for local use:

```javascript
// src/config/cors.js
import { PORT } from './constants.js';

export const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : [`http://localhost:${PORT}`],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
};
```

### Pattern 6: Rate Limiting for External API Protection

Yahoo Finance has rate limits. This app fetches from it on demand. A single burst of `/api/quotes` calls could exhaust the upstream limit. Rate limiting the `/api` router protects both the server and the upstream:

```javascript
// src/middleware/rateLimiter.js
import { rateLimit } from 'express-rate-limit';

// General API limiter
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,                  // sufficient for intensive dashboard use
  standardHeaders: true,     // return RateLimit-* headers
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please slow down.' },
});

// Tighter limiter for market data endpoints (protects Yahoo Finance upstream)
export const quotesLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  max: 30,                   // well below 60-second cache TTL benefit
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Quote requests throttled.' },
});
```

### Pattern 7: Graceful Shutdown

The server needs to handle SIGTERM and SIGINT to stop accepting new connections while in-flight requests complete. This is standard in containerized or process-managed deployments:

```javascript
// In server.js after server = app.listen(...)
const shutdown = (signal) => {
  logger.info({ signal }, 'Shutdown signal received');
  server.close(() => {
    logger.info('All connections closed, exiting');
    process.exit(0);
  });
  // Force exit after 10s if connections don't drain
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
```

### Pattern 8: Environment Validation at Startup

Fail fast with a clear error if required env vars are missing, rather than surfacing cryptic errors deep in request handling:

```javascript
// src/config/env.js
const REQUIRED_VARS = []; // This app has no secrets; PORT has a default
const OPTIONAL_VARS = {
  PORT: '3000',
  NODE_ENV: 'development',
  LOG_LEVEL: 'info',
  ALLOWED_ORIGINS: null,
};

export function validateEnv() {
  for (const key of REQUIRED_VARS) {
    if (!process.env[key]) throw new Error(`Missing required env var: ${key}`);
  }
  // Apply defaults for optional vars
  for (const [key, defaultVal] of Object.entries(OPTIONAL_VARS)) {
    if (!process.env[key] && defaultVal !== null) {
      process.env[key] = defaultVal;
    }
  }
}
```

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Status Detection via String Matching

**What:** `err.message.includes('not found') ? 404 : 500`
**Why bad:** Brittle — any wording change breaks status codes. Untestable without string coupling.
**Instead:** Throw `new AppError('Portfolio not found', 404)` and read `err.statusCode` in handler.

### Anti-Pattern 2: Leaking Stack Traces to Clients

**What:** `res.status(500).json({ error: err.message })` on unexpected errors
**Why bad:** Stack traces, file paths, and internal implementation details leak to the browser.
**Instead:** Distinguish `isOperational` errors (safe to surface) from unexpected errors (return generic message, log internally).

### Anti-Pattern 3: console.log as Production Logging

**What:** `console.log`, `console.error` throughout server and services
**Why bad:** Unstructured, no log levels, no timestamps in machine-parseable format, no request context.
**Instead:** pino logger singleton imported wherever logging is needed. console.* calls removed entirely.

### Anti-Pattern 4: Mounting Rate Limiter After Routes

**What:** Placing `app.use(rateLimiter)` after `app.use('/api', apiRouter)`
**Why bad:** Rate limiter never executes — routes handle the request first.
**Instead:** Rate limiter must precede all route handlers in the middleware stack.

### Anti-Pattern 5: Blocking Shutdown Without Drain

**What:** `process.exit(0)` on SIGTERM without calling `server.close()`
**Why bad:** In-flight requests are killed mid-response; clients get connection resets.
**Instead:** `server.close(callback)` lets current connections finish before exit.

### Anti-Pattern 6: Helmet With CSP Blocking the SPA

**What:** Default Helmet CSP blocks inline scripts, which vanilla JS SPAs often use
**Why bad:** The pre-built SPA may stop working in browser after Helmet is added.
**Instead:** Set CSP to `false` in helmet config initially, or explicitly allow `'self'` scripts. Audit the SPA's inline script usage first.

---

## Suggested Build Order

Components must be built in this dependency order within the milestone:

```
Phase 1 (Foundation)
  1. AppError class          ← no deps, needed by everything else
  2. env.js validation       ← no deps, startup-only

Phase 2 (Cross-Cutting Infrastructure)
  3. logger.js (pino)        ← depends on env vars (LOG_LEVEL, NODE_ENV)
  4. corsOptions config      ← depends on env vars (ALLOWED_ORIGINS, PORT)
  5. rateLimiter.js          ← no deps beyond express-rate-limit

Phase 3 (Middleware Wiring)
  6. errorHandler.js         ← depends on AppError class + logger
  7. notFoundHandler.js      ← no deps
  8. server.js refactor      ← assembles all above in correct order

Phase 4 (Service Cleanup)
  9. Replace console.* in services with logger imports
  10. Replace string-based status detection in routes with AppError throws

Phase 5 (Testing)
  11. E2E tests validate security headers present
  12. E2E tests validate rate limit headers
  13. E2E tests validate error response shape consistency
```

This order ensures each component can be added and tested independently before the next builds on it.

---

## New File Layout

```
src/
  config/
    constants.js    ← existing (add RATE_LIMIT_* constants)
    cors.js         ← NEW: CORS options object
    env.js          ← NEW: env validation + defaults
  errors/
    AppError.js     ← NEW: typed operational error class
  middleware/
    logger.js       ← NEW: pino instance + pino-http export
    rateLimiter.js  ← NEW: apiLimiter + quotesLimiter
    errorHandler.js ← NEW: centralized 4-arg error handler
    notFoundHandler.js ← NEW: 404 for unmatched /api routes
  routes/
    api.js          ← existing (throw AppError instead of string-detect)
  services/
    *.js            ← existing (replace console.* with logger.*)
server.js           ← existing (restructure middleware stack)
```

---

## Scalability Considerations

| Concern | Current State | After Hardening |
|---------|--------------|----------------|
| Concurrent users | Open CORS + no limiting = abuse possible | Rate limiting + CORS restriction contains surface area |
| Yahoo Finance upstream | No throttle on client side — burst possible | quotesLimiter + existing 60s cache prevents abuse |
| Log volume | console.log uncontrolled | pino log levels allow runtime filtering (LOG_LEVEL=warn) |
| Error debugging | Stack traces in client response | Stack in server logs, clean message to client |
| Deployment reliability | No graceful shutdown | SIGTERM drain allows zero-downtime restarts |

---

## Sources

- [Express Security Best Practices (official)](https://expressjs.com/en/advanced/best-practice-security.html) — HIGH confidence
- [Express Error Handling Guide (official)](https://expressjs.com/en/guide/error-handling.html) — HIGH confidence
- [Express Graceful Shutdown (official)](https://expressjs.com/en/advanced/healthcheck-graceful-shutdown.html) — HIGH confidence
- [Rate Limiting in Express.js — Better Stack](https://betterstack.com/community/guides/scaling-nodejs/rate-limiting-express/) — MEDIUM confidence (verified against official express-rate-limit docs)
- [Pino Logger Complete Guide — Better Stack](https://betterstack.com/community/guides/logging/how-to-install-setup-and-use-pino-to-log-node-js-applications/) — MEDIUM confidence
- [helmet vs cors vs express-rate-limit — PkgPulse 2026](https://www.pkgpulse.com/blog/helmet-vs-cors-vs-express-rate-limit-express-security-2026) — MEDIUM confidence
- [Node.js Security Best Practices 2026 — Medium](https://medium.com/@sparklewebhelp/node-js-security-best-practices-for-2026-3b27fb1e8160) — LOW confidence (WebSearch only, no official verification)

---

*Architecture research: 2026-04-14*
