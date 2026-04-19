# Phase 7: Backend — Forecast, Signals, Infrastructure - Context

**Gathered:** 2026-04-18
**Status:** Ready for planning
**Revised:** 2026-04-18 (iteration 1 — applied checker feedback)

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
- Historical cache env var (B-5 revision): **`HISTORICAL_CACHE_TTL_MS`** (NOT `FORECAST_CACHE_TTL_MS`). The previous name was misleading because the env var gates the HISTORICAL DATA cache (5yr Yahoo returns) and has nothing to do with caching forecast results. Forecast-result caching is explicitly DEFERRED (see Deferred Ideas below).
- PRNG seed: optional `seed` query param; production default = `Date.now()` (non-deterministic); tests pass explicit seed for reproducible CI
- Bootstrap sampling: **sample joint daily returns** from historical matrix (preserves empirical cross-asset correlation — addresses P-MC-3)
- Default runs: 1000 (configurable via `SIMULATION_RUNS` env var)
- **Runs ceiling (W-4 revision):** 2000 (lowered from 10000) — prevents CPU-budget exhaustion attacks via `?runs=…`. Monte Carlo is CPU-bound; 2000 runs × 240 monthly steps for a 20y horizon is already ≈500k FP multiplications per request.
- **Startup value normalization (B-4 revision):** All forecasts run with `startValue = 1` (unit base). The response payload has `startValue: 1` always. Frontend multiplies bands by actual capital for display. Rationale:
  - Portfolios in `data/portfolios.json` have only `{ticker, weight}` — no explicit capital.
  - Persona.capital varies enormously (1M, 850M, 2.4B). Shipping those numbers through the MC engine bloats Float64 ranges unnecessarily.
  - Response payload stays compact and portable; UI decides what to display.
  - `persona.capital` is still exposed in the response alongside normalized bands so the UI can scale.
- **Retail preset fallback (W-5 revision):** `PRESET_HOLDINGS.retail` is `[{ticker: 'CASH', weight: 1.0}]` — forecasting this would produce a flat line (bad UX). In `runForecastFor(persona)`, if `PRESET_HOLDINGS[persona.id]` is all-CASH OR undefined, fall back to `holdingsFromDeployConfig(persona.deployConfig)` so the forecast reflects the persona's target allocation. A test asserts retail's P10 and P90 bands diverge.
- Response field `holdingsSource` exposes which path was taken: `"preset_holdings"` or `"deploy_config_fallback"`.

### News & Signal Service Internals
- News query: `${ticker} OR "${companyName}"` combined query per ticker — reduces false positives (addresses P-NW-2 ambiguity)
- Sentiment classification: keyword-based scoring — positive keyword list (surge, beat, upgrade, rally, growth, bullish) vs negative (crash, miss, downgrade, decline, bearish, loss) → net score → thresholds (bullish if ≥+2, bearish if ≤−2, neutral otherwise)
- **Keyword invariant (W-7 revision):** POSITIVE_KEYWORDS and NEGATIVE_KEYWORDS contain ONLY single-word tokens. Multi-word phrases ("beat estimates", "strong buy") were removed because `\b`-bound regex matching can't see them. Multi-word intent is captured by repeated single-word matches (e.g., "beat estimates" → scored via "beat" alone = +1, the same as we'd want for the phrase).
- Confidence: article count × |net score| / max expected score → clamped [0, 1]
- Cache storage: in-memory Map with TTL entries — no disk cache per NewsAPI ToS; accepts loss on server restart
- Cache TTL: 30 minutes per ticker (configurable via `NEWS_CACHE_TTL_MS`)
- Daily budget: counter reset at UTC midnight; enforced at 95/100 NewsAPI ceiling; at threshold returns `{signal: 'unavailable', reason: 'quota_exhausted'}`
- Missing `NEWSAPI_KEY`: logged warning on startup + fail-soft with `{signal: 'unavailable', reason: 'api_key_missing'}` (SIG-07, P-NW-6)
- Every signal response includes `disclaimer` field with non-advisory wording (P-NW-7, preps SIG-05 banner in Phase 8)
- **Test-helper production guard (W-6 revision):** `__testSetBudget(n)` and `__testResetCache()` are gated by `NODE_ENV`. They throw `Error('... test helper not available in production (NODE_ENV=...)')` when `NODE_ENV` is anything other than `'test'` or `'development'`. This prevents production state corruption in the (unlikely) event a caller imports and invokes them. Unit tests explicitly set/unset NODE_ENV to verify both allowed and blocked paths.

