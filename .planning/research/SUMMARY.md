# Project Research Summary

**Project:** APDS — Portfolio Defense System
**Domain:** Financial portfolio stress monitoring API — production hardening (brownfield)
**Researched:** 2026-04-14
**Confidence:** HIGH

## Executive Summary

APDS is a working single-user financial dashboard that needs production hardening, not a greenfield build. The core product (market data fetching, stress scoring, defense reports, portfolio CRUD, and SPA frontend) already exists and functions. This milestone is entirely about security, reliability, observability, and test coverage — adding middleware and cross-cutting concerns without touching the route/service contract. The recommended approach treats this as a layered hardening operation: establish a typed error foundation first, wire security middleware on top, then add structured logging and input validation before addressing test coverage gaps.

The most important risk is that the existing codebase has a documented financial safety bug: fallback prices are silently displayed as live market data. A user can see `live: true` with VIX=20 (hardcoded fallback) when the actual VIX is 45, causing dangerously wrong risk assessments. Fixing this is not optional — it must be addressed in the same milestone as security hardening because the two share infrastructure (structured error types, data freshness fields in API responses). The second critical risk is Helmet's default Content-Security-Policy silently breaking the pre-built SPA with no server-side indication of failure.

The recommended stack additions are a tight set of proven libraries: helmet, express-rate-limit, pino + pino-http, zod, and dotenv — all verified against official sources and npm registry. The built-in `node:test` runner handles unit tests without the ESM-incompatibility issues Jest introduces. Playwright (already installed) handles E2E. No new runtime frameworks, no database migration, no authentication — those are explicitly out of scope and would be anti-features at this stage.

---

## Key Findings

### Recommended Stack

The existing stack (Node.js 18+, Express 4.18.2, yahoo-finance2, Playwright) is retained without upgrades. Six additions cover the hardening requirements with minimal footprint. The critical version constraint is pino-http major must match pino major — install them together. zod v3 (not v4) is recommended because v4 has breaking changes and is not yet the ecosystem default, and the project's plain-JS nature negates v4's primary benefit (TypeScript inference). Jest is explicitly rejected due to ESM incompatibility with the project's `"type": "module"` setup.

**Core additions:**
- `helmet@^8.1.0`: Security headers — one middleware call covers 13 HTTP security headers. CSP must be configured carefully to avoid breaking the pre-built SPA (see Pitfalls)
- `express-rate-limit@^8.3.2`: IP-based rate limiting — global limiter for all `/api` routes plus a tighter limiter specifically on the `/api/quotes` endpoint that fans out to Yahoo Finance
- `pino@^10.3.1` + `pino-http@^10`: Structured JSON logging — replaces all `console.log`/`console.error` calls; 5x faster than winston; async worker thread transport
- `pino-pretty` (devDependency): Human-readable terminal output in development only — must never ship to production
- `zod@^3.24.0`: Schema-based input validation — validates query params and request bodies; eliminates the brittle string-matching error logic in six route handlers
- `dotenv@^16.0.0`: Environment variable loading — enables environment-specific config without code changes
- Custom `AppError` class (native JS, no library): Typed operational errors with HTTP status codes — replaces `err.message.includes('not found')` pattern throughout `api.js`

**Full install command:**
```bash
npm install helmet@^8.1.0 express-rate-limit@^8.3.2 pino@^10.3.1 pino-http@^10 zod@^3.24.0 dotenv@^16.0.0
npm install -D pino-pretty
```

### Expected Features

This is a brownfield hardening milestone. Features are categorized by whether they are blocking for a production-ready state.

**Must have (blocking production deploy):**
- Security headers (helmet) — any production web server must set X-Frame-Options, CSP, HSTS, X-Content-Type-Options
- CORS restriction — replace open `cors()` with explicit origin list from `ALLOWED_ORIGINS` env var; allow null origin for same-origin requests
- Rate limiting — global limit (200 req/15 min) plus quotes-specific limit (30 req/min) to protect Yahoo Finance upstream
- Fallback data warning — fix the documented known bug where stale/fallback quotes display as live data
- Custom error classes + single global error handler — eliminates string-matched status codes across six route handlers
- Environment config validation at startup — fail fast before binding if config is invalid
- Input validation with zod — symbol count cap (max 50) is the highest-urgency item; also portfolio body validation

