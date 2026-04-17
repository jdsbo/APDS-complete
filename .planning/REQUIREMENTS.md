# Requirements: APDS — Portfolio Defense System

**Defined:** 2026-04-14
**Core Value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

## v1 Requirements

Requirements for production hardening milestone. Each maps to roadmap phases.

### Error Handling

- [x] **ERR-01**: Server uses custom error classes (AppError, NotFoundError, ValidationError, UpstreamError) with HTTP status codes instead of string matching
- [x] **ERR-02**: Single global error handler middleware catches all errors and returns consistent JSON error responses
- [x] **ERR-03**: Error responses never leak stack traces or internal details in production

### Environment Config

- [x] **ENV-01**: Server validates all environment variables at startup and fails fast with clear messages if config is invalid
- [x] **ENV-02**: PORT, ALLOWED_ORIGINS, LOG_LEVEL, and NODE_ENV are configurable via environment variables with sensible defaults

### Security

- [x] **SEC-01**: Server sends security headers via helmet (X-Frame-Options, X-Content-Type-Options, HSTS, CSP) without breaking the pre-built SPA
- [x] **SEC-02**: CORS is restricted to configured origins instead of open to all domains
- [x] **SEC-03**: API endpoints are rate-limited (global limit + stricter limit on quote-fetching endpoints)
- [x] **SEC-04**: JSON body size is limited to prevent payload bombing

### Logging

- [x] **LOG-01**: All console.log/console.error calls are replaced with structured pino logger producing JSON output
- [x] **LOG-02**: Every HTTP request gets a correlation ID for tracing through logs
- [x] **LOG-03**: Development mode uses human-readable pino-pretty output; production uses JSON

### Data Integrity

- [x] **DATA-01**: isLiveData() correctly reflects quote freshness based on cache TTL, not just cache existence
- [x] **DATA-02**: API responses include isLive, cacheAge, and dataSource fields so consumers know data freshness
- [x] **DATA-03**: Fallback/stale data responses include warnings array alerting that prices are not live

### Input Validation

- [x] **VAL-01**: Quotes endpoint enforces max symbol count (50) to prevent unbounded Yahoo Finance fan-out
- [x] **VAL-02**: Portfolio creation/update validates name, holdings, and weight sum via Zod schemas
- [x] **VAL-03**: Watchlist creation/update validates name and symbols array via Zod schemas

### Observability

- [x] **OBS-01**: Health check endpoint reports component-level status (market data freshness, file storage, Yahoo Finance reachability) and returns 503 on degradation
- [x] **OBS-02**: Server handles SIGTERM/SIGINT with graceful shutdown — drains in-flight requests before exit

### Testing

- [x] **TEST-01**: Unit tests cover stress calculation core (computeStressScore, computeRegime, buildSignals) with boundary inputs
- [x] **TEST-02**: Integration tests verify portfolio and watchlist CRUD against real temp-directory JSON files
- [x] **TEST-03**: E2E tests validate security headers, rate limit headers, isLive flag, and error response shape

## v2 Requirements

### Enhancements

- **ENH-01**: Stress score confidence/degradation flag when market indicators are missing
- **ENH-02**: Manual cache refresh endpoint with abuse prevention
- **ENH-03**: Per-route rate limit differentiation (quotes vs CRUD)
- **ENH-04**: Structured formula comments in stressEngine.js

## Out of Scope

| Feature | Reason |
|---------|--------|
| Authentication / JWT / OAuth | Single-user local dashboard — auth adds complexity with zero benefit |
| Database migration (SQLite/PostgreSQL) | JSON file persistence sufficient for single-user scale |
| Redis for shared cache | Single Node.js process — in-memory cache is adequate |
| WebSocket / real-time streaming | 60-second polling explicitly sufficient per project constraints |
| Frontend modifications | Pre-built SPA — backend changes only, no build pipeline exists |
| OpenAPI / Swagger spec | Private single-user dashboard with fixed frontend |
| Circuit breaker for Yahoo Finance | Fallback prices + isLive flag handles failures adequately |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| ERR-01 | Phase 1 | Complete |
| ERR-02 | Phase 1 | Complete |
| ERR-03 | Phase 1 | Complete |
| ENV-01 | Phase 1 | Complete |
| ENV-02 | Phase 1 | Complete |
| SEC-01 | Phase 1 | Complete |
| SEC-02 | Phase 1 | Complete |
| SEC-03 | Phase 1 | Complete |
| SEC-04 | Phase 1 | Complete |
| LOG-01 | Phase 2 | Complete |
| LOG-02 | Phase 2 | Complete |
| LOG-03 | Phase 2 | Complete |
| DATA-01 | Phase 2 | Complete |
| DATA-02 | Phase 2 | Complete |
| DATA-03 | Phase 2 | Complete |
| VAL-01 | Phase 3 | Complete |
| VAL-02 | Phase 3 | Complete |
| VAL-03 | Phase 3 | Complete |
| OBS-01 | Phase 3 | Complete |
| OBS-02 | Phase 3 | Complete |
| TEST-01 | Phase 4 | Complete |
| TEST-02 | Phase 4 | Complete |
| TEST-03 | Phase 4 | Complete |

**Coverage:**
- v1 requirements: 23 total
- Mapped to phases: 23
- Unmapped: 0

---
*Requirements defined: 2026-04-14*
*Last updated: 2026-04-14 after roadmap creation*
