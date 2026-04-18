# Phase 1: Foundation + Security - Research

**Researched:** 2026-04-14
**Domain:** Express.js security middleware, typed error handling, environment config validation
**Confidence:** HIGH (all core libraries verified against npm registry; codebase directly inspected)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Error responses use consistent JSON shape: `{ status: number, message: string, code: string }` — never HTML stack traces
- **D-02:** AppError base class with subclasses: NotFoundError (404), ValidationError (400/422), UpstreamError (502)
- **D-03:** Stack traces stripped from responses when NODE_ENV is production; included in development for debugging
- **D-04:** Single global error handler middleware (4-arg signature) mounted as the LAST middleware in server.js
- **D-05:** Start with `contentSecurityPolicy: false` in Helmet config — the pre-built SPA in `public/` may use inline scripts that default CSP blocks
- **D-06:** All other Helmet defaults enabled (X-Frame-Options, X-Content-Type-Options, HSTS, etc.)
- **D-07:** CSP tightening deferred to after SPA inspection confirms what directives are safe
- **D-08:** Global API rate limit: 500 requests per 15 minutes (sized for dashboard polling 5 endpoints every 60s)
- **D-09:** Quotes endpoint rate limit: 30 requests per minute (protects Yahoo Finance upstream)
- **D-10:** In-memory store (MemoryStore) — single-process single-user dashboard, no Redis needed
- **D-11:** Use `app.set('trust proxy', 1)` (hop count) NOT `true` (boolean) to prevent IP spoofing bypass
- **D-12:** CORS origins from ALLOWED_ORIGINS environment variable, defaulting to `http://localhost:5000`
- **D-13:** Allow null origin for same-origin requests from the served SPA
- **D-14:** Validate at startup: PORT (number, default 5000), ALLOWED_ORIGINS (comma-separated, default localhost), NODE_ENV (string, default development), LOG_LEVEL (string, default info)
- **D-15:** Fail fast with descriptive error message if validation fails — server must not bind to port with invalid config

### Claude's Discretion

- Error code naming convention (e.g., ERR_NOT_FOUND vs NOT_FOUND)
- Exact helmet option configuration beyond CSP
- Rate limit response headers (standard Retry-After is expected)
- JSON body size limit value (research suggests 10kb for express.json)

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.

</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ERR-01 | Server uses custom error classes (AppError, NotFoundError, ValidationError, UpstreamError) with HTTP status codes instead of string matching | AppError pattern documented in STACK.md and ARCHITECTURE.md; 6 string-match sites identified in api.js |
| ERR-02 | Single global error handler middleware catches all errors and returns consistent JSON error responses | 4-arg Express error handler pattern; must be LAST in server.js after all routes |
| ERR-03 | Error responses never leak stack traces or internal details in production | Conditional stack inclusion on NODE_ENV; isOperational flag to distinguish safe vs opaque messages |
| ENV-01 | Server validates all environment variables at startup and fails fast with clear messages if config is invalid | validateEnv() pattern; runs before server.listen(); native JS (no library needed) |
| ENV-02 | PORT, ALLOWED_ORIGINS, LOG_LEVEL, and NODE_ENV are configurable via environment variables with sensible defaults | dotenv for .env file loading; defaults applied in env.js validation module |
| SEC-01 | Server sends security headers via helmet without breaking the pre-built SPA | helmet@8.1.0 with contentSecurityPolicy: false (D-05); SPA has inline script + Google Fonts external loads |
| SEC-02 | CORS is restricted to configured origins instead of open to all domains | cors() currently allows all origins; replace with origin allowlist from ALLOWED_ORIGINS env var |
| SEC-03 | API endpoints are rate-limited (global limit + stricter limit on quote-fetching endpoints) | express-rate-limit@8.3.2; global 500/15min + quotes 30/60s; mount before routes |
| SEC-04 | JSON body size is limited to prevent payload bombing | express.json({ limit: '10kb' }); 10kb comfortably covers largest portfolio payload |

</phase_requirements>

---

## Summary

Phase 1 is a brownfield hardening phase — no new business logic, only cross-cutting infrastructure added on top of an existing working Express app. The codebase is clean and well-structured (immutable patterns, async/await, ESM throughout), which makes integration straightforward. The risks are entirely in middleware ordering, CSP/SPA compatibility, and the six string-match error-detection sites in `api.js` that need typed error class adoption.

