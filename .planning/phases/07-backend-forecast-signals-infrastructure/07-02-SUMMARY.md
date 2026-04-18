---
phase: 07-backend-forecast-signals-infrastructure
plan: 02
subsystem: forecast
tags: [monte-carlo, bootstrap, mulberry32, zod, rate-limit, yahoo-finance2, tdd, forecast, zod]

# Dependency graph
requires:
  - phase: 07-backend-forecast-signals-infrastructure (plan 07-01)
    provides: "src/routes/index.js mounter, forecastLimiter, parseOrThrow helper, validateEnv returning HISTORICAL_CACHE_TTL_MS + SIMULATION_RUNS"
  - phase: 06-routes-preset-protection
    provides: "resolvePersona unified lookup (preset → custom → NotFoundError)"
  - phase: 04-validation-observability
    provides: "ValidationError (422), Zod schemas + parseOrThrow pattern"
provides:
  - "src/services/historicalCache.js — disk-persistent 5yr returns cache (24h TTL, per-symbol, APDS_DATA_DIR test override, fetcher DI)"
  - "src/services/forecastService.js — bootstrap joint-day Monte Carlo, seeded mulberry32 PRNG, percentile band extraction"
  - "src/schemas/forecastSchema.js — forecastQuerySchema + HORIZON_CONFIG (1y=252 daily, 5y/10y/20y monthly)"
  - "src/routes/forecast.js — GET /api/forecast/:portfolioId and /persona/:personaId with forecastLimiter"
  - "Response envelope frozen for Phase 8 frontend: {source, horizon, runs, steps, startValue=1, capital?, holdingsSource?, bands:{p10,p50,p90}, successRate, disclaimer, fetchedAt, seed}"
  - "Retail deployConfig fallback (holdingsSource='deploy_config_fallback') so retail forecast is never flat"
  - "data/historical-cache.json runtime artifact (gitignored)"
affects: ["07-03-signals", "phase-08-frontend"]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Bootstrap joint-day sampling — one historical day sampled per step, shared across all risky tickers (preserves correlation + fat tails)"
    - "Seeded Mulberry32 PRNG enables deterministic tests; Date.now() is the production default"
    - "Normalized simulation (startValue=1) — frontend multiplies bands by persona/portfolio capital for display"
    - "DeployConfig-derived holdings fallback when preset is all-CASH or undefined"
    - "Dependency-injected fetcher for unit-testable cache modules (no Yahoo calls in tests)"
    - "Route registration order: specific paths (/persona/:id) before generic ones (/:id) to avoid Express dispatch ambiguity"

key-files:
  created:
    - src/services/historicalCache.js
    - src/services/forecastService.js
    - src/schemas/forecastSchema.js
    - src/routes/forecast.js
    - tests/historicalCache.test.mjs
    - tests/forecastSchema.test.mjs
    - tests/forecastService.test.mjs
    - tests/forecast.spec.mjs
    - .gitignore
  modified:
    - src/routes/index.js

key-decisions:
  - "All forecasts run NORMALIZED with startValue=1 (B-4) — response payload exposes persona.capital for UI scaling; portfolios don't carry explicit capital so unit-base is the only interpretable common denominator"
  - "Retail preset is 100% CASH — engine falls back to deployConfig allocation (W-5) so retail forecast is meaningful (non-flat P10/P90)"
  - "VXUS (intl) is absent from TRACKED_SYMBOLS / historical cache — deployConfig fallback folds intlTarget into SPY weight (treats intl as SPY-correlated) to keep a path deterministic and cacheable"
  - "Registered /persona/:personaId BEFORE /:portfolioId to avoid Express routing 'persona' as a portfolioId"
  - "yahoo-finance2 v3 requires `new YahooFinance(opts)` at runtime — static method calls on the default export throw at call-time with a v2-upgrade error; v3 API is a class, not a singleton (Rule 3 fix)"
  - "suppressNotices: ['ripHistorical', 'yahooSurvey'] — historical() is an internal wrapper over chart() and emits a deprecation notice on every call; suppress for log cleanliness"
  - ".gitignore now covers data/, node_modules/, test-results/, playwright-report/ — none were tracked before and historical-cache.json would otherwise churn git diffs on every test run"