**High value, same milestone:**
- Structured logging (pino) + request correlation IDs — required for production debugging
- Unit tests for stress calculation core — `computeStressScore`, `computeRegime`, `buildSignals` have zero test coverage and produce risk scores users act on
- Integration tests for portfolio file persistence — file I/O bugs only surface in production otherwise
- Detailed health check endpoint — component-level status for `marketData`, file storage, Yahoo Finance reachability
- Data freshness indicators (`isLive`, `cacheAge`, `dataSource`) in API responses
- Graceful shutdown (SIGTERM/SIGINT drain) — prevents dropped requests on process restarts

**Defer to next milestone:**
- E2E test improvements (existing tests pass; improvements are incremental)
- Structured formula comments in `stressEngine.js` (low risk, low urgency)
- Manual cache refresh endpoint (`forceRefresh=true`) — nice-to-have
- Stress score confidence/degradation flag — fallback warning covers the acute risk
- Authentication, WebSocket, Redis, database migration, OpenAPI — explicitly anti-features for this milestone

### Architecture Approach

All hardening fits into `server.js` plus a small set of new focused modules. Routes and services are unchanged except adopting typed error classes. The middleware stack has a load-bearing order: pino-http first (captures everything including early rejections), helmet second, CORS third, rate limiting fourth, body parsing fifth, then routes, then 404 handler, then error handler last. The error handler's four-argument signature is its identification mechanism — position it after all routes or it is never invoked.

**Major components (new):**
1. `src/config/env.js` — startup env validation; imported before anything else in `server.js`
2. `src/errors/AppError.js` — typed operational error base class with `NotFoundError`, `ValidationError`, `UpstreamError` subclasses
3. `src/middleware/logger.js` — pino singleton instance + pino-http re-export; imported by services and routes
4. `src/config/cors.js` — CORS options built from `ALLOWED_ORIGINS` env var; allows null origin for same-origin calls
5. `src/middleware/rateLimiter.js` — `apiLimiter` (global) and `quotesLimiter` (tighter, for Yahoo Finance protection)
6. `src/middleware/errorHandler.js` — centralized 4-arg handler; reads `err.statusCode`; never leaks stack traces in production
7. `src/middleware/notFoundHandler.js` — 404 for unmatched `/api` routes

**Existing components (unchanged contract):**
- `src/routes/api.js` — changes only: throw `new AppError(...)` instead of string-detect status codes
- `src/services/*.js` — changes only: replace `console.*` with `logger.*` imports

### Critical Pitfalls

1. **Helmet CSP silently breaks the SPA** — Default Helmet CSP blocks inline scripts; the pre-built SPA may go blank with no server-side error. Inspect `public/` assets before adding Helmet; configure CSP directives explicitly; smoke-test the full browser UI immediately after adding Helmet.

2. **Rate limiter fires on legitimate dashboard polling** — A limit of 100 req/15 min is too low for a dashboard polling 5 endpoints every 60 seconds (300+ req/hour minimum). Size limits against realistic usage patterns. Global limit should be at least 500 req/15 min. Apply tighter limits only to `quotes` and `defense-report` endpoints that trigger Yahoo Finance calls.

3. **`trust proxy: true` enables IP spoofing bypass** — Setting this boolean allows clients to inject arbitrary `X-Forwarded-For` headers, bypassing per-IP rate limiting entirely. Use `app.set('trust proxy', 1)` (hop count) or `'loopback'` instead of `true`.

4. **Error handler position silently breaks all error handling** — The 4-arg error handler must be the very last `app.use()` call. If registered before routes, it never fires. Errors fall through to Express's default handler which exposes stack traces. Enforce strict load order and verify with integration tests.

