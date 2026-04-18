# Phase 7: Backend — Forecast, Signals, Infrastructure - Context

**Gathered:** 2026-04-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Backend delivers three new services (forecastService, newsService, signalService) and four infrastructure items (Node engine bump, route file split, env validation extensions, per-route rate limiters) so Phase 8 has frozen API contracts to build against. Legacy `public/` SPA keeps working throughout — no user-visible changes until Phase 8. Handles 15 requirements: INF-01..04, FCST-01..06, SIG-01..04 + SIG-07. Out of scope: any React frontend work, any chart rendering, any wizard UX, SIG-05 banner (deferred to Phase 8 since it's a frontend-visible deliverable), SIG-06 detail pages (frontend).

</domain>

<decisions>
## Implementation Decisions

### Forecast Service Internals
- Historical data window: **5 years (1260 trading days)** of daily returns from `yahoo-finance2.historical()` — balances recency and fat-tail coverage
- Simulation time steps: **monthly** for horizons ≥5 years, **daily** for 1-year horizon — 21× speedup for long horizons with negligible accuracy loss on P10/P50/P90
- Historical cache: `data/historical-cache.json` with 24-hour TTL, per-symbol keyed — protects Yahoo Finance rate limits (FCST-06)
- PRNG seed: optional `seed` query param; production default = `Date.now()` (non-deterministic); tests pass explicit seed for reproducible CI
- Bootstrap sampling: **sample joint daily returns** from historical matrix (preserves empirical cross-asset correlation — addresses P-MC-3)
- Default runs: 1000 (configurable via `SIMULATION_RUNS` env var)

### News & Signal Service Internals
- News query: `${ticker} OR "${companyName}"` combined query per ticker — reduces false positives (addresses P-NW-2 ambiguity)
- Sentiment classification: keyword-based scoring — positive keyword list (surge, beat, upgrade, rally, growth, bullish) vs negative (crash, miss, downgrade, decline, bearish, loss) → net score → thresholds (bullish if ≥+2, bearish if ≤−2, neutral otherwise)
- Confidence: article count × |net score| / max expected score → clamped [0, 1]
- Cache storage: in-memory Map with TTL entries — no disk cache per NewsAPI ToS; accepts loss on server restart
- Cache TTL: 30 minutes per ticker (configurable via `NEWS_CACHE_TTL_MS`)
- Daily budget: counter reset at UTC midnight; enforced at 95/100 NewsAPI ceiling; at threshold returns `{signal: 'unavailable', reason: 'quota_exhausted'}`
- Missing `NEWSAPI_KEY`: logged warning on startup + fail-soft with `{signal: 'unavailable', reason: 'api_key_missing'}` (SIG-07, P-NW-6)
- Every signal response includes `disclaimer` field with non-advisory wording (P-NW-7, preps SIG-05 banner in Phase 8)

### Route Split & Infrastructure
- Router file structure: new `src/routes/` directory with per-resource files (`health.js`, `quotes.js`, `reports.js`, `portfolios.js`, `watchlists.js`, `personas.js`, `forecast.js`, `signals.js`) + `src/routes/index.js` mounter
- The current `src/routes/api.js` is deleted and replaced by the mounter — `server.js` import path changes from `./src/routes/api.js` to `./src/routes/index.js`
- `parseOrThrow` helper extracted to `src/routes/helpers.js` — shared by all route files
- INF-02 (route split) is the FIRST plan of Phase 7 — prerequisite for any new endpoint landing
- Env validation: extend existing `src/config/env.js` (from Phase 1) with `NEWSAPI_KEY` (optional, graceful degrade), `SIMULATION_RUNS` (default 1000), `NEWS_CACHE_TTL_MS` (default 1800000), `NEWS_DAILY_LIMIT` (default 95), `FORECAST_CACHE_TTL_MS` (default 86400000)
- Per-route rate limiters: `newsLimiter` (10/min on /api/signals/*), `forecastLimiter` (20/min on /api/forecast/*) — added to `src/middleware/rateLimiter.js`
- Node engine bump: `package.json` engines → `"node": "^20.19 || >=22.12"`

### Testing Strategy
- `tests/forecastService.test.mjs` — seeded runs assert deterministic P10/P50/P90 snapshots; unit tests for GBM helpers, bootstrap sampler, percentile extraction
- `tests/newsService.test.mjs` — stubbed global `fetch` (Node 18+) returning fixture JSON; asserts cache TTL, budget counter, fail-soft paths; zero real NewsAPI calls
- `tests/signalService.test.mjs` — keyword scoring, threshold classification, article count confidence
- Route split regression: existing v1.0/v1.1 Playwright E2E must pass after split (no new assertions needed — regression guard)
- `tests/signals.spec.mjs` Playwright E2E — asserts endpoint shape (keys, types), disclaimer presence, fail-soft without NEWSAPI_KEY set

### Claude's Discretion
- Exact keyword lists for sentiment (positive/negative) — use reasonable finance-adjacent vocabulary, document in code
- Exact threshold values for bullish/neutral/bearish (≥+2 / ≤−2 is a starting point, tune during implementation)
- Exact directory structure inside `src/routes/` (alphabetical vs logical grouping)
- Whether to keep the old `src/routes/api.js` file as a re-export shim or delete entirely (lean: delete)
- Whether historical cache is cleared manually or auto-invalidated
- Company-name lookup source (hardcoded map for TRACKED_SYMBOLS vs Yahoo quote.shortName? hardcoded is simpler for MVP)

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/services/marketData.js` — in-memory Map cache pattern with TTL + `{isLive, cacheAge, dataSource, warnings}` envelope → direct model for `newsService.js`
- `src/services/portfolioStore.js` — JSON file I/O pattern (loadJson, saveJson, APDS_DATA_DIR env override) → direct model for historical-cache.json persistence
- `src/routes/api.js` (306 lines) — every route handler follows `try { ... } catch (err) { next(err) }` pattern with `parseOrThrow` for Zod validation
- `src/config/env.js` — Zod-based env validation with startup failure on invalid config → extend with new vars
- `src/middleware/rateLimiter.js` — `quotesLimiter` (existing v1.0) → add `newsLimiter`, `forecastLimiter` following same pattern
- `src/errors/AppError.js` — AppError, NotFoundError, ValidationError, UpstreamError, ForbiddenError all available
- `yahoo-finance2` (already installed) — `historical()` method for 5-year return data
- Existing schemas pattern: `src/schemas/*.js` — add `forecastSchema.js` (for query params) and `signalsSchema.js`

### Established Patterns
- ES modules throughout, `.js` extension in imports
- `try-catch` on every async route with `next(err)` → errorHandler
- Immutable updates, `??` for nullish fallback
- Section comment dividers: `// ─── Section Name ──────────────────────────────────────────`
- pino correlation ID via `req.log` in handlers
- Native `fetch` in Node 18+ (no axios needed)
- Test files: `tests/*.test.mjs` for unit (node:test), `tests/*.spec.mjs` for Playwright E2E
- `APDS_DATA_DIR` env var enables test isolation for file-backed stores

### Integration Points
- `server.js` line 11: `import apiRouter from './src/routes/api.js'` → change to `./src/routes/index.js` after split
- `src/services/marketData.js` — untouched; forecastService CALLS it via `getCacheMetadata` if needed (probably not for historical data)
- `src/services/reportBuilder.js` — untouched in Phase 7 (integration with forecast deferred to Phase 8 if at all)
- `src/config/env.js` — additive changes only; existing PORT, NODE_ENV, APDS_DATA_DIR validation preserved
- No changes to existing route behavior during split — pure mechanical refactor

</code_context>

<specifics>
- Write tests FIRST per project TDD convention (RED → GREEN → REFACTOR)
- Use `import { historical } from 'yahoo-finance2'` — package already in dependencies
- Hardcode company names for TRACKED_SYMBOLS (SPY = "S&P 500 ETF", QQQ = "Nasdaq 100", etc.) in a COMPANY_NAMES constant in `src/config/constants.js`
- For newsService tests, use `test:before(() => { globalThis.fetch = stubFetch })` pattern — no MSW dependency

</specifics>

<deferred>
## Deferred Ideas

- SIG-05 frontend "Not investment advice" banner (Phase 8 — banner is a visible React component, API-side disclaimer field delivered here)
- SIG-06 signal detail pages (Phase 8 — UI only)
- FCST-07 Recharts AreaChart UI (Phase 8 — UI only)
- Loughran-McDonald lexicon integration (v2.1)
- Per-persona custom holdings (v2.1+)
- Real-time news streaming (out of scope per PROJECT.md)
- Disk-based NewsAPI cache (ToS concern — deferred indefinitely)
- Worker threads for Monte Carlo offload (defer unless perf tests show event-loop blocking)

</deferred>
