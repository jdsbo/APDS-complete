---
phase: 03-validation-observability
verified: 2026-04-14T00:00:00Z
status: passed
score: 8/8 must-haves verified
---

# Phase 3: Validation + Observability Verification Report

**Phase Goal:** Invalid inputs are rejected at the API boundary with clear error messages, the health endpoint reports true component status, and the server shuts down cleanly without dropping in-flight requests
**Verified:** 2026-04-14
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | GET /api/quotes with >50 symbols returns 422 before any Yahoo Finance call | VERIFIED | `parseOrThrow(quotesQuerySchema, req.query)` is the first line in the quotes try-block; `quotesQuerySchema` enforces `.max(50, 'Maximum 50 symbols per request')` via Zod; confirmed: 51 symbols throws with that exact message |
| 2 | POST /api/portfolios with missing name or invalid holdings returns 422 with field-level detail | VERIFIED | `parseOrThrow(portfolioCreateSchema, req.body)` in POST /portfolios; missing name produces `name: Required` with statusCode 422; invalid weight produces `holdings.0.weight: Weight must be <= 1` |
| 3 | GET /api/health returns component-level status for marketData, fileStorage, and upstreamApi | VERIFIED | Three named check functions (`checkMarketData`, `checkFileStorage`, `checkUpstreamApi`) called via `Promise.allSettled`; response shape `{ ok, status, components: { marketData, fileStorage, upstreamApi } }` confirmed in code |
| 4 | GET /api/health returns HTTP 503 (not 200) when any component is degraded | VERIFIED | `allOk` computed with `.every(c => c.status === 'ok')`; `res.status(allOk ? 200 : 503)`; with no cache populated, `marketData.status === 'error'` → HTTP 503 |
| 5 | SIGTERM causes server to drain in-flight requests and exit within 10 seconds | VERIFIED | `process.on('SIGTERM', () => shutdown('SIGTERM'))` calls `server.close()` with callback; `setTimeout(..., 10_000).unref()` forces exit if drain exceeds 10s |
| 6 | SIGINT triggers the same graceful shutdown path | VERIFIED | `process.on('SIGINT', () => shutdown('SIGINT'))` present in server.js line 61 |
| 7 | PUT /api/watchlists/:id is now validated (was previously unvalidated) | VERIFIED | `parseOrThrow(watchlistUpdateSchema, req.body)` on line 224 of api.js; previously had zero validation |
| 8 | All ZodErrors are bridged to ValidationError — raw Zod output never reaches the client | VERIFIED | `parseOrThrow` helper catches `ZodError`, maps issues to `path: message` format, throws `new ValidationError(msg)` with statusCode 422 |

