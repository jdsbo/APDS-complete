# Technology Stack: Hardening & Production Readiness

**Project:** APDS — Portfolio Defense System
**Milestone:** Security hardening, production readiness, test coverage
**Researched:** 2026-04-14
**Overall confidence:** HIGH (all core libraries verified against official sources and npm registry)

---

## Existing Stack (Do Not Change)

| Technology | Version | Status |
|------------|---------|--------|
| Node.js | v18+ | Keep — matches ES module requirements |
| Express.js | 4.18.2 | Keep — no upgrade needed for this milestone |
| yahoo-finance2 | 3.14.0 | Keep — update to `^3.14.0` for patch flexibility |
| cors | 2.8.5 | Replace with configured version (see below) |
| node-fetch | 3.3.2 | Keep — not in scope |
| Playwright | 1.59.1 | Keep — E2E test runner already present |

---

## Additions: Security Hardening Layer

### 1. helmet — Security Headers

| Attribute | Value |
|-----------|-------|
| Package | `helmet` |
| Version | `^8.1.0` |
| Confidence | HIGH — verified on helmetjs.github.io |

**Why:** Single middleware call sets 13 HTTP response headers covering Content-Security-Policy, X-Frame-Options, Strict-Transport-Security, X-Content-Type-Options, and more. Zero dependencies. Fully ESM-compatible (`import helmet from 'helmet'`). The default configuration is appropriate for a financial dashboard served locally — no CSP customization needed for this project since the frontend is pre-built static assets.

**Why not alternatives:** No credible alternatives exist in this space. Helmet is the canonical solution endorsed by Express.js's own production security guide.

**Critical note for this project:** The default CSP may block inline scripts in the pre-built SPA. If the frontend breaks after adding helmet, configure: `helmet({ contentSecurityPolicy: false })` until the frontend is audited. Start with defaults and test.

```bash
npm install helmet@^8.1.0
```

---

### 2. express-rate-limit — Rate Limiting

| Attribute | Value |
|-----------|-------|
| Package | `express-rate-limit` |
| Version | `^8.3.2` |
| Confidence | HIGH — verified via npm registry search, socket.dev |

**Why:** Standard library for IP-based rate limiting in Express. No external dependencies for the default MemoryStore (appropriate for single-process deployment). Version 8 uses `standardHeaders: 'draft-8'` for RFC-compliant RateLimit headers and drops the legacy `X-RateLimit-*` headers.

**Why not alternatives:** `rate-limiter-flexible` is more powerful but also more complex — overkill for a single-user local dashboard. `express-slow-down` is complementary but not a replacement.

**Configuration strategy for this project:**
- Global limiter: 200 requests / 15 minutes (generous for single-user dashboard)
- Quote endpoint limiter: 60 requests / 60 seconds (matches external API's natural cadence)
- Portfolio/watchlist CRUD: 100 requests / 15 minutes

```bash
npm install express-rate-limit@^8.3.2
```

---

## Additions: Structured Logging Layer

### 3. pino — High-Performance JSON Logger

| Attribute | Value |
|-----------|-------|
| Package | `pino` |
| Version | `^10.3.1` |
| Confidence | HIGH — verified via npm, SigNoz 2026 guide |

**Why:** pino produces structured JSON logs, runs asynchronously via worker threads, and is 5x faster than winston. For a financial dashboard where log volume can spike during market events, pino's minimal overhead is critical. JSON output integrates directly with any log aggregation tool (Datadog, Logtail, CloudWatch).

**Why not winston:** winston is feature-rich but synchronous by default, adds ~3x overhead vs pino, and produces unstructured output unless explicitly configured. For greenfield logging in a performance-sensitive context, pino wins.

**Why not console.log:** console.log is synchronous, unstructured, has no log levels, provides no machine-parseable output, and cannot be redirected to log aggregation systems without hacks.

```bash
npm install pino@^10.3.1
```

### 4. pino-http — Express Request Logging Middleware

| Attribute | Value |
|-----------|-------|
| Package | `pino-http` |
| Version | `^10.x` (matches pino major) |
| Confidence | HIGH — official pinojs org package, GitHub verified |

**Why:** pino-http auto-logs every HTTP request/response with timing, status codes, and method — standard access log behavior — wired directly into pino's async transport. Replaces any morgan or manual logging in route handlers.

**Installation note:** pino-http version major must match pino major. Install together.

```bash
npm install pino-http@^10
```

### 5. pino-pretty — Development Log Formatter (DEV ONLY)

| Attribute | Value |
|-----------|-------|
| Package | `pino-pretty` |
| Version | `^13.x` |
| Confidence | MEDIUM — common companion package, not verified to exact version |

**Why:** pino's raw JSON output is unreadable in terminals. pino-pretty transforms it to colorized, human-readable output during development. Use only in dev — never in production (it kills pino's performance advantage).

