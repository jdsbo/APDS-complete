# Feature Landscape

**Domain:** Financial portfolio stress monitoring API (production hardening)
**Project:** APDS — Portfolio Defense System
**Researched:** 2026-04-14
**Confidence:** HIGH (verified against official docs and multiple sources)

---

## Context: What We're Hardening

This is a brownfield improvement milestone, not a greenfield build. The core product
(market data fetching, stress scoring, defense reports, portfolio CRUD, SPA frontend)
already exists. The goal is production readiness: security, reliability, error
handling, observability, and test coverage.

The project is a single-user local dashboard. Authentication and multi-tenancy are
explicitly out of scope. That constraint changes which features are table stakes vs
anti-features.

---

## Table Stakes

Features that users (and operators) expect from any production API. Missing these
makes the API feel unfinished or dangerous to run.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Security headers (helmet) | Any production web server should send X-Frame-Options, X-Content-Type-Options, Content-Security-Policy, HSTS | Low | One middleware call covers 15 headers. CSP needs tuning for the pre-built SPA |
| CORS restrictions | Open CORS is a security hole; browsers enforce it | Low | Replace `cors()` with explicit origin list from env var. Single origin for local dashboard |
| Rate limiting (express-rate-limit) | Prevents API abuse, Yahoo Finance hammering, and DoS; 429 with Retry-After is the universal standard | Low | Global limit + stricter limit on quote-fetch endpoint which fans out to Yahoo Finance |
| Input validation via schema | Manual validation is error-prone; schema validation (Zod) is standard for production Express APIs | Medium | Validate all query params and request bodies. Zod integrates cleanly with ES modules and has zero dependencies |
| Symbol count limit on quotes endpoint | Without a cap, one request can fan out to 10,000+ Yahoo Finance calls; breaks the upstream service | Low | Enforce max 50 symbols per request; return 400 with clear message if exceeded |
| Structured logging (pino) | console.log is not parseable in production; structured JSON logs are required for any real debugging or alerting | Medium | Pino is 5-10x faster than Winston and outputs JSON natively. Add correlation/request IDs per request |
| Request correlation IDs | Without a trace ID on each request, multi-step failures are impossible to debug in logs | Low | Generate UUID per request, attach to logger context, return in response headers |
| Custom error classes | String-matching error messages to set HTTP status codes is brittle and untestable; typed errors fix this | Low | NotFoundError (404), ValidationError (400), UpstreamError (502). Routes read err.statusCode |
| Single global error handler middleware | Scattered try/catch with repeated patterns; one Express error middleware is the production standard | Low | Handles logging, status code resolution, safe response shape across all routes |
| Graceful shutdown | In-flight requests should complete when SIGTERM arrives; abrupt shutdown loses responses | Medium | Listen for SIGTERM/SIGINT, stop accepting new connections, drain in-flight requests, then exit |
| Environment config validation at startup | If PORT is non-numeric or ALLOWED_ORIGINS is missing, fail immediately with a clear message rather than silently misbehaving | Low | Parse and validate all env vars at server start before binding |
| Detailed health check endpoint | Current `/api/health` only returns `{ok: true}`. Load balancers and operators need component-level status | Medium | Add checks for: market data freshness, file storage access, Yahoo Finance reachability. Return 503 if any check is `error` |
| Data freshness indicators in API responses | Financial data staleness causes real harm; users making portfolio decisions need to know if prices are stale or fallback | Medium | Add `isLive: boolean`, `cacheAge: number` (ms), `dataSource: 'live'|'cache'|'fallback'` to quote and report responses |
| Fallback data warning | When Yahoo Finance fails and fallback prices are returned, callers must know | Low | Return `warnings: ['Using fallback prices — live market data unavailable']` alongside fallback quotes. Never silently return fake data as live |
| Unit tests for stress calculation core | computeStressScore, computeRegime, buildSignals are 0-test business logic; a formula regression could silently produce wrong risk scores | Medium | Node:test or Vitest. Cover boundary inputs: VIX=12 (calm), VIX=40 (crisis), SPY=-10%, all-fallback scenario |
| Integration tests for portfolio file persistence | CRUD against actual temp-directory JSON files; tests that mock the file layer miss real encoding and parse bugs | Medium | Create temp dir in beforeEach, run real portfolioStore functions, assert file contents |
| E2E test improvements for data accuracy | Existing Playwright tests check element presence, not correctness. Price range validation and freshness checks are missing | Medium | Add assertions: price within realistic range, `isLive` flag present, stress score within 0-100 |