**Score:** 8/8 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/schemas/quotesSchema.js` | quotesQuerySchema — symbols query param, 50-cap | VERIFIED | Exports `quotesQuerySchema`; symbols optional, transforms comma-CSV to uppercased array, min(1)/max(50), SYMBOL_PATTERN validated |
| `src/schemas/portfolioSchema.js` | portfolioCreateSchema, portfolioUpdateSchema | VERIFIED | Both exports present; holdingSchema validates ticker (1-10 chars) and weight (0-1); `portfolioUpdateSchema = portfolioCreateSchema.partial()` |
| `src/schemas/watchlistSchema.js` | watchlistCreateSchema, watchlistUpdateSchema | VERIFIED | Both exports present; symbols array uppercased via transform, SYMBOL_PATTERN validated; `watchlistUpdateSchema = watchlistCreateSchema.partial()` |
| `src/errors/AppError.js` | ValidationError with statusCode 422 | VERIFIED | `super(message, 422, 'VALIDATION_ERROR')` confirmed; runtime check: `new ValidationError().statusCode === 422` |
| `src/routes/api.js` | parseOrThrow helper + all schema imports wired | VERIFIED | `parseOrThrow` at lines 22-31; all five schema imports at lines 16-18; five routes use `parseOrThrow` |
| `server.js` | Graceful shutdown SIGTERM/SIGINT with server.close() | VERIFIED | `const server = app.listen(...)` captures reference; `shutdown()` calls `server.close()` with callback; `.unref()` on force-exit timer |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/schemas/quotesSchema.js` | `src/routes/api.js` | `import { quotesQuerySchema }` + `parseOrThrow(quotesQuerySchema, req.query)` | WIRED | Line 16 import, line 117 usage |
| `src/schemas/portfolioSchema.js` | `src/routes/api.js` | `import { portfolioCreateSchema, portfolioUpdateSchema }` | WIRED | Line 17 import; used at lines 156, 166 |
| `src/schemas/watchlistSchema.js` | `src/routes/api.js` | `import { watchlistCreateSchema, watchlistUpdateSchema }` | WIRED | Line 18 import; used at lines 214, 224 |
| `src/errors/AppError.js` | `src/routes/api.js` | `ZodError` caught, bridged to `ValidationError` in `parseOrThrow` | WIRED | Line 26-28: `if (err instanceof ZodError) throw new ValidationError(msg)` |
| `src/errors/AppError.js` | `src/middleware/errorHandler.js` | `err.statusCode` read by error handler | WIRED | errorHandler line 5: `const statusCode = err.statusCode ?? 500`; ValidationError.statusCode=422 flows through |
| `src/services/marketData.js` | `src/routes/api.js` | `getCacheMetadata()` feeds `checkMarketData()` | WIRED | Line 7 import, line 39 usage inside `checkMarketData` |
| `server.js` | `app.listen()` return value | `const server = app.listen(...)` | WIRED | Line 37: server reference captured; `server.close()` called in shutdown |
| `server.js` | `process.on('SIGTERM'/'SIGINT')` | shutdown function | WIRED | Lines 60-61: both signal handlers present |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `src/routes/api.js` health handler | `marketData`, `fileStorage`, `upstreamApi` | `checkMarketData()` reads `getCacheMetadata()` (live module state); `checkFileStorage()` calls `fs.access(DATA_DIR)`; `checkUpstreamApi()` makes live HEAD request to Yahoo Finance | Yes — all three sources produce real runtime data | FLOWING |
| `src/routes/api.js` quotes handler | `symbols` (from query param) | `quotesQuerySchema.parse(req.query)` transforms user input to validated array | Yes — directly from request query params | FLOWING |
| `src/routes/api.js` portfolio POST handler | `name`, `holdings` (from body) | `portfolioCreateSchema.parse(req.body)` validates and passes to `createPortfolio()` | Yes — directly from request body | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| api.js module imports without error | `node --input-type=module import apiRouter from './src/routes/api.js'` | `api.js loaded OK, router type: function` | PASS |
| 50 symbols parse succeeds | `quotesQuerySchema.parse({ symbols: <50-sym-CSV> })` | `symbols.length === 50` | PASS |
| 51 symbols rejected with correct message | `quotesQuerySchema.parse({ symbols: <51-sym-CSV> })` | throws `Maximum 50 symbols per request` | PASS |
| Missing name produces 422 path-level error | `parseOrThrow(portfolioCreateSchema, { holdings: [...] })` | `ValidationError { statusCode: 422, message: 'name: Required' }` | PASS |
| Invalid weight produces path-level error | `parseOrThrow(portfolioCreateSchema, { name: 'T', holdings: [{ ticker: 'A', weight: 1.5 }] })` | `message: 'holdings.0.weight: Weight must be <= 1'` | PASS |
| Invalid watchlist symbol rejected | `watchlistCreateSchema.parse({ name: 'L', symbols: ['INVALID!@#'] })` | throws `Invalid symbol format` | PASS |
| server.js contains graceful shutdown patterns | static grep of server.js | `const server = app.listen`, `server.close`, `.unref()`, `SIGTERM`, `SIGINT` all present | PASS |
| getCacheMetadata returns correct shape | `getCacheMetadata()` | `{ isLive: false, cacheAge: null, dataSource: 'none' }` — all three keys present | PASS |
| portfolioUpdateSchema accepts partial updates | `portfolioUpdateSchema.parse({})`, `parse({ name: 'x' })`, `parse({ holdings: [...] })` | All pass without error | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| VAL-01 | 03-01, 03-02 | Quotes endpoint enforces max 50 symbols | SATISFIED | `quotesQuerySchema` has `.max(50, 'Maximum 50 symbols per request')`; wired via `parseOrThrow` before any `getQuotesForSymbols` call |
| VAL-02 | 03-01, 03-02 | Portfolio creation/update validates name, holdings | SATISFIED | `portfolioCreateSchema` requires name (min 1) and holdings (non-empty array, weight 0-1); `portfolioUpdateSchema` is partial; both wired in POST and PUT /portfolios |
| VAL-03 | 03-01, 03-02 | Watchlist creation/update validates name and symbols | SATISFIED | `watchlistCreateSchema` requires name and symbols array; `watchlistUpdateSchema` is partial; both wired; PUT /watchlists/:id now validated (previously had zero validation) |
| OBS-01 | 03-03 | Health check reports component-level status, 503 on degradation | SATISFIED | `GET /api/health` returns `{ ok, status, components: { marketData, fileStorage, upstreamApi } }`; HTTP 503 when `allOk === false`; `Promise.allSettled` prevents single-component failure from crashing endpoint |
| OBS-02 | 03-03 | Graceful shutdown on SIGTERM/SIGINT | SATISFIED | `process.on('SIGTERM')` and `process.on('SIGINT')` call `shutdown()`; `server.close()` drains; 10s force-exit with `.unref()` |