**Usage pattern:**
```javascript
// server.js
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV === 'development'
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined,
});
```

```bash
npm install -D pino-pretty
```

---

## Additions: Input Validation Layer

### 6. zod — Schema Validation

| Attribute | Value |
|-----------|-------|
| Package | `zod` |
| Version | `^3.24.x` (v3 stable; v4 released but v3 still supported) |
| Confidence | HIGH — npm registry confirmed, zod.dev official docs |

**Why zod over alternatives:**
- **Over joi:** joi has zero TypeScript type inference; validation schema and type definition are separate. zod schemas double as TypeScript types. Even though this project is plain JavaScript, zod's zero-dependency footprint and superior tree-shaking make it preferable.
- **Over express-validator:** express-validator chains validators inline in route handlers — leads to scattered, hard-to-test validation logic. zod schemas are declared once, reusable, and testable in isolation.
- **Over manual validation (current state):** CONCERNS.md identifies string-matching error logic (`err.message.includes('not found')`) as brittle technical debt. zod eliminates this class of issue entirely with structured parse errors.

**Version note:** zod v4 is released (4.3.6 as of April 2026) but introduces some breaking changes from v3 and is not yet the ecosystem default. Use `^3.24.x` for stability. This project's plain-JS nature means the TypeScript inference benefit of v4 is minimal.

**What to validate with zod in this project:**
- `PUT /api/portfolios/:id` body — holdings array, weight sum
- `GET /api/quotes` symbols query parameter — array, max 50 elements, uppercase strings
- `POST /api/portfolios` body — name, holdings
- Portfolio stress test request body

```bash
npm install zod@^3.24.0
```

---

## Additions: Error Handling Pattern

### Custom Error Classes (No Library)

**Why no library:** npm packages like `http-custom-errors` add dependency weight for what is 20 lines of native JavaScript. The pattern is well-established, stable, and needs no dependency.

**Recommended pattern:**

```javascript
// src/errors/AppError.js
export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(message, 400);
  }
}
```

This replaces the brittle `err.message.includes('not found') ? 404 : 400` pattern across six route handlers in `src/routes/api.js`.

---

## Additions: Production Configuration Layer

### Environment Validation (dotenv + native validation)

| Attribute | Value |
|-----------|-------|
| Package | `dotenv` |
| Version | `^16.x` |
| Confidence | HIGH — de facto standard, extensively documented |

**Why:** The current codebase reads `process.env.PORT` directly with no validation. CONCERNS.md identifies this as a gap. dotenv loads `.env` files into `process.env`, enabling environment-specific configuration without code changes.

**Why not envalid or env-var:** These libraries add startup-time validation but are optional — the validation can be written with 10 lines of native JS for this project's simple requirements (PORT, ALLOWED_ORIGINS, LOG_LEVEL, NODE_ENV). Avoid a dependency when native code suffices.

```bash
npm install dotenv@^16.0.0
```

---

## Additions: Testing Layer

### Node's Built-in Test Runner (for unit tests)

| Attribute | Value |
|-----------|-------|
| Package | `node:test` (built-in, Node.js 18+) |
| Version | Built into Node.js 18+ |
| Confidence | HIGH — official Node.js docs |