---

## Differentiators

Features that go beyond what users assume. These make the API noticeably better but
are not blocking for production deployment.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Stress score confidence/degradation flag | When 1 of 4 market indicators (VIX, SPY, HYG, GLD) is missing or fallback, report a confidence level (`scoreConfidence: 0.75`) and list missing inputs | Medium | Prevents users from acting on misleading stress scores during partial data outages |
| Manual cache refresh endpoint | Allow a client to force a fresh quote fetch without waiting for 60s TTL | Low | `GET /api/quotes?forceRefresh=true`. Only allowed if last refresh was >15s ago to prevent abuse |
| Per-route rate limit differentiation | Quote endpoint fans to external API; should be more restricted than portfolio CRUD | Low | Quote endpoint: 10 req/min. Portfolio CRUD: 100 req/min. Global: 200 req/15min |
| Structured formula comments in stressEngine | Document why VIX is normalized to (vix-12)/28 and SPY multiplied by -5. Maintainers cannot tune or debug uncommented math | Low | Comments only, no code change. High value for zero complexity |
| Request/response logging middleware | Log method, path, status, duration, correlation ID for every request — enables performance profiling and anomaly detection | Low | morgan-equivalent implemented over pino, structured JSON output |
| Health check cache age exposure | Include quote cache age in health check so operators can diagnose staleness without querying the quotes endpoint | Low | Add `cacheAge: ms` to the `marketData` component in the health response |

---

## Anti-Features

Features to explicitly NOT build in this milestone. Each risks scope creep, complexity
disproportionate to value, or conflict with stated constraints.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Authentication / JWT / OAuth | Project is single-user local dashboard. Auth adds complexity with zero user-facing benefit. Explicitly out of scope in PROJECT.md | CORS restrictions + security headers provide sufficient surface area protection |
| Database migration (SQLite/PostgreSQL) | JSON file persistence is adequate for single-user scale (<1,000 records). Migration is a future milestone, not this one | File locking (proper-lockfile) if concurrent write races become real; otherwise leave JSON storage |
| Redis for shared quote cache | Only relevant with clustering or multiple server instances. Single Node.js process does not need shared cache | In-memory cache with proper TTL and freshness indicators is sufficient |
| WebSocket / real-time streaming | 60-second polling is explicitly sufficient per PROJECT.md. WebSocket adds handshake, reconnect, and backpressure complexity | Expose cache age in responses so the frontend knows how stale quotes are |
| Custom persona CRUD | Personas are hardcoded config. Adding CRUD adds persistence, validation, and UI surface for a feature not in the active requirements | Treat as a future enhancement; document in constants.js that personas are config, not data |
| Frontend modifications | Frontend is a pre-built SPA. Changes to JS output require a build pipeline that doesn't exist in this project | Backend response shape changes must remain backward compatible with the existing SPA |
| OpenAPI / Swagger spec generation | Useful for public-facing APIs. Overhead for a private single-user dashboard with a fixed frontend | Inline JSDoc comments on routes are sufficient documentation |
| Request replay / audit log | Financial audit logging is needed for multi-user regulated products. This is not a regulated product and has no compliance requirement | Structured logs provide sufficient trail |
| Circuit breaker for Yahoo Finance | Full circuit breaker (half-open, trip threshold, backoff) is over-engineered for this use case | Fallback prices + isLive flag + cache TTL handles Yahoo Finance failures adequately. The CONCERNS.md stale-data bug is the actual problem |

---

## Feature Dependencies

Dependencies are directional: the feature on the left must exist before the feature
on the right can be implemented correctly.

```
Environment config validation
    → All other features (governs ALLOWED_ORIGINS, PORT, log level)

Custom error classes (NotFoundError, ValidationError, UpstreamError)
    → Single global error handler middleware
    → Structured logging (errors carry statusCode and context)
    → Unit tests for routes (can assert on error type, not message string)

Input validation via Zod schemas
    → Symbol count limit on quotes endpoint (validation is the enforcement mechanism)
    → Integration tests for portfolio CRUD (schemas define contract to test against)

Structured logging (pino) + Request correlation IDs
    → Request/response logging middleware (middleware uses the logger)
    → Health check (health check logs use the logger)
    → Graceful shutdown (shutdown logs use the logger)

Data freshness indicators in API responses
    → Fallback data warning (freshness indicator IS the warning mechanism)
    → Stress score confidence flag (confidence depends on knowing which quotes are live)
    → E2E test improvements (tests can now assert on isLive flag)

Detailed health check endpoint
    → Manual cache refresh endpoint (health check exposes cache age; refresh updates it)

Unit tests for stress calculation core
    → Integration tests for portfolio file persistence (unit tests must pass first — same test runner setup)
    → E2E test improvements (unit + integration coverage catches bugs before E2E layer)
```