5. **Fallback quotes displayed as live data** — `isLiveData()` returns `true` after first successful fetch, even if Yahoo Finance has been failing for 10 minutes. Fix: `isLiveData()` must check TTL freshness, not just cache existence. Propagate `isLive: boolean` flag through all quote-dependent responses.

---

## Implications for Roadmap

Feature dependencies from FEATURES.md define a clear build order. Environment config and typed errors are the foundation everything else depends on. Logging depends on env vars. CORS and rate limiting depend on env vars. The global error handler depends on typed errors. Data freshness indicators depend on having a clean error/response structure. Tests depend on all of the above being stable.

### Phase 1: Foundation — Typed Errors and Environment Config

**Rationale:** `AppError` and `env.js` have zero dependencies and everything else depends on them. Custom error classes must be established before any service layer or route changes — otherwise the string-matching status code pattern continues accumulating debt. This phase cannot be skipped or reordered.

**Delivers:** `src/errors/AppError.js` with `NotFoundError`, `ValidationError`, `UpstreamError`; `src/config/env.js` with startup validation and defaults.

**Addresses:** Eliminates string-matched status code pattern (Pitfall 5); fail-fast on bad config (table stake feature).

**Avoids:** Pitfall 5 (string-matched status codes break on message changes); Pitfall 4 (error handler ordering — can't test until errors propagate correctly).

### Phase 2: Security Middleware — Helmet, CORS, Rate Limiting

**Rationale:** Security hardening is the primary milestone goal. Must come after Phase 1 (env.js provides `ALLOWED_ORIGINS` and `PORT` for CORS config; AppError provides structured 429/403 error responses). Must come before logging (pino-http wraps the request pipeline, which includes rate limiting responses).

**Delivers:** Helmet with CSP configured for the SPA; CORS restricted to env-configured origins with null-origin passthrough; `apiLimiter` and `quotesLimiter` with correctly sized windows.

**Addresses:** Security headers (must-have), CORS restriction (must-have), rate limiting (must-have), JSON body size limit (`express.json({ limit: '10kb' })`).

**Avoids:** Pitfall 1 (Helmet CSP breaking SPA — inspect `public/` first, configure explicitly); Pitfall 2 (rate limiter firing on own dashboard polling — size windows correctly); Pitfall 3 (trust proxy IP spoofing — use hop count not boolean).

**Research flag:** Low — patterns are well-documented. Smoke-test the browser UI immediately after adding Helmet before proceeding.

### Phase 3: Structured Logging — Pino and Request Correlation

**Rationale:** Depends on env.js (`LOG_LEVEL`, `NODE_ENV` for pino-pretty gating). Must come before service cleanup (services need the logger singleton to import). Request correlation IDs flow through pino-http middleware, making Phase 3 a prerequisite for meaningful observability in subsequent phases.

**Delivers:** `src/middleware/logger.js` pino singleton; pino-http mounted first in middleware stack; `NODE_ENV`-gated pino-pretty; all `console.*` calls in services and routes replaced with `logger.*` imports; correlation ID on every request.

**Addresses:** Structured logging (high-value feature), request correlation IDs (table stake for production debugging).

**Avoids:** Pitfall 10 (pino-pretty in production — gate transport on `NODE_ENV`).

### Phase 4: Data Integrity — Fallback Warning and Freshness Indicators

**Rationale:** The fallback-as-live bug is a financial safety issue documented in CONCERNS.md. It cannot be deferred because users make risk decisions on the stress scores. Fix `isLiveData()` TTL bug, add `isLive` flag to the quote cache, propagate `isLive`, `cacheAge`, and `dataSource` to all quote-dependent API responses. Depends on structured logging (Phase 3) so fallback events are properly logged at `warn` level.

**Delivers:** Fixed `isLiveData()` function; `isLive`, `cacheAge`, `dataSource` fields on quote and stress report responses; `warnings: []` array on fallback responses.

**Addresses:** Fallback data warning (must-have), data freshness indicators (high-value), the documented known bug from CONCERNS.md.

**Avoids:** Pitfall 6 (fallback quotes displayed as live data); Pitfall 14 (`isLiveData()` always-true bug).

### Phase 5: Input Validation — Zod Schemas

**Rationale:** Depends on AppError (Phase 1) for `ValidationError` throws; depends on structured logging (Phase 3) to log validation failures properly. Input validation is the enforcement mechanism for symbol count cap and portfolio body constraints.

**Delivers:** Zod schemas for `GET /api/quotes` (symbol cap: max 50, pattern validation), `POST /api/portfolios`, `PUT /api/portfolios/:id`, `PUT /api/watchlists/:id`; centralized `errorHandler.js` wired into `server.js` as final middleware.

**Addresses:** Input validation (must-have), symbol count limit (must-have), watchlist PUT missing validation (Pitfall 13), global error handler mounting.

**Avoids:** Pitfall 8 (symbol injection via unbounded query parameter); Pitfall 12 (body bombing — add `limit: '10kb'` to `express.json()`); Pitfall 4 (error handler ordering — confirmed last in stack here).

### Phase 6: Observability — Enhanced Health Check and Graceful Shutdown

**Rationale:** Depends on Phase 4 (freshness indicators power the health check's market data component) and Phase 3 (shutdown logging uses pino). Health check and graceful shutdown are the last infrastructure pieces before test coverage work.

**Delivers:** Updated `GET /api/health` with component-level status (`marketData.fresh`, `fileStorage.accessible`, `upstreamApi.reachable`) and 503 on degradation; SIGTERM/SIGINT graceful drain with 10s force-exit timeout.

**Addresses:** Detailed health check endpoint (high-value), graceful shutdown (high-value).

### Phase 7: Test Coverage — Unit, Integration, and E2E

**Rationale:** Tests validate all prior phases. Unit tests must come before integration tests (shared test runner setup). E2E tests must mock Yahoo Finance to avoid CI flakiness — establish mocked routes before writing new assertions.

**Delivers:** Unit tests for `computeStressScore`, `computeRegime`, `buildSignals` using `node:test`; integration tests for portfolio and watchlist CRUD against real temp-directory JSON files; E2E improvements validating security headers, rate limit headers, `isLive` flag, and error response shape consistency.

**Addresses:** Unit tests for stress calculation core (high-value), integration tests for file persistence (high-value), E2E improvements (defer-tier but included as polish).

**Avoids:** Pitfall 9 (E2E tests depending on live Yahoo Finance — use `page.route()` mocking; tag live tests with CI skip).

**Research flag:** Low for unit and integration — `node:test` patterns are standard. Medium for E2E mocking strategy — verify `page.route()` works with the existing SPA's API call patterns before writing many tests.

### Phase Ordering Rationale

- **Errors before everything** — AppError is a pure dependency of error handler, validation throws, logging context, and route refactoring. Building it first has zero risk and unblocks all other phases.
- **Security before logging** — Security middleware (helmet, CORS, rate limiting) needs to be functional and testable as a unit before the logging layer wraps it. This also matches the middleware stack order in `server.js`.
- **Logging before data integrity** — Fallback events need structured warning logs to be meaningful. Fixing the fallback bug without proper logging produces invisible audit trails.
- **Validation after logging** — Zod validation errors should flow through the same structured logger as other errors. The global error handler mounting (Phase 5) finalizes the error pipeline.
- **Observability before tests** — Health check and shutdown are production infrastructure that tests should validate. Testing against a known-complete system is more meaningful than testing a partially-wired one.
- **Tests last** — Tests validate the hardened system as a whole. Running them throughout development is fine, but the final test pass is the milestone completion gate.

### Research Flags

Phases with standard patterns (skip `/gsd:research-phase`):
- **Phase 1 (Foundation):** Custom error class pattern is well-documented; 20 lines of native JS
- **Phase 2 (Security middleware):** All three libraries have official Express integration docs; patterns are verified
- **Phase 3 (Logging):** pino singleton pattern is canonical; official pino-http docs cover Express integration
- **Phase 5 (Validation):** zod v3 API is stable and extensively documented
- **Phase 6 (Observability):** Express official docs cover graceful shutdown; health check pattern is standard
- **Phase 7 (Tests):** `node:test` is built-in; Playwright mocking is well-documented

Phases that need careful manual verification before implementing:
- **Phase 2 — Helmet CSP:** Must inspect `public/` static assets to inventory what CSP directives the SPA actually needs before enabling Helmet. This is not a research gap but an implementation pre-step that cannot be skipped.
- **Phase 7 — E2E mocking:** Verify `page.route('**/api/quotes**')` intercept pattern works with how the existing SPA calls the API before writing a full mocked test suite.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All libraries verified against npm registry and official docs; version constraints confirmed |
| Features | HIGH | Verified against CONCERNS.md (direct codebase analysis) and official Express production guides |
| Architecture | HIGH | Official Express docs for middleware ordering, error handling, graceful shutdown — no speculation |
| Pitfalls | HIGH | CSP breakage, rate limit sizing, trust proxy issues all verified against official sources and GitHub issues |

**Overall confidence:** HIGH

### Gaps to Address

- **Helmet CSP directives:** The exact CSP configuration depends on the contents of `public/assets/index-D8xg3hvy.js` and any other built assets. Cannot be specified precisely without inspecting them. Mitigation: inspect the built SPA before writing the Helmet config; start with `contentSecurityPolicy: false` if needed and tighten after verification.
- **Rate limit window sizing:** The 30 req/min quotes limit needs validation against the actual polling frequency of all five dashboard views. If the SPA polls more aggressively than assumed, the limit may still be too low. Mitigation: check network tab during normal dashboard use before finalizing limits.
- **pino-pretty exact version:** pino-pretty `^13.x` was not verified to exact version — only the major version constraint was confirmed. Mitigation: `npm install -D pino-pretty` will resolve the latest compatible version; no blocking concern.

---

## Sources

### Primary (HIGH confidence)
- [Express.js Security Best Practices (official)](https://expressjs.com/en/advanced/best-practice-security.html) — middleware ordering, security patterns
- [Express Error Handling Guide (official)](https://expressjs.com/en/guide/error-handling.html) — 4-arg error handler pattern, positioning rules
- [Express Graceful Shutdown (official)](https://expressjs.com/en/advanced/healthcheck-graceful-shutdown.html) — SIGTERM drain pattern
- [Helmet.js official documentation](https://helmetjs.github.io/) — CSP defaults, version 8.x, ESM support
- [express-rate-limit GitHub](https://github.com/express-rate-limit/express-rate-limit) — proxy troubleshooting, trust proxy caveat
- [pino npm](https://www.npmjs.com/package/pino) — version 10.3.1 confirmed
- [zod.dev](https://zod.dev) — v3 vs v4 versioning, ESM compatibility
- APDS `.planning/codebase/CONCERNS.md` — direct codebase gap analysis (primary source for known bugs)
- APDS `.planning/PROJECT.md` — constraints and active requirements (auth out of scope, single-user)

### Secondary (MEDIUM confidence)
- [SigNoz: Pino Logger Guide 2026](https://signoz.io/guides/pino-logger/) — pino best practices, pino-http integration
- [Better Stack: Rate Limiting in Express](https://betterstack.com/community/guides/scaling-nodejs/rate-limiting-express/) — window sizing recommendations
- [Better Stack: Express Error Handling](https://betterstack.com/community/guides/scaling-nodejs/error-handling-express/) — operational vs programmer error distinction
- [Playwright official docs: page.route()](https://playwright.dev/docs/api-testing) — E2E mocking strategy
- [Joi vs Zod 2025 — Lead With Skills](https://www.leadwithskills.com/blogs/validation-nodejs-joi-zod-express-validator) — validation library comparison

### Tertiary (LOW confidence)
- [Node.js Security Best Practices 2026 — Medium](https://medium.com/@sparklewebhelp/node-js-security-best-practices-for-2026-3b27fb1e8160) — general patterns only, no specific recommendations taken from this source

---

*Research completed: 2026-04-14*
*Ready for roadmap: yes*