No orphaned requirements — all 5 phase-3 requirements (VAL-01, VAL-02, VAL-03, OBS-01, OBS-02) are claimed by plans and verified in code.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| None | — | — | — | — |

No TODO/FIXME/placeholder comments, no empty implementations, no hardcoded empty returns, no console.log in any phase file.

One note: `checkMarketData()` is synchronous but called within `Promise.allSettled`. This is correct — `Promise.allSettled` wraps synchronous return values as resolved promises, so no issue.

### Human Verification Required

#### 1. True HTTP 503 When Health Component Degraded

**Test:** Rename `data/` to `data_bak/`, start server, `curl -o /dev/null -w "%{http_code}" http://localhost:3000/api/health`
**Expected:** HTTP 503
**Why human:** Requires running the server and temporarily breaking the data directory to trigger the fileStorage error path

#### 2. Graceful Shutdown Drains In-Flight Requests

**Test:** Start server, send a long-running request (e.g., slow curl to defense-report), then immediately send SIGTERM. The curl request should complete before the process exits.
**Expected:** Request completes, then logs show "All connections drained — exiting cleanly", process exits 0
**Why human:** Requires timing a live SIGTERM against an in-flight request; not safely reproducible with static analysis

#### 3. 422 Returned on Live Server (not just module-level)

**Test:** `curl -s -X POST http://localhost:3000/api/portfolios -H 'Content-Type: application/json' -d '{"holdings":[{"ticker":"AAPL","weight":0.5}]}'`
**Expected:** HTTP 422, body `{ status: 422, message: 'name: Required', code: 'VALIDATION_ERROR' }`
**Why human:** Confirms the full middleware chain (parseOrThrow → ValidationError → errorHandler → JSON response) works end-to-end with a running server

### Gaps Summary

No gaps found. All 8 must-have truths are verified. All 5 requirements (VAL-01, VAL-02, VAL-03, OBS-01, OBS-02) are satisfied in code. Three human verification items remain (live server integration) but all automated checks pass.

---

_Verified: 2026-04-14_
_Verifier: Claude (gsd-verifier)_