---

## MVP Recommendation for This Milestone

The milestone goal is production readiness. Prioritize in this order:

**Must-have (blocking production deploy):**
1. Security headers (helmet) — one line, covers 15 vulnerabilities
2. CORS restrictions — replace open `cors()` with env-configured origin list
3. Rate limiting (express-rate-limit) — prevent Yahoo Finance API abuse and DoS
4. Fallback data warning — fix the documented known bug: stale data displayed as live
5. Custom error classes + single global error handler — eliminates brittle string matching
6. Environment config validation at startup — fail fast before binding
7. Input validation with Zod — symbol count cap is the highest-urgency item here

**High value, same milestone:**
8. Structured logging (pino) + correlation IDs — required for any production debugging
9. Unit tests for stress calculation core — highest risk untested code in the project
10. Integration tests for portfolio file persistence — file I/O bugs only surface in production otherwise
11. Detailed health check endpoint — operators need component-level diagnostics
12. Data freshness indicators in responses — `isLive`, `cacheAge`, `dataSource` fields
13. Graceful shutdown — prevents dropped requests on deploys

**Defer (next milestone or future):**
- E2E test improvements (existing tests run; improvements are incremental quality)
- Structured formula comments in stressEngine (low risk, low urgency)
- Manual cache refresh endpoint (nice-to-have, not required for correctness)
- Stress score confidence/degradation flag (good UX, but fallback warning covers the acute risk)

---

## Sources

- [Helmet.js official documentation](https://helmetjs.github.io/) — HIGH confidence
- [Express.js Security Best Practices (official)](https://expressjs.com/en/advanced/best-practice-security.html) — HIGH confidence
- [10 Best Practices for API Rate Limiting in 2025 — Zuplo](https://zuplo.com/learning-center/10-best-practices-for-api-rate-limiting-in-2025) — MEDIUM confidence
- [Node.js Production Readiness Checklist — DEV Community](https://dev.to/axiom_agent_1dc642fa83651/the-nodejs-production-readiness-checklist-47-things-engineers-miss-before-shipping-5im) — MEDIUM confidence
- [Node.js Structured Logging with Pino, Correlation IDs — DEV Community](https://dev.to/axiom_agent/nodejs-structured-logging-in-production-pino-correlation-ids-and-log-aggregation-262m) — MEDIUM confidence
- [Pino Logger Complete Guide — SigNoz](https://signoz.io/guides/pino-logger/) — MEDIUM confidence
- [Validation in Node.js: Joi vs Zod vs Express-Validator — Lead With Skills](https://www.leadwithskills.com/blogs/validation-nodejs-joi-zod-express-validator) — MEDIUM confidence
- [How to Maintain Quality in Financial API Data — Intrinio](https://intrinio.com/blog/how-to-ensure-data-quality-when-using-financial-apis) — MEDIUM confidence
- [Graceful Shutdown in Express — Code Concisely](https://www.codeconcisely.com/posts/graceful-shutdown-in-express/) — MEDIUM confidence
- [Express Error Handling Patterns — Better Stack](https://betterstack.com/community/guides/scaling-nodejs/error-handling-express/) — MEDIUM confidence
- [Building Production-Ready Node.js Express API — OneUptime](https://oneuptime.com/blog/post/2026-02-20-nodejs-express-production/view) — MEDIUM confidence
- [API testing — Playwright official docs](https://playwright.dev/docs/api-testing) — HIGH confidence
- [How to implement a health check in Node.js — LogRocket](https://blog.logrocket.com/how-to-implement-a-health-check-in-node-js/) — MEDIUM confidence
- [Common API mistakes — LogRocket](https://blog.logrocket.com/common-api-mistakes-and-how-to-avoid-them-804fbcb9cc4b/) — MEDIUM confidence
- .planning/codebase/CONCERNS.md — PRIMARY SOURCE (pre-existing gap analysis for this project)
- .planning/PROJECT.md — PRIMARY SOURCE (constraints and active requirements)
