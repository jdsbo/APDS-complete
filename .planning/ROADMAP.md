# Roadmap: APDS — Portfolio Defense System

## Overview

### v1.0 (Complete)

Four coarse phases harden a working single-user financial dashboard into production-grade software. Phase 1 establishes the error and configuration foundation everything else depends on, then wires security middleware. Phase 2 replaces console logging with structured pino and fixes the financial safety bug where fallback prices display as live market data. Phase 3 adds input validation and the observability layer (enhanced health check, graceful shutdown). Phase 4 validates the hardened system with unit, integration, and E2E test coverage.

### v1.1 Custom Personas (Active)

Two coarse phases add custom investor persona CRUD to the existing API. Phase 5 builds the data layer — the Zod schema, the JSON-backed store, and the persona resolver that makes defense reports work for custom IDs. Phase 6 wires everything to HTTP: five CRUD endpoints, preset protection guards, and the combined personas list that the frontend selector needs.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

### v1.0 Phases (Complete)

- [x] **Phase 1: Foundation + Security** - Typed errors, env config validation, and security middleware (helmet, CORS, rate limiting) (completed 2026-04-14)
- [x] **Phase 2: Logging + Data Integrity** - Replace console.log with pino, fix the fallback-as-live data bug, add freshness indicators (completed 2026-04-17)
- [x] **Phase 3: Validation + Observability** - Zod input validation, enhanced health check, graceful shutdown (completed 2026-04-17)
- [x] **Phase 4: Test Coverage** - Unit tests for stress core, integration tests for file persistence, E2E for security/data contracts (completed 2026-04-17)

### v1.1 Phases (Active)

- [ ] **Phase 5: Schema + Store + Report Integration** - Persona Zod schema, JSON-backed store with cp_ prefix enforcement, resolvePersona utility, and defense report extension for custom IDs
- [ ] **Phase 6: Routes + Preset Protection** - Five CRUD REST endpoints, combined personas list, and 403 guards preventing writes to preset personas

## Phase Details

### Phase 1: Foundation + Security
**Goal**: The server starts only with valid config, all errors return consistent structured JSON, and every request is protected by security headers, restricted CORS, and rate limiting
**Depends on**: Nothing (first phase)
**Requirements**: ERR-01, ERR-02, ERR-03, ENV-01, ENV-02, SEC-01, SEC-02, SEC-03, SEC-04
**Success Criteria** (what must be TRUE):
  1. Server refuses to start and prints a clear error message if a required environment variable is missing or invalid
  2. Any unhandled route or service error returns a JSON body with status, message, and code fields — never an HTML stack trace
  3. Stack traces and internal file paths never appear in API responses when NODE_ENV is production
  4. Browser dev tools show X-Frame-Options, X-Content-Type-Options, and Content-Security-Policy headers on every response without the pre-built SPA going blank
  5. Requests from unlisted origins are rejected with 403, and the quotes endpoint returns 429 after exceeding the per-minute limit
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — AppError class hierarchy + env validation (src/errors/AppError.js, src/config/env.js, .env.example)
- [x] 01-02-PLAN.md — Security middleware files (cors.js, rateLimiter.js, errorHandler.js, notFoundHandler.js)
- [x] 01-03-PLAN.md — Wire server.js + migrate api.js + portfolioStore.js typed errors

### Phase 2: Logging + Data Integrity
**Goal**: Every request produces structured JSON log output with a correlation ID, and the stress dashboard never displays fallback/stale prices as live market data
**Depends on**: Phase 1
**Requirements**: LOG-01, LOG-02, LOG-03, DATA-01, DATA-02, DATA-03
**Success Criteria** (what must be TRUE):
  1. Server log output is valid JSON with timestamp, level, correlationId, and message fields on every request line
  2. Development startup produces human-readable colored terminal output; production startup produces raw JSON
  3. The API response for quotes and defense report includes isLive, cacheAge, and dataSource fields so the caller knows data freshness
  4. When Yahoo Finance is unreachable and fallback prices are used, API responses include a non-empty warnings array stating that prices are not live
**Plans**: 2 plans

Plans:
- [x] 02-01-PLAN.md — Create pino logger singleton + wire into server.js + add req.log.error to errorHandler.js
- [x] 02-02-PLAN.md — Fix marketData.js isLiveData() + enrich getQuotes() return + update all callers (api.js, reportBuilder.js)