The SPA inspection reveals a critical finding for the CSP decision: `public/index.html` contains a Perplexity-injected inline `<script data-pplx-inline-edit>` block. This is an actual inline script that Helmet's default CSP would block. Additionally the SPA loads fonts from `fonts.googleapis.com` and `fonts.gstatic.com` — any CSP enforcement must allowlist these. The locked decision D-05 (`contentSecurityPolicy: false`) is correct and necessary; enabling CSP with defaults would silently break the dashboard.

All three security libraries (helmet, express-rate-limit, dotenv) are verified at current versions on npm. None are installed yet — the current package.json has only cors, express, node-fetch, yahoo-finance2, and @playwright/test. The implementation is straightforward: install three packages, create six new files, and restructure server.js's middleware stack.

**Primary recommendation:** Build in strict dependency order — AppError class first (no deps), then env validation, then security middleware, then the error handler wiring in server.js. The string-match migration in api.js should happen after the error handler is wired, so there is always a working fallback during development.

---

## Standard Stack

### Core Additions for Phase 1

| Library | Version (verified) | Purpose | Install Status |
|---------|-------------------|---------|----------------|
| helmet | 8.1.0 (latest) | Security headers (X-Frame-Options, HSTS, X-Content-Type-Options, etc.) | NOT installed |
| express-rate-limit | 8.3.2 (latest) | IP-based rate limiting with standard RateLimit-* headers | NOT installed |
| dotenv | 17.4.2 (latest) | Load .env files into process.env at startup | NOT installed |

**Versions confirmed:** `npm view helmet version` → 8.1.0; `npm view express-rate-limit version` → 8.3.2; `npm view dotenv version` → 17.4.2

### Custom Code (No Library Needed)

| Problem | Approach | Why Native |
|---------|----------|-----------|
| Custom error classes | `src/errors/AppError.js` — native JS class hierarchy | 20 lines of code; any npm package adds dependency weight for trivial value |
| Environment validation | `src/config/env.js` — native validation loop | 4 vars with defaults; no schema library justified for this scope |

### Existing Stack (Unchanged)

| Library | Version | Notes |
|---------|---------|-------|
| express | 4.22.1 (installed) | No upgrade — 4.x stays for this milestone |
| cors | 2.8.6 (installed) | Keep, reconfigure with origin allowlist |
| @playwright/test | 1.59.1 (installed) | E2E test runner; existing tests remain |

### What NOT to Install in Phase 1

| Library | Reason to Exclude |
|---------|------------------|
| pino / pino-http | Phase 2 (Logging) — not in scope here |
| zod | Phase 3 (Input Validation) — not in scope here |
| Redis | Out of scope for entire milestone |

**Installation command for Phase 1:**

```bash
npm install helmet@^8.1.0 express-rate-limit@^8.3.2 dotenv@^17.0.0
```

---

## SPA Inspection: Critical CSP Findings

**Why this section exists:** STATE.md identified "Inspect public/assets/index-D8xg3hvy.js before writing Helmet CSP config" as a pre-step blocker. This research resolves it.

### What the SPA Requires

| Resource Type | Details | CSP Implication |
|--------------|---------|----------------|
| Inline script block | `<script data-pplx-inline-edit>` in index.html (89 lines of inline JS) | `'unsafe-inline'` required for scriptSrc — OR CSP disabled |
| Module script | `<script type="module" src="./assets/index-D8xg3hvy.js">` | `'self'` scriptSrc |
| External CSS (Google Fonts) | `fonts.googleapis.com` preconnect + stylesheet link | styleSrc must allowlist fonts.googleapis.com |
| External font files | `fonts.gstatic.com` | fontSrc must allowlist fonts.gstatic.com |
| Inline styles (JS-driven) | `innerHTML` calls in bundle (3 occurrences) | `'unsafe-inline'` in styleSrc |
| eval | 1 occurrence in JS bundle | `'unsafe-eval'` in scriptSrc if CSP enabled |

**Conclusion:** Default Helmet CSP would break the dashboard because:
1. The inline Perplexity script requires `'unsafe-inline'`
2. The JS bundle uses `eval` (requires `'unsafe-eval'`)
3. Google Fonts requires external origins

Decision D-05 (`contentSecurityPolicy: false`) is confirmed correct. Enabling CSP requires `'unsafe-inline'` and `'unsafe-eval'` in scriptSrc, which neutralizes most of CSP's XSS protection anyway — so disabling CSP entirely until a proper nonce-based strategy is feasible is the right call.