### Route Split & Infrastructure
- Router file structure: new `src/routes/` directory with per-resource files (`health.js`, `quotes.js`, `reports.js`, `portfolios.js`, `watchlists.js`, `personas.js`, `forecast.js`, `signals.js`) + `src/routes/index.js` mounter
- The current `src/routes/api.js` is **explicitly deleted via `rm src/routes/api.js`** (B-1 revision — was previously implicit). Verification: `test ! -f src/routes/api.js` passes. `server.js` import path changes from `./src/routes/api.js` to `./src/routes/index.js`.
- `parseOrThrow` helper extracted to `src/routes/helpers.js` — shared by all route files
- INF-02 (route split) is the FIRST plan of Phase 7 — prerequisite for any new endpoint landing
- Env validation: extend existing `src/config/env.js` (from Phase 1) with `NEWSAPI_KEY` (optional, graceful degrade), `SIMULATION_RUNS` (default 1000, max 2000 per W-4), `NEWS_CACHE_TTL_MS` (default 1800000), `NEWS_DAILY_LIMIT` (default 95), **`HISTORICAL_CACHE_TTL_MS`** (default 86400000 — renamed from `FORECAST_CACHE_TTL_MS` per B-5)
- Per-route rate limiters: `newsLimiter` (10/min on /api/signals/*), `forecastLimiter` (20/min on /api/forecast/*) — added to `src/middleware/rateLimiter.js`
- Node engine bump: `package.json` engines → `"node": "^20.19 || >=22.12"`
- **Wave sequencing (B-6 revision):** 07-01 runs in wave 1 (no deps). 07-02 runs in wave 2 (depends_on=[07-01]). 07-03 runs in **wave 3** (depends_on=[07-01, 07-02]) — NOT wave 2 — because 07-02 and 07-03 BOTH edit `src/routes/index.js`. Running them concurrently would produce a merge race. Wave 3 sequencing ensures 07-03 sees 07-02's forecast mount in the file before adding the signals mount.
- **test:unit coordination (W-1 revision):** Plan 07-01 declares the FINAL `test:unit` script with all eight new Phase-7 test files (env, rateLimiter, historicalCache, forecastSchema, forecastService, newsService, signalsSchema, signalService). Plans 07-02 and 07-03 create files matching those paths but do NOT modify package.json. This prevents three separate plans from each re-editing the same script line.

### Testing Strategy
- `tests/forecastService.test.mjs` — seeded runs assert deterministic P10/P50/P90 snapshots; unit tests for GBM helpers, bootstrap sampler, percentile extraction. **Includes an explicit fat-tails assertion (W-9 revision)** with deterministic seed=42 that verifies `p10` on a crash-day-laced historical series lies below what a Gaussian model with matching mean/sd would predict.
- `tests/newsService.test.mjs` — stubbed global `fetch` (Node 18+) returning fixture JSON; asserts cache TTL, budget counter, fail-soft paths; zero real NewsAPI calls. **Includes tests that set NODE_ENV=production and assert `__testSetBudget`/`__testResetCache` throw (W-6).**
- `tests/signalService.test.mjs` — keyword scoring, threshold classification, article count confidence. **Includes an invariant test that iterates POSITIVE_KEYWORDS and NEGATIVE_KEYWORDS and asserts none contain whitespace (W-7).**
- Route split regression: existing v1.0/v1.1 Playwright E2E must pass after split (no new assertions needed — regression guard)
- Smoke-test round-trip (B-2 revision) includes POST+PUT+DELETE for BOTH `/api/portfolios` and `/api/watchlists` to confirm no shape regression after the route split — previously only GET was smoke-tested on watchlists.
- `tests/signals.spec.mjs` Playwright E2E — asserts endpoint shape (keys, types), disclaimer presence, fail-soft without NEWSAPI_KEY set
- `tests/forecast.spec.mjs` Playwright E2E — asserts startValue=1 (B-4), retail forecast has diverging P10/P90 (W-5 non-flat), runs=3000 returns 422 (W-4 ceiling)

### Claude's Discretion
- Exact keyword lists for sentiment (positive/negative) — use reasonable finance-adjacent vocabulary, document in code. **Constraint from W-7:** must be single-word tokens only.
- Exact threshold values for bullish/neutral/bearish (≥+2 / ≤−2 is a starting point, tune during implementation)
- Exact directory structure inside `src/routes/` (alphabetical vs logical grouping)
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
- **Forecast-result caching (B-5 revision — explicitly deferred, NOT shipped in Phase 7):** Caching the output of `runMonteCarlo()` (the bands + successRate envelope) keyed by `(portfolioId|personaId, horizon, seed, runs, holdings-hash)`. Currently every `/api/forecast/*` request runs a fresh MC simulation — acceptable given the forecastLimiter (20/min) and 2000 runs ceiling. If real usage shows CPU strain, introduce a short-TTL LRU in Phase 8+ with a dedicated env var (e.g., `FORECAST_RESULT_CACHE_TTL_MS`). NOTE: This is why the env var controlling historical-data caching was renamed to `HISTORICAL_CACHE_TTL_MS` — to avoid name collision with a future forecast-result cache TTL.

</deferred>

<revisions_applied>
## Revision History — Iteration 1 (2026-04-18)

Checker found 6 blockers + 9 warnings. The following fixes were applied:

**Blockers:**
- **B-1** — 07-01 Task 2 now includes an explicit `rm src/routes/api.js` step + `test ! -f src/routes/api.js` verification. Plan frontmatter lists `files_deleted: [src/routes/api.js]`.
- **B-2** — 07-01 Task 2 smoke test extended to include POST+PUT+DELETE round-trips for `/api/watchlists` AND `/api/portfolios` (previously watchlist PUT/DELETE were not smoke-tested).
- **B-3** — 07-02 Task 3 and 07-03 Task 3 now declare `tdd="true"` with `<behavior>` blocks (consistent with Task 1/2 patterns since they write test files).
- **B-4** — `computeStartValue()` removed from 07-02 Task 3. Forecasts now run NORMALIZED with `startValue: 1`. Frontend multiplies bands by `persona.capital` (exposed in response) for display. Documented here and in 07-02 and in forecast.js docstring.
- **B-5** — Env var `FORECAST_CACHE_TTL_MS` renamed to `HISTORICAL_CACHE_TTL_MS` across 07-01 env.js, env.test.mjs, and all 07-02 usages. Forecast-result caching explicitly deferred — see Deferred Ideas.
- **B-6** — 07-03 moved from wave 2 → wave 3 with `depends_on: [07-01, 07-02]`. Prevents race on `src/routes/index.js` which both 07-02 and 07-03 edit. ROADMAP.md updated accordingly.

**Warnings addressed:**
- **W-1** — 07-01 declares the FINAL `test:unit` script listing all 8 Phase-7 test files (env, rateLimiter, historicalCache, forecastSchema, forecastService, newsService, signalsSchema, signalService). 07-02 and 07-03 no longer modify package.json.
- **W-4** — `SIMULATION_RUNS` max lowered from 10000 to 2000 in both env.js (07-01) and forecastQuerySchema (07-02). E2E test asserts runs=3000 returns 422.
- **W-5** — `runForecastFor(persona)` falls back to `holdingsFromDeployConfig()` when `PRESET_HOLDINGS[persona.id]` is all-CASH (retail) or undefined (custom). E2E test asserts retail forecast has non-flat P10/P90 bands.
- **W-6** — `__testSetBudget` and `__testResetCache` now gate on `NODE_ENV !== 'test' && NODE_ENV !== 'development'` — throw in production. Unit tests assert both allowed and blocked paths.
- **W-7** — POSITIVE_KEYWORDS and NEGATIVE_KEYWORDS contain only single-word tokens (no whitespace). Invariant test iterates lists and asserts `/\s/.test(kw)` is false for all entries.
- **W-9** — 07-02 Task 2 includes an explicit fat-tails assertion: a deterministic-seeded (seed=42) simulation on a crash-day-laced historical series verifies `p10` lies below the Gaussian 1σ lower bound — confirming bootstrap preserves kurtosis the way Gaussian sampling would not.

</revisions_applied>
</content>
</invoke>