### Phase 3: Validation + Observability
**Goal**: Invalid inputs are rejected at the API boundary with clear error messages, the health endpoint reports true component status, and the server shuts down cleanly without dropping in-flight requests
**Depends on**: Phase 2
**Requirements**: VAL-01, VAL-02, VAL-03, OBS-01, OBS-02
**Success Criteria** (what must be TRUE):
  1. A GET /api/quotes request with more than 50 symbols returns 422 with a validation error message before any Yahoo Finance calls are made
  2. A POST /api/portfolios with missing name or invalid holdings returns 422 with field-level error details
  3. GET /api/health returns component-level status for marketData, fileStorage, and upstreamApi, and returns HTTP 503 (not 200) when any component is degraded
  4. Sending SIGTERM causes the server to finish in-flight requests and exit cleanly within 10 seconds rather than dropping connections
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — Install zod, create src/schemas/ (quotesSchema, portfolioSchema, watchlistSchema), update ValidationError to 422
- [x] 03-02-PLAN.md — Wire Zod schemas into api.js routes, replace inline validation, add parseOrThrow helper
- [x] 03-03-PLAN.md — Enhanced GET /api/health with component checks + graceful shutdown in server.js

### Phase 4: Test Coverage
**Goal**: The hardened server has automated test coverage that catches regressions in stress calculation logic, file persistence, and the security/data contracts added in Phases 1-3
**Depends on**: Phase 3
**Requirements**: TEST-01, TEST-02, TEST-03
**Success Criteria** (what must be TRUE):
  1. Running the test suite produces passing unit tests for computeStressScore, computeRegime, and buildSignals including boundary inputs (VIX=0, VIX=80, missing symbols)
  2. Integration tests create, read, update, and delete portfolios and watchlists against real temp-directory JSON files and pass without network access
  3. E2E tests assert that security headers are present, rate limit response headers appear on 429 responses, isLive is a boolean in quote responses, and error responses always have the expected JSON shape
**Plans**: 3 plans

Plans:
- [x] 04-01-PLAN.md — Unit tests for stressEngine.js (computeStressScore, computeRegime, buildSignals with boundary inputs)
- [x] 04-02-PLAN.md — APDS_DATA_DIR env-var override in portfolioStore.js + integration tests for portfolio and watchlist CRUD
- [x] 04-03-PLAN.md — Playwright security.spec.mjs (headers, rate limit, isLive, error shape) + webServer config + npm test scripts

### Phase 5: Schema + Store + Report Integration
**Goal**: Custom personas can be created and stored with full validation, and the defense report engine can generate a complete report for any custom persona ID
**Depends on**: Phase 4
**Requirements**: PERS-01, PERS-05, PVAL-01, PVAL-02, RPT-01, RPT-02
**Success Criteria** (what must be TRUE):
  1. A custom persona created with name, capital, riskTolerance, and investorType is persisted to data/personas.json with a cp_-prefixed ID and a fully-populated deployConfig
  2. Attempting to create a persona with a missing required field returns 422 with field-level Zod validation details
  3. Attempting to create a persona with a riskTolerance outside the allowed enum returns 422 before any file I/O
  4. GET /api/defense-report?persona=cp_abc123 returns a complete structured defense report equivalent in shape to a preset persona report
  5. GET /api/defense-report?persona=retail still returns the unmodified preset report — existing behavior is unchanged
**Plans**: TBD

### Phase 6: Routes + Preset Protection
**Goal**: All persona CRUD operations are available via REST endpoints, and preset personas are immutable — any write attempt returns a clear 403 error
**Depends on**: Phase 5
**Requirements**: PERS-02, PERS-03, PERS-04, PRES-01, PRES-02
**Success Criteria** (what must be TRUE):
  1. GET /api/personas returns an array containing all three preset personas (marked isPreset: true) and all custom personas in a single response
  2. PUT /api/personas/cp_abc123 with valid fields updates the stored persona and returns the updated object
  3. DELETE /api/personas/cp_abc123 removes the persona from data/personas.json and returns 204
  4. PUT /api/personas/retail returns 403 with a PRESET_IMMUTABLE error code — no file I/O occurs
  5. DELETE /api/personas/blackrock returns 403 with a PRESET_IMMUTABLE error code — no file I/O occurs
**Plans**: TBD

## Progress

**Execution Order:**
v1.0: 1 → 2 → 3 → 4 (complete)
v1.1: 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation + Security | 3/3 | Complete | 2026-04-14 |
| 2. Logging + Data Integrity | 2/2 | Complete | 2026-04-17 |
| 3. Validation + Observability | 3/3 | Complete | 2026-04-17 |
| 4. Test Coverage | 3/3 | Complete | 2026-04-17 |
| 5. Schema + Store + Report Integration | 0/? | Not started | - |
| 6. Routes + Preset Protection | 0/? | Not started | - |