---

## Architecture Patterns

### New File Layout

```
src/
  config/
    constants.js      (existing — PORT already here, no changes needed to file)
    env.js            (NEW — startup validation + .env loading)
    cors.js           (NEW — CORS options object from ALLOWED_ORIGINS)
  errors/
    AppError.js       (NEW — AppError + NotFoundError + ValidationError + UpstreamError)
  middleware/
    rateLimiter.js    (NEW — apiLimiter + quotesLimiter instances)
    errorHandler.js   (NEW — 4-arg Express error handler)
    notFoundHandler.js (NEW — 404 for unmatched /api/* routes)
  routes/
    api.js            (existing — throw AppError instead of string-match)
  services/
    *.js              (existing — unchanged in Phase 1)
server.js             (existing — restructure middleware stack)
.env.example          (NEW — document supported env vars)
```

### Middleware Stack Order (load-bearing)

```
server.js

  [startup] validateEnv()                  ← before anything — fail fast
  [startup] dotenv.config()               ← loads .env into process.env

  app.use(helmet({ contentSecurityPolicy: false }))  ← [1] security headers first
  app.use(cors(corsOptions))                          ← [2] CORS (restricted origins)
  app.use('/api', apiLimiter)                         ← [3] global rate limit on /api
  app.use(express.json({ limit: '10kb' }))            ← [4] body parsing (guarded)
  app.use(express.static(path.join(__dirname, 'public')))  ← [5] SPA assets
  app.use('/api', apiRouter)                          ← [6] route handlers
  app.get('*', SPA fallback)                          ← [7] SPA index.html fallback
  app.use(notFoundHandler)                            ← [8] 404 for unmatched /api
  app.use(errorHandler)                               ← [9] LAST — centralized errors
```

**Why this order matters:**
- Helmet before CORS so security headers appear on CORS rejection responses
- CORS before rate limiting so cross-origin rejects don't consume rate limit budget
- Body parser before routes but after security — body only parsed for allowed requests
- Error handler MUST be last (4-arg signature recognized by Express only when all routes registered)

### Pattern 1: AppError Class Hierarchy

```javascript
// src/errors/AppError.js
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class UpstreamError extends AppError {
  constructor(message = 'Upstream service error') {
    super(message, 502, 'UPSTREAM_ERROR');
  }
}
```

