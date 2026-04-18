---
phase: 01-foundation-security
verified: 2026-04-14T20:15:33Z
status: gaps_found
score: 8/10 must-haves verified
gaps:
  - truth: "Any unhandled route or service error returns a JSON body with status, message, and code fields — never an HTML stack trace"
    status: partial
    reason: "Inline validation responses in api.js use { error: 'message' } shape (8 occurrences), not the required { status, message, code } shape. Catch blocks correctly use next(err), but early-return validation paths bypass errorHandler entirely."
    artifacts:
      - path: "src/routes/api.js"
        issue: "8 early-return res.status(400).json({ error: '...' }) calls produce inconsistent error shape — missing status and code fields. Affected lines: 74, 77, 82, 85, 102, 106, 164, 167."
    missing:
      - "Change inline validation returns from { error: 'message' } to { status: 400, message: 'message', code: 'VALIDATION_ERROR' }, OR throw new ValidationError() and let errorHandler produce the consistent shape"
  - truth: "Request from unlisted origin is rejected with 403, and the quotes endpoint returns 429 after exceeding the per-minute limit"
    status: partial
    reason: "CORS rejection behavior is confirmed (buildCorsOptions rejects unlisted origins). However, the CORS rejection does not guarantee a 403 status code — Express cors middleware passes the Error to the CORS callback which results in a CORS error response that may not be JSON with the required shape. This is an inherent behavior of the cors npm package and cannot be verified programmatically without running the server."
    artifacts:
      - path: "src/config/cors.js"
        issue: "CORS rejects unlisted origins correctly, but the HTTP status code of the rejection (403 vs other) and whether it returns the { status, message, code } JSON shape is not deterministic from code inspection alone — the cors package controls the response."
    missing:
      - "Human verification required: curl -H 'Origin: http://evil.com' http://localhost:5000/api/health to confirm status code and response shape"
human_verification:
  - test: "Confirm server starts cleanly with npm start"
    expected: "Prints 'APDS running on http://localhost:5000' with no errors"
    why_human: "Cannot run the live server in verification context"
  - test: "Confirm security headers on responses: curl -I http://localhost:5000/api/health"
    expected: "Response includes X-Frame-Options: SAMEORIGIN and X-Content-Type-Options: nosniff headers; Content-Security-Policy header is absent (CSP disabled per D-05)"
    why_human: "Cannot make live HTTP requests during verification"
  - test: "Confirm SPA still loads at http://localhost:5000"
    expected: "Dashboard renders without going blank — helmet CSP is disabled so inline scripts are permitted"
    why_human: "Visual rendering cannot be verified programmatically"
  - test: "Confirm CORS rejection status code: curl -v -H 'Origin: http://evil.com' http://localhost:5000/api/health"
    expected: "Request is rejected (no health JSON returned) — note the HTTP status code returned"
    why_human: "cors package controls the rejection response shape; programmatic test cannot confirm HTTP status code"
  - test: "Confirm rate limit headers: curl -v http://localhost:5000/api/health 2>&1 | grep -i ratelimit"
    expected: "RateLimit-* headers appear in the response"
    why_human: "Cannot make live HTTP requests during verification"
---

# Phase 1: Foundation + Security Verification Report

**Phase Goal:** The server starts only with valid config, all errors return consistent structured JSON, and every request is protected by security headers, restricted CORS, and rate limiting
**Verified:** 2026-04-14T20:15:33Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Server refuses to start if a required env var is missing or invalid | ✓ VERIFIED | `validateEnv()` throws `Error("Invalid PORT: ...")` before server binds; confirmed by inline assertion test |
| 2 | Any unhandled route or service error returns JSON with status, message, and code fields — never HTML | ✗ PARTIAL | Catch blocks all use `next(err)` → errorHandler (PASS); but 8 inline validation early-returns use `{ error: '...' }` shape (FAIL) |
| 3 | Stack traces and internal file paths never appear in API responses when NODE_ENV is production | ✓ VERIFIED | `errorHandler` omits `body.stack` when `process.env.NODE_ENV === 'production'`; non-operational errors get opaque `'Internal server error'` message |
| 4 | Browser dev tools show X-Frame-Options, X-Content-Type-Options, and CSP on every response without SPA going blank | ? HUMAN | Helmet wired with `contentSecurityPolicy: false` (D-05 correct); live header presence requires human curl verification |
| 5 | Requests from unlisted origins are rejected, and quotes endpoint returns 429 after exceeding per-minute limit | ✓ VERIFIED (code) / ? HUMAN (status code) | `buildCorsOptions()` rejects unknown origins (assertion passed); `quotesLimiter` mounted on quotes route (30/min); live status codes need human check |

