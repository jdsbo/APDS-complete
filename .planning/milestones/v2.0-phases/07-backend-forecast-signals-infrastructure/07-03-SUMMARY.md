---
phase: 07-backend-forecast-signals-infrastructure
plan: 03
subsystem: signals
tags: [newsapi, keyword-sentiment, cache-ttl, budget-counter, fail-soft, zod, rate-limit, tdd, disclaimer]

# Dependency graph
requires:
  - phase: 07-backend-forecast-signals-infrastructure (plan 07-01)
    provides: "src/routes/index.js mounter, newsLimiter (10/min), parseOrThrow helper, validateEnv returning NEWSAPI_KEY + NEWS_CACHE_TTL_MS + NEWS_DAILY_LIMIT"
  - phase: 07-backend-forecast-signals-infrastructure (plan 07-02)
    provides: "src/routes/index.js with forecast mount (preserved in B-6 wave-3 sequencing)"
  - phase: 04-validation-observability
    provides: "ValidationError (422), Zod schemas + parseOrThrow pattern"
provides:
  - "src/services/newsService.js — native-fetch NewsAPI.org integration with per-ticker in-memory TTL cache (30min default) + UTC-daily budget counter (95/100 ceiling) + fail-soft envelopes for missing-key, quota, upstream-error"
  - "src/services/signalService.js — keyword sentiment classification (POSITIVE/NEGATIVE single-word lists per W-7) composing news articles into {signal, confidence, rationale, articles} envelopes"
  - "src/schemas/signalsSchema.js — tickerParamSchema with uppercase normalization"
  - "src/routes/signals.js — GET /api/signals (aggregate across TRACKED_SYMBOLS) + GET /api/signals/:ticker (single detail) with newsLimiter (10/min)"
  - "Response envelope frozen for Phase 8 frontend: {ticker, signal∈{bullish,bearish,neutral,unavailable}, confidence∈[0,1], rationale, articles (top 5), disclaimer, fetchedAt, stale, reason?, netScore, articleCount}"
  - "DISCLAIMER export — 'Not investment advice. Consult a licensed financial advisor...' — carried on every response (P-NW-7, preps SIG-05 banner)"
  - "W-6 production guard: __testSetBudget / __testResetCache throw unless NODE_ENV is 'test' or 'development'"
  - "COMPANY_NAMES map in constants.js — ticker → human name for NewsAPI query disambiguation"
affects: ["phase-08-frontend (signals panel + detail pages)"]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Native fetch (no newsapi npm package) with X-Api-Key header auth"
    - "In-memory Map cache with per-ticker TTL — mirrors marketData.js pattern (no disk cache per NewsAPI ToS)"
    - "UTC-midnight-resetting daily budget counter — fail-soft at 95/100 before the 100/day NewsAPI ceiling"
    - "Fail-soft pattern: operational failures (missing key, quota exhausted, upstream error) return 200 with {available:false, reason:'...'} envelopes — NEVER 5xx"
    - "Stale-cache preference: if cache exists AND budget/upstream breaks, return stale cache with stale=true instead of empty"
    - "W-6 NODE_ENV production guard on test-helper exports — throws if misused in production"
    - "W-7 single-word-token keyword lists (no whitespace) — necessary because \\b-bound regex matching cannot cross word boundaries"
    - "Keyword scoring: whole-word case-insensitive matching with special-char escape"
    - "DI-friendly options: apiKey/cacheTtlMs/dailyLimit can be injected for unit tests"
    - "Route registration: router.use(newsLimiter) applies limiter globally within the sub-router"
    - "Dynamic import cache-bust pattern: `?sigt=X` busts outer module, but callers must explicitly reset shared inner-module state (newsService cache) since statically-imported dependencies are shared"

key-files:
  created:
    - src/services/newsService.js
    - src/services/signalService.js
    - src/schemas/signalsSchema.js
    - src/routes/signals.js
    - tests/newsService.test.mjs
    - tests/signalService.test.mjs
    - tests/signalsSchema.test.mjs
    - tests/signals.spec.mjs
  modified:
    - src/config/constants.js (added COMPANY_NAMES map)
    - src/routes/index.js (added signals import + /signals mount, preserving 07-02 forecast mount)