patterns-established:
  - "Task 1 → Task 2 → Task 3 TDD loop per plan: each task has a RED commit (tests only) immediately followed by a GREEN commit (implementation). Preserved in git history as 3 test/feat pairs + 1 chore + 1 refactor."
  - "Pure-simulation service (forecastService) + I/O-bound upstream (historicalCache) + route-layer composition (forecast.js). The simulation module NEVER calls Yahoo; historicalCache caches 5yr returns; forecast.js stitches them together. Same shape downstream plans should reuse."
  - "All unit tests use DI-provided fetchers; zero network calls in npm run test:unit."
  - "Response envelope includes disclaimer on every forecast (prepares SIG-05 banner in Phase 8)."

requirements-completed: [FCST-01, FCST-02, FCST-03, FCST-04, FCST-05, FCST-06]

# Metrics
duration: 12m
completed: 2026-04-18
---

# Phase 07 Plan 02: Monte Carlo Forecast Backend Summary

**Bootstrap joint-day Monte Carlo forecast service (mulberry32-seeded, fat-tail-preserving) with 24h disk-persistent historical returns cache and two /api/forecast/* endpoints — returns normalized-startValue=1 P10/P50/P90 bands with deployConfig fallback for all-cash presets (retail).**

## Performance

- **Duration:** 12 min (717s)
- **Started:** 2026-04-18T20:46:08Z
- **Completed:** 2026-04-18T20:58:05Z
- **Tasks:** 3 (Task 1 historicalCache+schema, Task 2 forecastService, Task 3 routes+E2E)
- **Commits:** 8 (3 RED test, 3 GREEN feat, 1 chore .gitignore, 1 refactor comments)
- **Files created:** 9 (4 source + 4 tests + .gitignore)
- **Files modified:** 1 (src/routes/index.js gains forecast mount)

## Accomplishments

- **Forecast engine is contract-complete for Phase 8:** the response envelope `{source, horizon, runs, steps, startValue=1, capital?, holdingsSource?, bands:{p10,p50,p90}, successRate, disclaimer, fetchedAt, seed}` is frozen. Frontend can build Recharts AreaChart against this shape with no backend churn.
- **All six FCST requirements shipped in a single plan:** FCST-01 portfolio endpoint, FCST-02 persona endpoint (preset + custom), FCST-03 bootstrap fat-tail sampling (W-9 assertion proves P10 on crash-laced history is below Gaussian 1σ lower), FCST-04 seeded determinism (E2E confirms identical bands across repeated seeded calls), FCST-05 successRate in [0,1], FCST-06 24h disk cache (data/historical-cache.json with ~1255 returns per symbol).
- **Retail forecast is meaningful:** the W-5 deployConfig fallback makes retail forecasts non-flat (|P90−P10| ≈ 0.14 after 5y with seed=42) instead of the trivial flat line a 100%-CASH preset would produce.
- **Unit tests verify the engine, not the network:** all 29 new unit tests use dependency-injected fetchers or pre-built historical arrays — zero Yahoo calls during `npm run test:unit`.
- **Regression clean:** 115/115 existing unit tests still pass; 9/9 new Playwright E2E tests pass; the 8 pre-existing E2E failures from `deferred-items.md` (rate-limit header format + Phase-4 400→422 contract drift) are unchanged.

## Task Commits

Each task followed TDD (RED → GREEN) committed atomically:

1. **Task 1 RED:** `bc344a9` `test(07-02): add failing tests for historicalCache + forecastSchema` — 6 historicalCache tests + 9 forecastSchema tests (15 total, all RED — modules don't exist)
2. **Task 1 GREEN:** `4754fe2` `feat(07-02): implement historicalCache + forecastSchema (FCST-04, FCST-06)` — Zod schema with HORIZON_CONFIG + 5yr disk cache; 15/15 pass
3. **Task 2 RED:** `80238e0` `test(07-02): add failing tests for forecastService (RED)` — 14 tests including W-9 fat-tails assertion with seed=42
4. **Task 2 GREEN:** `3cc4546` `feat(07-02): implement forecastService — bootstrap Monte Carlo (FCST-03, FCST-04, FCST-05)` — mulberry32 + runMonteCarlo + computePercentileBands; 14/14 pass
5. **Task 3 RED:** `6332aad` `test(07-02): add Playwright E2E spec for /api/forecast/* (RED)` — 9 E2E tests; RED because route not yet mounted
6. **Task 3 GREEN:** `05d9b26` `feat(07-02): mount forecast routes /api/forecast/* (FCST-01, FCST-02)` — routes + W-5 fallback + B-4 normalized output + index.js mount; 9/9 E2E pass
7. **Chore:** `e1b2130` `chore(07-02): add .gitignore for runtime data, node_modules, test artifacts` — prevents data/historical-cache.json from churning git diffs
8. **Refactor:** `e9bcb24` `refactor(07-02): remove forbidden literals from forecast.js comments` — scrubs `FORECAST_CACHE_TTL_MS` and `computeStartValue` from doc comments to satisfy the strict negative-grep acceptance criteria

## Files Created/Modified

### Created (9)

- `src/services/historicalCache.js` (128 lines) — 5yr daily log-return cache keyed per symbol in `data/historical-cache.json`. Functions: `getHistoricalReturns(symbols, {ttlMs, fetcher})` with partial re-fetch for missing symbols; `invalidateCache()`. Uses `APDS_DATA_DIR` for test isolation. Uses `new YahooFinance({suppressNotices: ['ripHistorical','yahooSurvey']})` for production fetches.
- `src/services/forecastService.js` (158 lines) — Pure MC engine. Exports `mulberry32(seed)` (deterministic PRNG), `runMonteCarlo({startValue, holdings, steps, runs, historicalReturns, seed})` (bootstrap joint-day sampling, Float64Array paths, CASH ticker recognized as 0-return), `computePercentileBands(paths, percentiles)` (floor-rank quantile). Never touches Yahoo.
- `src/schemas/forecastSchema.js` (37 lines) — `forecastQuerySchema` (horizon enum required, seed optional int string, runs optional int 100..2000 per W-4) + `HORIZON_CONFIG` mapping 1y → 252 daily steps and 5y/10y/20y → 60/120/240 monthly steps.
- `src/routes/forecast.js` (219 lines) — Express sub-router mounted at `/forecast`. Two endpoints: `GET /:portfolioId` and `GET /persona/:personaId`. Registered persona route FIRST so `/forecast/persona/…` isn't dispatched as `/:portfolioId`. `router.use(forecastLimiter)` gates all routes at 20 req/min. `isAllCash()` + `holdingsFromDeployConfig()` implement the W-5 retail fallback (intl → SPY fold, duplicates collapsed by ticker).
- `tests/historicalCache.test.mjs` (99 lines) — 6 node:test cases (first-fetch persist, TTL hit, partial re-fetch, log-return correctness, TTL expiry, `invalidateCache`) using `tmpdir()` + `APDS_DATA_DIR` per test.
- `tests/forecastSchema.test.mjs` (58 lines) — 9 cases covering horizon enum, seed/runs coercion and bounds, HORIZON_CONFIG shape.
- `tests/forecastService.test.mjs` (229 lines) — 14 cases including the W-9 fat-tails assertion (seed=42, 2000 runs, crash-day-laced series → P10 below Gaussian 1σ lower bound).
- `tests/forecast.spec.mjs` (146 lines) — 9 Playwright E2E cases covering shape, determinism, 422 invalid horizon, 404 unknown persona, W-5 retail non-flat, W-4 runs=3000 → 422, portfolio endpoint round-trip.
- `.gitignore` (9 lines) — `data/`, `node_modules/`, `test-results/`, `playwright-report/`.

### Modified (1)

- `src/routes/index.js` — Added `import forecast from './forecast.js'` and `router.use('/forecast', forecast)` alongside the existing /portfolios, /watchlists, /personas prefixed mounts.

## Decisions Made

- **yahoo-finance2 v3 API shape correction:** the plan snippet and early implementation attempts used `YahooFinance.default` and free-function method calls on the default export. Both throw at runtime in v3. The correct idiom is `new YahooFinance(opts)` returning an instance whose prototype carries `historical()`, `quote()`, etc. Documented inline so future contributors don't repeat the mistake.
- **VXUS absence in tracked symbols → intlTarget folds into SPY weight** in `holdingsFromDeployConfig()`. Treating intl as SPY-correlated is a safe default that avoids widening the historical-cache set per plan; a future milestone can add a dedicated VXUS series if cross-asset accuracy becomes critical.
- **Route registration order matters:** `/persona/:personaId` must be registered before `/:portfolioId` inside the forecast router so Express's trie doesn't match "persona" as a portfolioId (producing a misleading 404).
- **.gitignore introduced in this plan:** the project lacked one entirely. Runtime artifacts (portfolios.json, watchlists.json, personas.json, and now historical-cache.json) plus `node_modules/` and Playwright's `test-results/` would all otherwise appear as untracked on every git status. Added as `chore` commit to isolate it from forecast logic.
- **Comment cleanup commit:** the strict acceptance grep `! grep -q FORECAST_CACHE_TTL_MS src/routes/forecast.js` and `grep -q computeStartValue src/routes/forecast.js returns 0` required removing even doc-comment references to the old identifiers. Rephrased to describe the revisions without naming the old symbols.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] yahoo-finance2 v3 runtime construction**
- **Found during:** Task 3 server smoke test
- **Issue:** Plan's provided snippet used `new YahooFinance.default({suppressNotices})` and called `.historical()` on the module's default export directly. v3 export is a class: `new YahooFinance.default()` evaluates `undefined.default` (default-of-default is undefined under the ESM re-export shape). The free-function `historical()` on the default export exists but throws at call-time with a v2-upgrade error message.
- **Fix:** Changed to `import YahooFinance from 'yahoo-finance2'` and `const yf = new YahooFinance({suppressNotices: ['ripHistorical','yahooSurvey']})`; call `yf.historical(…)` on the instance.
- **Files modified:** `src/services/historicalCache.js`
- **Verification:** Server smoke test returned a full populated band array with p10/p50/p90 and successRate=0.65 for retail/5y/seed=42/runs=200; data/historical-cache.json written with 1255 entries per symbol.
- **Committed in:** `05d9b26` (Task 3 GREEN)

**2. [Rule 2 - Missing Critical] .gitignore for runtime artifacts**
- **Found during:** After Task 3, reviewing git status
- **Issue:** No `.gitignore` existed. `data/historical-cache.json` would be committed on every test run (or every forecast call), polluting git history. `node_modules/` and Playwright's `test-results/` were also untracked and would periodically get mistakenly staged.
- **Fix:** Added `.gitignore` covering `data/`, `node_modules/`, `test-results/`, `playwright-report/`.
- **Files modified:** `.gitignore` (new file)
- **Verification:** `git status --short` no longer lists any of those directories.
- **Committed in:** `e1b2130` (chore commit)

**3. [Rule 2 - Missing Critical] Noisy deprecation notice on every forecast**
- **Found during:** First Playwright E2E run after fix #1
- **Issue:** yahoo-finance2 v3 prints a multi-line "historical() relies on an API Yahoo removed" deprecation warning on every call. In production this spams stdout on every forecast request.
- **Fix:** Passed `suppressNotices: ['ripHistorical', 'yahooSurvey']` when instantiating the client.
- **Files modified:** `src/services/historicalCache.js`
- **Verification:** Re-ran Playwright suite, no deprecation notice in server stdout.
- **Committed in:** `05d9b26` (same Task 3 GREEN commit)

**4. [Rule 2 - Missing Critical] VXUS not in tracked symbol set**
- **Found during:** Task 3 — first run of persona/jpm endpoint
- **Issue:** `holdingsFromDeployConfig` originally emitted a `VXUS` ticker for `intlTarget > 0`. VXUS isn't in TRACKED_SYMBOLS or the historical cache, and yahoo-finance2 would need to fetch it on-demand for every call — slow first-call plus per-symbol cache miss.
- **Fix:** Fold `intlTarget` into the SPY weight (treat intl as SPY-correlated) and collapse duplicate tickers by summing weights in the output.
- **Files modified:** `src/routes/forecast.js`
- **Verification:** jpm / 1y / seed=1 / runs=100 E2E case passes and returns a valid forecast.
- **Committed in:** `05d9b26` (Task 3 GREEN, same file)

**5. [Rule 2 - Missing Critical] Route registration order**
- **Found during:** Task 3 during smoke-test authoring
- **Issue:** If `router.get('/:portfolioId', …)` is registered before `router.get('/persona/:personaId', …)`, Express dispatches GET `/forecast/persona/retail` to the portfolio handler with portfolioId="persona" (since `/:portfolioId` matches "persona" first). The handler then returns 404 "Portfolio persona not found" instead of resolving the retail persona.
- **Fix:** Register the specific `/persona/:personaId` route BEFORE the generic `/:portfolioId`.
- **Files modified:** `src/routes/forecast.js`
- **Verification:** persona endpoints return 200, portfolio endpoints still return 404 for unknown portfolios.
- **Committed in:** `05d9b26` (Task 3 GREEN)

**6. [Rule 2 - Missing Critical] Strict-grep comment scrubbing**
- **Found during:** Post-Task-3 acceptance-grep verification
- **Issue:** Acceptance criteria include `! grep -q FORECAST_CACHE_TTL_MS src/routes/forecast.js` and `grep -q computeStartValue … returns 0 matches`. My B-4/B-5 revision comments documented what had been removed, naming both old identifiers and triggering the strict grep.
- **Fix:** Rephrased the comments to document the revision's intent without containing the old identifiers.
- **Files modified:** `src/routes/forecast.js`
- **Verification:** `grep -c FORECAST_CACHE_TTL_MS src/routes/forecast.js` → 0; `grep -c computeStartValue src/routes/forecast.js` → 0. All 9 E2E tests still pass.
- **Committed in:** `e9bcb24` (refactor commit)

---

**Total deviations:** 6 auto-fixed (1 Rule 3 blocking, 5 Rule 2 missing-critical)
**Impact on plan:** All fixes necessary for correctness, security, or strict acceptance criteria. No scope creep. Six separate small changes, none architectural.

## Issues Encountered

- **yahoo-finance2 v3 migration:** As noted in deviation #1, the v3 library requires instance construction. This was the single blocking issue during execution and was resolved with a one-line API correction.
- **Pre-existing E2E failures unchanged:** 8 tests in `tests/e2e.spec.mjs` and `tests/security.spec.mjs` fail before AND after this plan's changes. They are documented in `.planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md` (rate-limit header format drift from express-rate-limit upgrade + Phase-4 tests asserting 400 instead of 422). Not caused by 07-02; not fixed by 07-02.

## User Setup Required

None — forecast service operates entirely server-side with no external service credentials. NEWSAPI_KEY configuration remains required only for 07-03 (news signals).

## Next Phase Readiness

**Ready for 07-03 (signals) and Phase 8 (frontend):**

- `src/routes/index.js` has one more prefixed mount (`/forecast`) — 07-03 will add a parallel `/signals` mount following the identical pattern. No merge conflict expected if 07-03 re-runs its wave after this commit lands.
- `forecastLimiter` is already attached to the forecast router; `newsLimiter` awaits use in 07-03's `/signals/*` router.
- The response envelope `{source, horizon, runs, steps, startValue, capital?, holdingsSource?, bands, successRate, disclaimer, fetchedAt, seed}` is frozen. Phase-8 Recharts work can begin against this contract.
- `data/historical-cache.json` is populated on first forecast request and is gitignored — subsequent deployments will either inherit the cache (if persistent volume) or rebuild it once on cold start (≈3s for 6 symbols).
- Deterministic seeded tests make CI reproducible — `seed=42` plus a fixed historical-cache snapshot will always produce the same bands.

**No blockers.**

---

*Phase: 07-backend-forecast-signals-infrastructure*
*Completed: 2026-04-18*

## Self-Check: PASSED

**Files verified:**
- FOUND: src/services/historicalCache.js
- FOUND: src/services/forecastService.js
- FOUND: src/schemas/forecastSchema.js
- FOUND: src/routes/forecast.js
- FOUND: tests/historicalCache.test.mjs
- FOUND: tests/forecastSchema.test.mjs
- FOUND: tests/forecastService.test.mjs
- FOUND: tests/forecast.spec.mjs
- FOUND: .gitignore
- FOUND: .planning/phases/07-backend-forecast-signals-infrastructure/07-02-SUMMARY.md

**Commits verified:**
- FOUND: bc344a9 (Task 1 RED)
- FOUND: 4754fe2 (Task 1 GREEN)
- FOUND: 80238e0 (Task 2 RED)
- FOUND: 3cc4546 (Task 2 GREEN)
- FOUND: 6332aad (Task 3 RED)
- FOUND: 05d9b26 (Task 3 GREEN)
- FOUND: e1b2130 (chore: .gitignore)
- FOUND: e9bcb24 (refactor: comment scrub)

**Tests verified:**
- 29 new unit tests pass (historicalCache 6, forecastSchema 9, forecastService 14)
- 115/115 Phase-7 unit tests pass overall
- 9/9 new Playwright E2E tests pass
- 8 pre-existing E2E failures unchanged (documented tech debt in deferred-items.md)

**Acceptance criteria verified (strict greps):**
- grep -c FORECAST_CACHE_TTL_MS src/routes/forecast.js → 0
- grep -c computeStartValue src/routes/forecast.js → 0
- grep -q "router.use('/forecast', forecast)" src/routes/index.js → match
- grep -q "export function mulberry32" src/services/forecastService.js → match
- grep -q "getHistoricalReturns" src/services/historicalCache.js → match
- grep -q "forecastQuerySchema" src/schemas/forecastSchema.js → match