**Why:** The project already has Node.js 18+ and Playwright for E2E tests. Unit tests for `stressEngine.js`, `reportBuilder.js`, and `insights.js` don't require a full framework. Node 18's built-in `node:test` runner handles assertions, async tests, and test isolation with zero dependencies.

**Why not Jest:** Jest requires Babel or transform configuration for ESM projects — the project uses `"type": "module"` in package.json. Jest + ESM has historically been painful to configure (transform flags, experimental VM modules). Adding a native-ESM-incompatible test framework is the wrong move.

**Why not Vitest:** Vitest is ESM-native and excellent but adds a dependency. For pure business-logic unit tests on a plain-JS project, the built-in runner is sufficient.

**Playwright stays for E2E:** Playwright 1.59.1 is already installed and the existing `tests/e2e.spec.mjs` runs against it. Keep it.

---

## What NOT to Use

| Library | Reason to Avoid |
|---------|----------------|
| **morgan** | HTTP logging — replaced by pino-http; mixing loggers creates noise |
| **winston** | Synchronous by default, heavier than pino; wrong choice for new greenfield logging |
| **express-validator** | Inline chaining model scatters validation; zod schemas are more testable |
| **joi** | Heavier than zod, no type inference, less modern API |
| **passport.js** | Auth is explicitly out of scope per PROJECT.md |
| **Redis** | Out of scope — cache shared across instances not needed for single-process |
| **proper-lockfile** | JSON file concurrent write locking — not needed for single-user dashboard under current load; note as future concern |
| **express 5.x** | The existing Express 4.18.2 should not be upgraded mid-milestone; Express 5 is stable but brings breaking changes unrelated to the hardening goals |
| **Jest** | ESM incompatibility — requires complex transform config for `"type": "module"` projects |

---

## Full Installation Command

```bash
npm install helmet@^8.1.0 express-rate-limit@^8.3.2 pino@^10.3.1 pino-http@^10 zod@^3.24.0 dotenv@^16.0.0
npm install -D pino-pretty
```

---

## Summary: Stack After This Milestone

| Layer | Library | Version | Purpose |
|-------|---------|---------|---------|
| Security headers | helmet | ^8.1.0 | Sets 13 HTTP security headers |
| Rate limiting | express-rate-limit | ^8.3.2 | IP-based request throttling |
| Structured logging | pino + pino-http | ^10.x | JSON logs with HTTP access logging |
| Dev log formatting | pino-pretty | ^13.x | Human-readable terminal output |
| Input validation | zod | ^3.24.0 | Schema-based request validation |
| Config loading | dotenv | ^16.x | Environment variable management |
| Error handling | Custom classes (native) | — | Typed errors with HTTP status codes |
| Unit testing | node:test (built-in) | Node 18+ | Business logic tests, no config overhead |
| E2E testing | Playwright | 1.59.1 (existing) | Critical user flow tests |

---

## Sources

- [Helmet.js official documentation](https://helmetjs.github.io/) — version 8.x, ESM support confirmed
- [express-rate-limit GitHub releases](https://github.com/express-rate-limit/express-rate-limit/releases) — version 8.3.2 confirmed
- [pino npm](https://www.npmjs.com/package/pino) — version 10.3.1, last published 2 months ago
- [pino-http GitHub](https://github.com/pinojs/pino-http) — official pinojs org package
- [zod release notes](https://zod.dev/v4) — v3 vs v4 versioning confirmed
- [Express.js Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html) — official Express production guide
- [Better Stack: Joi vs Zod 2025](https://betterstack.com/community/guides/scaling-nodejs/joi-vs-zod/) — validation library comparison
- [SigNoz: Pino Logger Guide 2026](https://signoz.io/guides/pino-logger/) — pino best practices
- [Express rate limit documentation](https://express-rate-limit.mintlify.app/overview) — configuration options
- [DEV Community: Production-Grade Express Security](https://dev.to/codanyks/secure-by-design-nodejs-api-security-patterns-for-2025-2a9k) — 2025 security patterns