key-decisions:
  - "Native fetch over newsapi npm package — aligns with project convention (marketData.js calls yahoo-finance2 directly, no wrapper) and avoids adding a dep that's only a thin wrapper over fetch"
  - "Fail-soft is universal for operational failures — missing key / quota / upstream all return 200+{available:false, reason}. The Phase-8 UI can render the same 'signals temporarily unavailable' affordance for all three cases"
  - "Keyword dictionary stays short and finance-tuned — POSITIVE(32) + NEGATIVE(36) single-word tokens. Loughran-McDonald integration deferred to v2.1 per deferred ideas"
  - "DISCLAIMER is a single source of truth: exported from signalService.js, imported by signals.js route, attached to every envelope. Phase-8 frontend will display it as persistent banner (SIG-05) without needing to hardcode the copy"
  - "Sequential TRACKED_SYMBOLS iteration in getSignalsForAllTickers — not parallel Promise.all — to respect the daily budget counter: parallel fetches would race the `budget.used >= dailyLimit` check and potentially exceed it"
  - "Test cache-reset pattern: signalService statically imports newsService so the cache is shared across dynamically-imported signalService instances. Tests must explicitly call __testResetCache() on the canonical newsService module before each test that relies on a clean cache"
  - "B-6 wave-3 sequencing verified: 07-02's forecast mount is preserved in src/routes/index.js alongside the new signals mount — no index.js race"

patterns-established:
  - "Task 1 → Task 2 → Task 3 TDD loop: three RED commits immediately followed by three GREEN commits. Git history contains six atomic commits for this plan"
  - "Every sentiment-adjacent service exports both the raw primitive (POSITIVE_KEYWORDS, NEGATIVE_KEYWORDS, DISCLAIMER) and the composed functions (scoreSentiment, getSignalForTicker, etc.) — enables invariant tests on the primitives without re-importing the whole module"
  - "Test helpers are prefixed with `__test` AND guarded by NODE_ENV — visible intent + defensive runtime check"
  - "Signal response envelope is an extension of news response envelope: ticker/fetchedAt/stale are passed through, signal/confidence/rationale/articles/disclaimer are added — composition without tight coupling"

requirements-completed: [SIG-01, SIG-02, SIG-03, SIG-04, SIG-07]

# Metrics
duration: 12m
completed: 2026-04-18
---

# Phase 07 Plan 03: News Signals Backend Summary