**Error code naming convention (Claude's Discretion):** Use UPPER_SNAKE_CASE codes without `ERR_` prefix: `NOT_FOUND`, `VALIDATION_ERROR`, `UPSTREAM_ERROR`, `INTERNAL_ERROR`. This matches the existing codebase naming style (UPPER_SNAKE_CASE constants throughout).

### Pattern 2: Error Response Shape

Decision D-01 specifies: `{ status: number, message: string, code: string }`

```javascript
// src/middleware/errorHandler.js
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  const isOperational = err.isOperational ?? false;

  const message = isOperational ? err.message : 'Internal server error';
  const code = isOperational ? (err.code ?? 'INTERNAL_ERROR') : 'INTERNAL_ERROR';

  const body = {
    status: statusCode,
    message,
    code,
  };

  // Include stack in development only (D-03)
  if (process.env.NODE_ENV !== 'production') {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
```

**Note on existing response format:** Current error responses use `{ error: "message" }`. After Phase 1, the shape changes to `{ status, message, code }`. The existing Playwright tests in `tests/e2e.spec.mjs` check for `body.ok` on health and specific fields on reports — they do not appear to assert the error response shape, so this shape change should not break existing tests. Verify before implementing.

### Pattern 3: Environment Validation (startup, before server.listen)

```javascript
// src/config/env.js
import dotenv from 'dotenv';
dotenv.config();

export function validateEnv() {
  const PORT = parseInt(process.env.PORT ?? '5000', 10);
  if (isNaN(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error(`Invalid PORT: "${process.env.PORT}" — must be a number between 1 and 65535`);
  }

  const NODE_ENV = process.env.NODE_ENV ?? 'development';
  const LOG_LEVEL = process.env.LOG_LEVEL ?? 'info';
  const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS ?? `http://localhost:${PORT}`;

  // Apply validated defaults back to process.env for downstream consumers
  process.env.PORT = String(PORT);
  process.env.NODE_ENV = NODE_ENV;
  process.env.LOG_LEVEL = LOG_LEVEL;
  process.env.ALLOWED_ORIGINS = ALLOWED_ORIGINS;

  return { PORT, NODE_ENV, LOG_LEVEL, ALLOWED_ORIGINS };
}
```

**Called in server.js before app setup:**
```javascript
// server.js — first lines
import { validateEnv } from './src/config/env.js';
const config = validateEnv(); // throws + exits if invalid
```

### Pattern 4: CORS Origin Allowlist

Decision D-13 requires allowing null origin for same-origin SPA requests.

```javascript
// src/config/cors.js
export function buildCorsOptions() {
  const originsStr = process.env.ALLOWED_ORIGINS ?? 'http://localhost:5000';
  const allowedOrigins = originsStr.split(',').map(o => o.trim()).filter(Boolean);

  return {
    origin: (origin, callback) => {
      // Allow same-origin requests (no origin header) — D-13
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin ${origin} not allowed`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type'],
  };
}
```

### Pattern 5: Rate Limiters

Decision D-08 (global 500/15min), D-09 (quotes 30/60s), D-10 (MemoryStore), D-11 (trust proxy 1).

```javascript
// src/middleware/rateLimiter.js
import { rateLimit } from 'express-rate-limit';

// Global limiter for /api — D-08
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-8',  // RateLimit-* headers (v8 syntax)
  legacyHeaders: false,
  message: { status: 429, message: 'Too many requests, please slow down.', code: 'RATE_LIMITED' },
});

// Quotes-specific limiter — D-09
export const quotesLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Quote requests throttled — try again shortly.', code: 'RATE_LIMITED' },
});
```

**Note on express-rate-limit v8 API change:** Version 8.x uses `limit` (not `max`) and `standardHeaders: 'draft-8'` (not `true`) for RFC-compliant headers. Using `max` or `standardHeaders: true` still works but is deprecated. Use v8 syntax.

### Pattern 6: String-Match Migration in api.js

Six locations in `src/routes/api.js` use `err.message.includes('not found')`:
- Line 118-119: `PUT /portfolios/:id`
- Line 128-129: `DELETE /portfolios/:id`
- Line 139-140: `GET /portfolios/:id/stress-test`
- Line 159-160: `GET /watchlists/:id`
- Line 191-192: `PUT /watchlists/:id`
- Line 201-202: `DELETE /watchlists/:id`

**Migration pattern:** Services (`portfolioStore.js`) already throw `Error('Portfolio not found')` and `Error('Watchlist not found')`. These need to become `throw new NotFoundError('Portfolio not found')` in the service. The route catch blocks then drop the string-match entirely:

```javascript
// BEFORE (brittle)
const status = err.message.includes('not found') ? 404 : 400;
res.status(status).json({ error: err.message });

// AFTER — error handler catches, no route-level detection needed
// just: throw new NotFoundError(msg) in the service
// and in route: next(err) or just throw (Express 4 needs next(err))
```

**IMPORTANT:** In Express 4, async route errors do NOT auto-propagate to the error handler. Routes must explicitly call `next(err)`. The current pattern uses try-catch and `res.status(...).json(...)` directly — after migration, errors from async routes need `next(err)` or a wrapper. Use the try-catch-next pattern:

```javascript
router.put('/portfolios/:id', async (req, res, next) => {
  try {
    // ...
    const updated = await updatePortfolio(req.params.id, { name, holdings });
    res.json(updated);
  } catch (err) {
    next(err); // passes to errorHandler
  }
});
```

### Anti-Patterns to Avoid

- **String-match status detection:** `err.message.includes('not found')` — replace with `err.statusCode`
- **Error handler before routes:** Express ignores 4-arg handlers that are not last — will silently fail
- **`trust proxy: true` (boolean):** Allows IP spoofing via X-Forwarded-For injection — use `1` (hop count)
- **CSP defaults with this SPA:** Inline script in index.html will be blocked by default CSP
- **`max` in rate limiter config:** Deprecated in v8; use `limit` instead
- **Leaking stack traces in production:** Conditional on `process.env.NODE_ENV !== 'production'`
- **Mounting rate limiter globally instead of on /api:** Applies limit to static asset requests unnecessarily

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Security headers | Custom header-setting middleware | `helmet@8.1.0` | Helmet handles 13 headers including HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy — manual implementation misses edge cases |
| IP-based rate limiting | Custom request counter | `express-rate-limit@8.3.2` | Window rotation, standard RateLimit headers, memory management, and trust-proxy integration already solved |
| .env file loading | `fs.readFileSync('.env')` parser | `dotenv@17.4.2` | Quote handling, multiline values, comment parsing edge cases are all handled |
| Error class hierarchy | Inline `statusCode` properties | `src/errors/AppError.js` native class | Library dependency not warranted for 20-line solution; native JS class hierarchy is idiomatic |

**Key insight:** The security headers domain is especially risky to hand-roll — HTTP security headers have numerous browser-specific quirks, header syntax requirements, and configuration interactions that Helmet has been battle-tested against over years.

---

## Common Pitfalls

### Pitfall 1: Helmet CSP Silently Breaks the SPA
**What goes wrong:** `app.use(helmet())` with defaults activates CSP that blocks the Perplexity inline script in `index.html`. Dashboard goes blank with no server-side error — only visible in browser console.
**Why it happens:** Helm 4+ enables CSP by default. The `<script data-pplx-inline-edit>` block is an inline script that requires `'unsafe-inline'`.
**How to avoid:** Use `helmet({ contentSecurityPolicy: false })` — confirmed decision D-05.
**Warning signs:** Server starts fine, browser loads blank dashboard, browser console shows CSP violations.

### Pitfall 2: Error Handler Placed Before Routes
**What goes wrong:** 4-arg error middleware registered before routes is never invoked. Express default handler runs instead — returns HTML with stack traces.
**Why it happens:** `app.use(errorHandler)` added near top of server.js alongside other middleware.
**How to avoid:** Error handler is the absolute last `app.use()` call in server.js, after all routes and the SPA fallback.
**Warning signs:** `throw new AppError(...)` in routes returns HTML response with status 500 instead of JSON.

### Pitfall 3: Async Route Errors Don't Reach Error Handler (Express 4)
**What goes wrong:** `throw new NotFoundError()` inside an `async` route handler is not caught by the error handler — Express 4 does not auto-propagate async errors.
**Why it happens:** Express 4 requires explicit `next(err)` for async error propagation. Express 5 handles this automatically, but this project stays on 4.x.
**How to avoid:** Every async route handler must have `catch (err) { next(err); }` — not `res.status(...).json(...)`.
**Warning signs:** Throwing inside async routes causes unhandled promise rejections in Node.js, server may crash or silently return nothing.

### Pitfall 4: trust proxy: true Enables IP Spoofing
**What goes wrong:** `app.set('trust proxy', true)` makes Express trust the leftmost `X-Forwarded-For` value, which clients can inject arbitrarily. Rate limiting is bypassed by setting `X-Forwarded-For: 1.2.3.4`.
**Why it happens:** Tutorials show `trust proxy: true` without the security caveat.
**How to avoid:** Use `app.set('trust proxy', 1)` — exactly one hop. Confirmed in D-11.
**Warning signs:** express-rate-limit logs a warning about trust proxy misconfiguration at startup.

### Pitfall 5: Rate Limit Window Too Small for Dashboard Polling
**What goes wrong:** A 15-minute window of 100 requests sounds generous but a single dashboard with 5 endpoints polling every 60s uses ~300 req/hour. A 15-min window needs at least 75 requests before adding any interactive use.
**Why it happens:** Rate limits are sized for "abuse prevention" without accounting for legitimate use patterns.
**How to avoid:** Decision D-08 sets 500/15min for global limit — correct sizing. Do not tighten without recalculating polling budget.
**Warning signs:** Dashboard returns 429 errors during normal polling; `isLiveData()` starts returning false.

### Pitfall 6: dotenv.config() Called After process.env is Read
**What goes wrong:** If `constants.js` reads `process.env.PORT` at import time before `dotenv.config()` is called, the .env file values are not loaded — the default of 5000 is always used even with a .env file.
**Why it happens:** ESM module evaluation order — `import { PORT } from './src/config/constants.js'` runs before any statement in server.js.
**How to avoid:** Call `dotenv.config()` inside `validateEnv()` which is imported and called in env.js before constants.js is imported. Or ensure env.js is the first import in server.js. Since constants.js currently evaluates PORT at import time, env.js must run first.
**Warning signs:** .env file changes have no effect; PORT always uses default.

---

## Code Examples

### Verified Pattern: errorHandler.js

```javascript
// src/middleware/errorHandler.js
// Source: Express.js official error handling guide
// https://expressjs.com/en/guide/error-handling.html
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  const isOperational = err.isOperational ?? false;

  const message = isOperational ? err.message : 'Internal server error';
  const code = isOperational ? (err.code ?? 'INTERNAL_ERROR') : 'INTERNAL_ERROR';

  const body = { status: statusCode, message, code };

  if (process.env.NODE_ENV !== 'production') {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
```

### Verified Pattern: notFoundHandler.js

```javascript
// src/middleware/notFoundHandler.js
export function notFoundHandler(req, res) {
  res.status(404).json({
    status: 404,
    message: `Route ${req.method} ${req.path} not found`,
    code: 'NOT_FOUND',
  });
}
```

### Verified Pattern: server.js Restructured

```javascript
// server.js (restructured)
import dotenv from 'dotenv';
dotenv.config();  // MUST be first — before any process.env reads

import { validateEnv } from './src/config/env.js';
const config = validateEnv();  // throws if invalid — server exits

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildCorsOptions } from './src/config/cors.js';
import { apiLimiter } from './src/middleware/rateLimiter.js';
import { errorHandler } from './src/middleware/errorHandler.js';
import { notFoundHandler } from './src/middleware/notFoundHandler.js';
import apiRouter from './src/routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set('trust proxy', 1);                              // D-11: hop count, not boolean

app.use(helmet({ contentSecurityPolicy: false }));       // D-05, D-06: CSP off, others on
app.use(cors(buildCorsOptions()));                       // D-12, D-13: origin allowlist
app.use('/api', apiLimiter);                            // D-08: global rate limit
app.use(express.json({ limit: '10kb' }));               // SEC-04: body size limit
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', apiRouter);

app.get('*', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

app.use(notFoundHandler);                               // 404 for unmatched routes
app.use(errorHandler);                                  // ERR-02: LAST middleware

app.listen(config.PORT, () =>
  console.log(`APDS running on http://localhost:${config.PORT}`)
);
```

### Verified Pattern: express-rate-limit v8 Config

```javascript
// Source: https://express-rate-limit.mintlify.app/reference/configuration
import { rateLimit } from 'express-rate-limit';

export const quotesLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,              // v8: use 'limit' not 'max'
  standardHeaders: 'draft-8',  // v8: RFC-compliant RateLimit-* headers
  legacyHeaders: false,   // disable X-RateLimit-* legacy headers
  message: { status: 429, message: 'Quote requests throttled.', code: 'RATE_LIMITED' },
});
```

---

## State of the Art

| Old Approach | Current Approach | Impact for Phase 1 |
|--------------|------------------|-------------------|
| `err.message.includes('not found')` for status detection | Custom error class with `statusCode` property | Replace 6 string-match sites in api.js |
| `app.use(cors())` open to all origins | `cors({ origin: allowlist })` with env config | Replace in server.js |
| No security headers | `helmet()` with CSP disabled for SPA compat | Add in server.js |
| `standardHeaders: true` (rate limiter) | `standardHeaders: 'draft-8'` (v8 syntax) | Use v8 API throughout |
| `max: N` in rate limiter | `limit: N` (v8 deprecation) | Use `limit` not `max` |
| `express.json()` (no size limit) | `express.json({ limit: '10kb' })` | Prevents payload bombing |

---

## Open Questions

1. **Does portfolioStore.js throw typed errors or plain Error instances?**
   - What we know: It throws `new Error('Portfolio not found')` and `new Error('Watchlist not found with id X')`
   - What's unclear: Whether the string "not found" (lowercase) is consistent in all throws
   - Recommendation: Inspect portfolioStore.js during implementation; replace plain Error throws with `NotFoundError` and `ValidationError` at the same time as route migration. The service is the right location to throw typed errors.

2. **Does the Playwright test suite assert the current `{ error: "message" }` error response shape?**
   - What we know: Phase 1 changes the shape to `{ status, message, code }` — existing `{ error: ... }` field is renamed to `message`
   - What's unclear: Whether any existing e2e tests assert `body.error` on error responses
   - Recommendation: Grep tests/e2e.spec.mjs for `body.error` before implementing; if found, update test assertions as part of the same task. The existing health/report tests do not assert error fields.

3. **Mounting quotesLimiter: on the router or in server.js?**
   - What we know: The global apiLimiter mounts in server.js on `/api`; the quotes-specific limit applies only to `GET /api/quotes`
   - What's unclear: Whether to mount quotesLimiter in server.js with a path pattern or inside api.js on the route
   - Recommendation: Mount `quotesLimiter` inside `api.js` directly on the quotes route handler — this keeps route-specific middleware co-located with the route and avoids path-string coupling in server.js

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Server runtime | Available | v22.22.2 | — |
| npm | Package installation | Available (via Node) | — | — |
| express | HTTP server | Available (installed) | 4.22.1 | — |
| cors | CORS middleware | Available (installed) | 2.8.6 | — |
| helmet | Security headers | NOT installed | — | Install via npm |
| express-rate-limit | Rate limiting | NOT installed | — | Install via npm |
| dotenv | .env loading | NOT installed | — | Install via npm |
| @playwright/test | E2E tests | Available (installed) | 1.59.1 | — |

**Missing dependencies with no fallback:**
- None — all missing packages are installable via npm with no blockers

**Missing dependencies requiring installation:**
- `helmet@^8.1.0`, `express-rate-limit@^8.3.2`, `dotenv@^17.0.0` — Wave 0 task

---

## Project Constraints (from CLAUDE.md)

Extracted from `./CLAUDE.md` — planner must verify compliance:

| Constraint | Directive | Phase 1 Impact |
|------------|-----------|----------------|
| Tech stack | Node.js/Express with ES modules — no migration | All new files use `import`/`export` ESM syntax |
| Frontend | Pre-built SPA — backend changes only, no frontend modifications | Helmet CSP must not break public/; confirmed disabled |
| Persistence | JSON file storage — no database | No database dependency added |
| Module system | `"type": "module"` in package.json | All new files: `.js` extension, ESM imports |
| Naming | camelCase functions, UPPER_SNAKE_CASE constants, lowercase camelCase files | Error codes: NOT_FOUND, VALIDATION_ERROR; files: errorHandler.js, rateLimiter.js |
| Immutability | All updates return new objects, never mutate | Error classes use `Error.captureStackTrace`, no mutation |
| Functions | <50 lines per function | All error handler, validator, CORS builder functions are well under limit |
| Files | <800 lines per file | All new files are small (20-80 lines each) |
| Error handling | Explicit at every level, no silent swallowing | 4-arg error handler + next(err) pattern in all routes |
| GSD workflow | Do not make direct edits outside GSD workflow | This research feeds /gsd:plan-phase |

---

## Sources

### Primary (HIGH confidence)
- npm registry (`npm view helmet version`, `npm view express-rate-limit version`, `npm view dotenv version`) — verified current versions 8.1.0, 8.3.2, 17.4.2
- Express.js official error handling guide (https://expressjs.com/en/guide/error-handling.html) — 4-arg signature, middleware ordering
- Express.js security best practices (https://expressjs.com/en/advanced/best-practice-security.html) — helmet, cors, rate limiting recommendations
- `.planning/research/STACK.md` — library selection rationale (already verified against npm)
- `.planning/research/ARCHITECTURE.md` — middleware ordering, component boundaries
- `.planning/research/PITFALLS.md` — 14 identified pitfalls for this domain
- Direct code inspection: `server.js`, `src/routes/api.js`, `src/config/constants.js`, `public/index.html`

### Secondary (MEDIUM confidence)
- express-rate-limit documentation (https://express-rate-limit.mintlify.app/reference/configuration) — v8 API: `limit` vs `max`, `standardHeaders: 'draft-8'`
- helmetjs.github.io — CSP defaults, configuration options

### Tertiary (LOW confidence)
- None — all critical claims verified against primary sources

---

## Metadata

**Confidence breakdown:**
- Standard stack (helmet, express-rate-limit, dotenv): HIGH — npm registry confirmed
- Middleware ordering: HIGH — Express.js official docs
- AppError class pattern: HIGH — established Express pattern from official error handling guide
- SPA CSP impact: HIGH — direct code inspection of public/index.html confirmed inline script
- Rate limit sizing: HIGH — math verifiable from polling frequency (5 endpoints × 60s polling × 15min window = 75 min requests; 500 limit has ample headroom)
- String-match migration sites: HIGH — direct code inspection of api.js, 6 sites confirmed

**Research date:** 2026-04-14
**Valid until:** 2026-05-14 (stable libraries; CSP findings based on static SPA code that won't change)