**Score:** 3/5 truths fully verified; 1 partial (gap); 1 deferred to human

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/errors/AppError.js` | 4 error classes with statusCode/code/isOperational | ✓ VERIFIED | All 4 classes export correctly; instanceof chain works; all field values correct per spec |
| `src/config/env.js` | validateEnv() with fail-fast PORT validation | ✓ VERIFIED | dotenv.config() at module level; PORT validated 1-65535; defaults all correct; throws with "Invalid PORT" message |
| `.env.example` | All 4 env vars documented with defaults | ✓ VERIFIED | PORT, ALLOWED_ORIGINS, LOG_LEVEL, NODE_ENV all present with defaults |
| `src/config/cors.js` | buildCorsOptions() allowing listed + null origins | ✓ VERIFIED | Null origin returns callback(null, true); unlisted origin returns callback(Error(...)); confirmed by assertion |
| `src/middleware/rateLimiter.js` | apiLimiter (500/15min) + quotesLimiter (30/60s) | ✓ VERIFIED | Both exported; windowMs and limit correct; uses v8 API (limit/draft-8/legacyHeaders: false) |
| `src/middleware/errorHandler.js` | 4-arg Express error handler, { status, message, code } shape | ✓ VERIFIED | `errorHandler.length === 4`; operational errors expose message/code; non-operational errors return 'Internal server error'; stack absent in production |
| `src/middleware/notFoundHandler.js` | 404 JSON with { status, message, code } | ✓ VERIFIED | Returns 404 with NOT_FOUND code and method+path in message |
| `server.js` | Correct middleware order; all security middleware wired | ✓ VERIFIED | Order: helmet → cors → apiLimiter → json → static → routes → SPA → notFoundHandler → errorHandler; trust proxy 1; contentSecurityPolicy: false; 10kb body limit |
| `src/routes/api.js` | next(err) pattern; quotesLimiter on quotes route; no string-match | ✓ VERIFIED (partial) | 13 next(err) calls; 0 string-match patterns; quotesLimiter on GET /quotes — BUT 8 early-return validation responses use { error: '...' } not { status, message, code } |
| `src/services/portfolioStore.js` | NotFoundError + ValidationError typed throws | ✓ VERIFIED | Imports from AppError.js; 6 NotFoundError throws; 2 ValidationError throws; 0 remaining plain Error throws |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `server.js` | `src/config/env.js` | `validateEnv()` called first import | ✓ WIRED | First statement in server.js; dotenv loads via env.js module evaluation |
| `server.js` | `src/middleware/errorHandler.js` | `app.use(errorHandler)` as last middleware | ✓ WIRED | Line 33 — after notFoundHandler (line 32) which is itself last before errorHandler |
| `server.js` | `helmet` | `helmet({ contentSecurityPolicy: false })` | ✓ WIRED | Line 20; contentSecurityPolicy: false confirmed |
| `src/routes/api.js` | `src/middleware/rateLimiter.js` | `quotesLimiter` on GET /quotes | ✓ WIRED | Line 33: `router.get('/quotes', quotesLimiter, async (req, res, next)` |
| `src/services/portfolioStore.js` | `src/errors/AppError.js` | `throw new NotFoundError()` | ✓ WIRED | Line 6 import; 8 typed throw sites confirmed |
| `src/middleware/errorHandler.js` | `AppError.isOperational` | `err.isOperational` property check | ✓ WIRED | Line 4: `const isOperational = err.isOperational ?? false` |
| `src/config/cors.js` | `process.env.ALLOWED_ORIGINS` | `buildCorsOptions` reads env var | ✓ WIRED | Line 2: `process.env.ALLOWED_ORIGINS ?? 'http://localhost:5000'` |
| `src/middleware/rateLimiter.js` | `express-rate-limit` | `rateLimit()` from package | ✓ WIRED | Line 1 import; v8 API: `limit`, `standardHeaders: 'draft-8'`, `legacyHeaders: false` |

### Data-Flow Trace (Level 4)

Not applicable — this phase adds middleware and config modules, not data-rendering components.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| AppError instanceof chain works | `node --eval "..."` inline assertion | All assertions passed | ✓ PASS |
| validateEnv() returns default PORT=5000 | `node --eval "..."` inline assertion | cfg.PORT === 5000 (number) | ✓ PASS |
| validateEnv() throws on invalid PORT | `PORT=notanumber node --eval "..."` | Threw "Invalid PORT" | ✓ PASS |
| CORS allows null origin | `node --eval "..."` inline assertion | callback(null, true) returned | ✓ PASS |
| CORS rejects unknown origin | `node --eval "..."` inline assertion | callback(Error) returned | ✓ PASS |
| errorHandler 4-arg signature | `errorHandler.length === 4` | 4 confirmed | ✓ PASS |
| errorHandler hides internals in production | `node --eval "..."` inline assertion | 'Internal server error' returned | ✓ PASS |
| errorHandler omits stack in production | `node --eval "..."` inline assertion | body.stack undefined | ✓ PASS |
| notFoundHandler returns 404 JSON | `node --eval "..."` inline assertion | { status: 404, code: 'NOT_FOUND' } | ✓ PASS |
| apiLimiter + quotesLimiter are callable | `typeof apiLimiter === 'function'` | Both confirmed | ✓ PASS |
| api.js has zero string-match patterns | `grep -c "err.message.includes"` | 0 | ✓ PASS |
| api.js has 13 next(err) calls | `grep -c "next(err)"` | 13 | ✓ PASS |
| portfolioStore.js has 0 plain Error throws | `grep "throw new Error"` | No output | ✓ PASS |
| Server files pass syntax check | `node --check server.js / api.js / portfolioStore.js` | All OK | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| ERR-01 | 01-01, 01-03 | Custom error classes with HTTP status codes | ✓ SATISFIED | AppError/NotFoundError/ValidationError/UpstreamError all export correctly; portfolioStore.js uses them |
| ERR-02 | 01-02, 01-03 | Single global error handler returning consistent JSON | ✗ PARTIAL | errorHandler correctly returns { status, message, code } for catch-path errors; but 8 inline validation returns in api.js use { error: '...' } shape — inconsistent |
| ERR-03 | 01-02 | Error responses never leak stack traces or internals in production | ✓ SATISFIED | errorHandler strips stack when NODE_ENV=production; non-operational errors return opaque 'Internal server error' |
| ENV-01 | 01-01, 01-03 | Validates env vars at startup; fails fast with clear message | ✓ SATISFIED | validateEnv() called before server binds; throws "Invalid PORT" with descriptive message |
| ENV-02 | 01-01 | PORT, ALLOWED_ORIGINS, LOG_LEVEL, NODE_ENV configurable with defaults | ✓ SATISFIED | All 4 vars validated in env.js; defaults documented in .env.example |
| SEC-01 | 01-02, 01-03 | Helmet security headers without breaking SPA | ✓ SATISFIED (pending human) | `helmet({ contentSecurityPolicy: false })` wired; live header presence needs human verification |
| SEC-02 | 01-02, 01-03 | CORS restricted to configured origins | ✓ SATISFIED | buildCorsOptions() enforces allowlist; null origin allowed for SPA; unknown origins rejected |
| SEC-03 | 01-02, 01-03 | Rate limiting (global + quotes-specific) | ✓ SATISFIED | apiLimiter (500/15min) on /api; quotesLimiter (30/60s) on GET /quotes |
| SEC-04 | 01-03 | JSON body size limited to prevent payload bombing | ✓ SATISFIED | `express.json({ limit: '10kb' })` in server.js line 23 |

### Anti-Patterns Found

| File | Lines | Pattern | Severity | Impact |
|------|-------|---------|----------|--------|
| `src/routes/api.js` | 74, 77, 82, 85, 102, 106, 164, 167 | `res.status(400).json({ error: '...' })` — old error shape in early-return validation paths | ⚠️ Warning | Clients receive inconsistent error shape from validation failures vs service errors; ERR-02 partial |
| `server.js` | 36 | `console.log(...)` in startup message | ℹ️ Info | Will be replaced by pino logger in Phase 2 (LOG-01); does not affect Phase 1 goal |

**Note on inline validation responses:** Plan 03 explicitly deferred these to Phase 3 ("can remain as-is in Phase 1 — Zod migration is Phase 3"). However, the Phase 1 success criterion 2 ("Any unhandled route or service error returns a JSON body with status, message, and code fields") and ERR-02 ("consistent JSON error responses") apply to these responses too. Since these are user-input validation errors that are handled (not "unhandled"), there is reasonable debate about scope. The gap is flagged because the inconsistency is measurable and ERR-02 says "consistent JSON error responses" without qualification.

### Human Verification Required

#### 1. Server Startup

**Test:** `npm start`
**Expected:** Prints `APDS running on http://localhost:5000` with no errors; then `PORT=notaport npm start` exits immediately with "Invalid PORT" error
**Why human:** Cannot run the live server during automated verification

#### 2. Security Headers Present

**Test:** `curl -I http://localhost:5000/api/health`
**Expected:** Response includes `X-Frame-Options: SAMEORIGIN` and `X-Content-Type-Options: nosniff`; `Content-Security-Policy` header is ABSENT (CSP disabled per D-05)
**Why human:** Cannot make live HTTP requests during verification

#### 3. SPA Renders Without Going Blank

**Test:** Open http://localhost:5000 in browser
**Expected:** Dashboard renders normally; no blank screen or inline-script CSP errors in console
**Why human:** Visual rendering requires a browser

#### 4. CORS Rejection HTTP Status Code

**Test:** `curl -v -H "Origin: http://evil.com" http://localhost:5000/api/health`
**Expected:** Request rejected — health JSON is not returned; note the HTTP status code of the rejection
**Why human:** The cors npm package controls the rejection response format; code inspection confirms rejection but not the precise HTTP status

#### 5. Rate Limit Headers on API Responses

**Test:** `curl -v http://localhost:5000/api/health 2>&1 | grep -i ratelimit`
**Expected:** `RateLimit-*` headers appear (standardHeaders: 'draft-8' format)
**Why human:** Cannot make live HTTP requests during verification

---

## Gaps Summary

**One confirmed gap (ERR-02 partial):** Eight early-return validation responses in `src/routes/api.js` return `{ error: '...' }` instead of the required `{ status, message, code }` shape. These are the inline input validation paths (POST/PUT portfolios and POST watchlists) that return before entering the service layer. Plan 03 explicitly scoped these as deferred to Phase 3's Zod migration, but they conflict with ERR-02's "consistent JSON error responses" contract.

**Root cause:** The plan explicitly carved out inline validation responses as "Phase 3 scope" while ERR-02 does not make this exception. The gap is real but bounded — 8 specific lines, same fix pattern each time.

**Fix options (for gap plan):**
1. Replace `res.status(400).json({ error: '...' })` with `return next(new ValidationError('...'))` — one-line change per site, immediately consistent
2. Or replace with `res.status(400).json({ status: 400, message: '...', code: 'VALIDATION_ERROR' })` — keeps inline but matches shape

All catch-path errors, service-layer errors, 404s, and rate-limit responses correctly use the `{ status, message, code }` shape. The gap is isolated to early-return validation paths only.

---

_Verified: 2026-04-14T20:15:33Z_
_Verifier: Claude (gsd-verifier)_