**Native-fetch NewsAPI.org signals service with 30-min per-ticker cache, 95/100 daily budget counter, W-6-gated test helpers, W-7 single-word keyword sentiment scoring, and two /api/signals/* endpoints — every response carries a non-advisory disclaimer for Phase 8's SIG-05 banner.**

## Performance

- **Duration:** 12 min (774s)
- **Started:** 2026-04-18T21:04:05Z
- **Completed:** 2026-04-18T21:16:59Z
- **Tasks:** 3 (Task 1 newsService + signalsSchema + COMPANY_NAMES, Task 2 signalService, Task 3 routes + E2E)
- **Commits:** 6 (3 RED test + 3 GREEN feat)
- **Files created:** 8 (4 source + 4 tests)
- **Files modified:** 2 (src/config/constants.js, src/routes/index.js)

## Accomplishments

- **Signals backend is contract-complete for Phase 8:** the response envelope `{ticker, signal∈{bullish,bearish,neutral,unavailable}, confidence, rationale, articles, disclaimer, fetchedAt, stale, reason?, netScore, articleCount}` is frozen. Phase 8 Signals panel can render against this shape without backend churn.
- **All five SIG requirements shipped:** SIG-01 aggregate endpoint, SIG-02 detail endpoint with up to 5 top articles (sorted by |sentimentScore|), SIG-03 keyword sentiment via single-word POSITIVE/NEGATIVE lists + ±2 thresholds, SIG-04 30-min per-ticker TTL + 95/100 daily budget (resets at UTC midnight), SIG-07 missing-key fail-soft (`{available:false, reason:'api_key_missing'}`).
- **Fail-soft is universal and verified:** every operational failure (missing NEWSAPI_KEY, exhausted quota, upstream NewsAPI error) returns HTTP 200 with `{signal:'unavailable', reason:'…', disclaimer}`. Smoke test confirms: no NEWSAPI_KEY configured → `/api/signals` returns 8 envelopes, every one unavailable with `reason:'api_key_missing'`, status 200.
- **W-6 production guard is test-verified:** four dedicated tests confirm `__testSetBudget` and `__testResetCache` throw when `NODE_ENV=production` (or unset) and succeed when `NODE_ENV` is `'test'` or `'development'`.
- **W-7 single-word invariant is test-verified:** iteration over `POSITIVE_KEYWORDS` (32 entries) and `NEGATIVE_KEYWORDS` (36 entries) asserts `!/\s/.test(kw)` — no multi-word phrases can slip back in unnoticed.
- **Disclaimer is a single source of truth:** `DISCLAIMER` exported from `signalService.js`, imported by `signals.js` route, attached to every envelope (both single and aggregate). Phase-8 frontend will render it as persistent banner (SIG-05) without needing to hardcode the copy.
- **Regression clean:** 156/156 unit tests pass (41 new from this plan + 115 existing). 33/33 new+regression E2E tests pass (7 signals + 9 forecast regression + 26 personas regression). The 8 pre-existing E2E failures from `.planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md` (rate-limit header format + Phase-4 400→422 contract drift) are unchanged.
- **B-6 wave-3 sequencing verified:** `grep -c "router.use('/forecast'" src/routes/index.js` → 1, `grep -c "router.use('/signals'" src/routes/index.js` → 1. Both mounts present, forecast mount preserved.

## Task Commits

Each task followed TDD (RED → GREEN) committed atomically:

1. **Task 1 RED:** `aad93b6` `test(07-03): add failing tests for newsService + signalsSchema (RED)` — 15 newsService tests (including 4 W-6 guard tests) + 6 signalsSchema tests; schema file + constants COMPANY_NAMES also landed here (constants.js was untracked).
2. **Task 1 GREEN:** `07afbfe` `feat(07-03): implement newsService — NewsAPI fetch + cache + budget + W-6 guard` — native fetch + Map cache + UTC-reset budget + fail-soft envelopes + assertTestEnv guard; 21/21 tests pass.
3. **Task 2 RED:** `1c61510` `test(07-03): add failing tests for signalService (RED)` — 20 tests covering scoring / classification / W-7 invariant / getSignalForTicker with stubbed fetch.
4. **Task 2 GREEN:** `1977ead` `feat(07-03): implement signalService — keyword sentiment classifier (SIG-03, W-7)` — POSITIVE/NEGATIVE single-word lists + scoreSentiment + classifySignal + getSignalForTicker/getSignalsForAllTickers + top-5 article cap; 20/20 tests pass.
5. **Task 3 RED:** `b8d0d2c` `test(07-03): add Playwright E2E spec for /api/signals/* (RED)` — 7 E2E tests covering shape + fail-soft + ^VIX + 422 + disclaimer.
6. **Task 3 GREEN:** `38ed79b` `feat(07-03): mount signal routes /api/signals/* (SIG-01, SIG-02)` — router + newsLimiter + two handlers + index.js signals mount (preserving forecast mount); 7/7 E2E pass + 9/9 forecast regression + 26/26 personas regression.

## Files Created/Modified

### Created (8)

- `src/services/newsService.js` (246 lines) — NewsAPI.org client. Exports: `getNewsForTicker(ticker, {apiKey, cacheTtlMs, dailyLimit})` (always returns envelope, never throws for operational conditions), `getBudgetStatus()`, `resetBudget()`, `__testSetBudget(n)` (W-6 guarded), `__testResetCache()` (W-6 guarded). Calls `https://newsapi.org/v2/everything?q=${ticker} OR "${companyName}"&sortBy=publishedAt&language=en&pageSize=20` with `X-Api-Key` header. Budget counter auto-resets when UTC date rolls over. Stale-cache preference on budget/upstream failure.
- `src/services/signalService.js` (168 lines) — Keyword sentiment + classification. Exports: `POSITIVE_KEYWORDS` (32 single-word tokens), `NEGATIVE_KEYWORDS` (36 single-word tokens), `DISCLAIMER`, `scoreSentiment(text)`, `classifySignal(score)`, `getSignalForTicker(ticker, opts)`, `getSignalsForAllTickers(opts)`. Thresholds: ≥+2 → bullish, ≤−2 → bearish, else neutral. Confidence ∈ [0,1] = `min(1, magnitude/maxExpected × min(count,10)/10)`. Top 5 articles picked by `|sentimentScore|` descending.
- `src/schemas/signalsSchema.js` (13 lines) — `tickerParamSchema = z.object({ ticker: z.string().min(1).max(10).regex(/^\^?[A-Za-z0-9.\-]+$/).transform(s => s.toUpperCase()) })`. Accepts SPY, ^VIX, BRK.B; rejects spaces, empty.
- `src/routes/signals.js` (48 lines) — Express sub-router mounted at `/signals`. `router.use(newsLimiter)` applies 10/min limit to all routes. Two handlers: `GET /` returns `{signals, disclaimer, fetchedAt}`; `GET /:ticker` validates via `parseOrThrow(tickerParamSchema, req.params)` then returns `getSignalForTicker(ticker)` envelope.
- `tests/newsService.test.mjs` (173 lines) — 15 node:test cases: TTL cache hit/expire, missing-key fail-soft, quota exhaustion, query disambiguation URL check, X-Api-Key header check, per-ticker independence, envelope shape, budget increment, upstream error fail-soft, resetBudget, plus 4 W-6 guard cases (test/dev allowed, production/undefined throw).
- `tests/signalService.test.mjs` (162 lines) — 20 cases: 5 scoreSentiment (positive/negative/neutral/case/mixed-cancel), 7 classifySignal (threshold map + rationale), 2 W-7 single-word invariant tests, 6 getSignalForTicker integration tests with stubbed fetch.
- `tests/signalsSchema.test.mjs` (24 lines) — 6 cases: SPY/^VIX/BRK.B accept, lowercase-normalize, spaces/empty reject.
- `tests/signals.spec.mjs` (91 lines) — 7 Playwright E2E: aggregate shape + disclaimer, aggregate fail-soft reasons, detail shape + article fields + cap, lowercase-normalize, ^VIX path, 422 on space ticker, disclaimer presence.

### Modified (2)

- `src/config/constants.js` — Added `COMPANY_NAMES` map at end of file: SPY→'S&P 500 ETF', QQQ→'Nasdaq 100 ETF', ^VIX→'CBOE Volatility Index', HYG→'High Yield Corporate Bond ETF', GLD→'SPDR Gold Shares', TLT→'Long Treasury ETF', IWM→'Russell 2000 ETF', SHY→'Short Treasury ETF'.
- `src/routes/index.js` — Added `import signals from './signals.js'` and `router.use('/signals', signals)` below the existing `/forecast` mount. Mount count verified: forecast=1, signals=1.

## Decisions Made

- **Native fetch over `newsapi` npm package:** aligns with project convention (marketData.js uses yahoo-finance2 directly), keeps dependency surface small, and the `newsapi` package is a thin wrapper that would force us to learn a new API shape on top of the already-well-documented NewsAPI REST contract.
- **Sequential iteration in `getSignalsForAllTickers`:** NOT `Promise.all` — parallel fetches would race the budget counter check (`budget.used >= dailyLimit`) and potentially exceed the 95/100 ceiling in a single 8-ticker batch. Sequential guarantees monotonic budget consumption.
- **W-7 single-word invariant is test-asserted, not just code-review-asserted:** iteration over `POSITIVE_KEYWORDS` + `NEGATIVE_KEYWORDS` with `!/\s/.test(kw)` catches regressions where a well-meaning contributor adds "beat estimates" back in. The regex `\b beat estimates \b` would silently never match.
- **Stale-cache preference on upstream failure:** when NewsAPI returns 5xx or the budget is exhausted, we return the cached articles with `stale: true` instead of empty `[]`. Better UX (users see "slightly old news" instead of "no news") and consistent with the project's marketData.js pattern of preferring stale cache over fallback.
- **DISCLAIMER lives in signalService, not constants:** the disclaimer is tightly coupled to the signal contract (what we're disclaiming is the signal classification, not market data in general), so it belongs next to the signal logic, not in a config file.
- **Test `NODE_ENV` handling:** `beforeEach(() => process.env.NODE_ENV = 'test')` and `afterEach` restore. W-6 tests explicitly override to `production` to assert the throw path. Confirms the guard is both permissive (test/dev) and strict (prod/undefined).
- **Cache isolation across dynamic imports:** discovered during Task 2 that `signalService?sigt=X` imports share the canonically-imported `newsService` module's cache (static imports don't carry query strings). Fixed in test helper `freshSignalService` by calling `__testResetCache()` on the canonical newsService module before each cache-sensitive test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Inconsistent scoring-test assertion vs behavior spec**
- **Found during:** Task 2 GREEN run — `'Market crash triggers massive losses, growth fears mount'` scored -2, but the test snippet asserted `<= -3`.
- **Issue:** The plan's `<behavior>` clause (line 758) specifies `<= -2` for this sentence, while the example test-code snippet (line 784) asserted `<= -3`. These are inconsistent. The sentence contains 3 negative keywords (crash/losses/fears = -3) and 1 positive keyword (growth = +1) per the 07-CONTEXT positive-list which includes "growth". Net score = -2, matching the behavior contract.
- **Fix:** Adjusted the test assertion from `<= -3` to `<= -2`, aligning with the plan's `<behavior>` contract. Added comment explaining the discrepancy so future contributors understand why it isn't a tighter bound.
- **Files modified:** `tests/signalService.test.mjs`
- **Verification:** Test passes; behavior contract satisfied; "growth" remains in POSITIVE_KEYWORDS per 07-CONTEXT spec.
- **Committed in:** `1977ead` (Task 2 GREEN)

**2. [Rule 3 - Blocking] newsService cache leak between dynamically-imported signalService instances**
- **Found during:** Task 2 GREEN — two `getSignalForTicker` tests failed (`neutral on empty articles` returned `bullish`, cross-contamination between test 'a' and test 'd').
- **Issue:** The test helper `freshSignalService(bust)` used `await import(`../src/services/signalService.js?sigt=${bust}`)` to get a fresh module. However, `signalService.js` contains a **static** `import { getNewsForTicker } from './newsService.js'` — no query string. Node.js treats the same URL as the same module, so every `signalService?sigt=X` instance resolves to the SAME canonical `newsService` module, and therefore shares its in-memory `cache` Map. Test 'a' cached 3 bullish articles for SPY; test 'd' fetched SPY from the stub that returned empty but got the cached bullish result instead.
- **Fix:** In `freshSignalService`, explicitly import the canonical (non-query-string) newsService module and call `ns.__testResetCache()` before returning the signalService instance. This works because `__testResetCache` clears the single shared cache Map.
- **Files modified:** `tests/signalService.test.mjs`
- **Verification:** 20/20 signalService tests pass with no cross-test contamination.
- **Committed in:** `1977ead` (Task 2 GREEN, same commit as deviation 1)

**3. [Rule 3 - Blocking] Stale server blocked smoke test**
- **Found during:** Task 3 smoke test — curl requests returned HTML (SPA fallback) instead of JSON, and `/tmp/server.log` showed `EADDRINUSE` on port 5000.
- **Issue:** A previous server instance (from an earlier iteration) was still bound to port 5000, so the `npm start &` for the smoke test exited immediately. Curl hit the OLD server which did not have the new `/signals` mount, so Express's static SPA catch-all served the frontend HTML.
- **Fix:** `lsof -ti:5000 | xargs -r kill -9` before starting the server for smoke testing. Also ensured the bash script kills the server with `kill -9 $SERVER_PID` on exit to avoid leaving stragglers.
- **Files modified:** None (operational, not code).
- **Verification:** After kill+restart, all five smoke test assertions pass — /api/signals returns valid JSON, /api/signals/SPY returns valid envelope, /api/signals/%5EVIX normalizes, /api/signals/sp%20y returns 422, /api/forecast/persona/blackrock regression preserved.
- **Committed in:** Not a code change — documented here for operational awareness.

---

**Total deviations:** 2 code deviations (1 Rule 1 bug fix, 1 Rule 3 blocking test cache leak) + 1 operational deviation (stale server port).
**Impact on plan:** All fixes necessary for correctness. No scope creep. Both code deviations are test-infrastructure clarifications, not changes to production logic.

## Issues Encountered

- **ESM dynamic-import cache semantics:** discovered that `import('./module.js?query=X')` creates a fresh module instance in Node.js, but inner static imports WITHIN that module do NOT carry the query string. This is documented but easy to miss. Workaround: explicit state reset on the canonical (non-queried) module. Captured in the test-helper pattern and documented inline.
- **Plan text inconsistency between `<behavior>` and test snippet:** the plan's example test code said `<= -3` while the behavior contract said `<= -2`. Resolved in favor of the behavior contract (source of truth). Flagged in deviation #1 for the verifier to confirm.
- **Pre-existing E2E failures unchanged:** 8 tests in `tests/e2e.spec.mjs` and `tests/security.spec.mjs` fail before AND after this plan's changes — same as documented in 07-01-SUMMARY.md and 07-02-SUMMARY.md. These are Phase-4 400→422 contract drift and rate-limit header format drift. Not caused by 07-03; not fixed by 07-03.

## User Setup Required

**Optional: Configure NEWSAPI_KEY for live signals.** The service ships fail-soft — without a key, every signal returns `{signal: 'unavailable', reason: 'api_key_missing'}` with a valid disclaimer. To enable live signals:

1. Sign up for a free NewsAPI.org developer key at https://newsapi.org/register (100 requests/day tier is sufficient; the service enforces a 95/100 ceiling)
2. Add `NEWSAPI_KEY=your_key_here` to `.env` or export as environment variable
3. Restart the server
4. Verify: `curl http://localhost:5000/api/signals/SPY` should now return `signal: bullish|bearish|neutral` (not `unavailable`)

No key → valid UI experience ("signals temporarily unavailable"). Key configured → live news-driven signals. Phase 8 UI can rely on either state.

## Next Phase Readiness

**Ready for Phase 8 (frontend):**

- Signal endpoints are live at `/api/signals` and `/api/signals/:ticker` — Phase 8 React components can build signal panels, ticker detail pages, and the "Not investment advice" persistent banner (SIG-05) directly against these endpoints.
- DISCLAIMER copy is frozen as `'Not investment advice. Consult a licensed financial advisor before making investment decisions.'` — Phase 8 should render this verbatim (either via the `disclaimer` envelope field or by hardcoding, but the API delivers it so the UI need not duplicate).
- Rate-limiter (10 req/min on `/api/signals/*`) is already applied — Phase 8's polling code should respect this (e.g., refresh once every 5–10 minutes, not every second).
- Envelope shape `{ticker, signal, confidence, rationale, articles, disclaimer, fetchedAt, stale, reason?, netScore, articleCount}` is stable — Phase-8 Recharts + article cards + empty-state component can be built against this contract.
- Phase 7 is COMPLETE (3/3 plans). All 15 requirements (INF-01..04, FCST-01..06, SIG-01..04 + SIG-07) shipped.

**No blockers for Phase 8.**

---

*Phase: 07-backend-forecast-signals-infrastructure*
*Completed: 2026-04-18*

## Self-Check: PASSED

**Files verified:**
- FOUND: src/services/newsService.js
- FOUND: src/services/signalService.js
- FOUND: src/schemas/signalsSchema.js
- FOUND: src/routes/signals.js
- FOUND: tests/newsService.test.mjs
- FOUND: tests/signalService.test.mjs
- FOUND: tests/signalsSchema.test.mjs
- FOUND: tests/signals.spec.mjs
- FOUND: .planning/phases/07-backend-forecast-signals-infrastructure/07-03-SUMMARY.md

**Commits verified:**
- FOUND: aad93b6 (Task 1 RED — tests + constants + schema)
- FOUND: 07afbfe (Task 1 GREEN — newsService)
- FOUND: 1c61510 (Task 2 RED — signalService tests)
- FOUND: 1977ead (Task 2 GREEN — signalService)
- FOUND: b8d0d2c (Task 3 RED — E2E spec)
- FOUND: 38ed79b (Task 3 GREEN — routes + index mount)

**Tests verified:**
- 41 new unit tests pass (newsService 15, signalsSchema 6, signalService 20)
- 156/156 full unit suite passes (no regressions from 07-01/07-02)
- 7/7 new signals Playwright E2E pass
- 9/9 forecast E2E still pass (07-02 regression preserved)
- 26/26 personas E2E still pass (v1.1 regression preserved)
- 8 pre-existing E2E failures unchanged (documented tech debt in deferred-items.md)

**Acceptance criteria verified (strict greps):**
- grep -q "COMPANY_NAMES" src/config/constants.js → match
- grep -q "tickerParamSchema" src/schemas/signalsSchema.js → match
- grep -q "X-Api-Key" src/services/newsService.js → match
- grep -q "newsapi.org/v2/everything" src/services/newsService.js → match
- grep -q "NODE_ENV !== 'test'" src/services/newsService.js → match (W-6)
- grep -q "test helper not available in production" src/services/newsService.js → match (W-6)
- W-7 invariant (node loop): no whitespace in POSITIVE_KEYWORDS or NEGATIVE_KEYWORDS → PASS
- grep -c "router.use('/forecast'" src/routes/index.js → 1 (07-02 mount preserved)
- grep -c "router.use('/signals'" src/routes/index.js → 1 (07-03 mount added)
- grep -q "router.use(newsLimiter)" src/routes/signals.js → match
- grep -q "DISCLAIMER" src/routes/signals.js → match
