# Research Synthesis — v2.0 Smart Advisor

**Milestone:** v2.0 Smart Advisor (brownfield transformation of APDS)
**Synthesized:** 2026-04-18
**Source files:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md
**Overall confidence:** HIGH on stack/architecture/pitfalls; MEDIUM-HIGH on features (sentiment accuracy and wizard abandonment rates are empirically uncertain until shipped).

## Executive Summary

v2.0 Smart Advisor transforms APDS from a stress-monitoring dashboard into a **guided investment advisor** by layering four new capabilities — an onboarding wizard, Monte Carlo forecasting, news-driven signals, and a replacement React frontend — on top of the already-shipped v1.0 + v1.1 backend. The research converges on a clear verdict: **this is a brownfield integration problem, not a rewrite**. The existing persona store, market data cache, stress engine, Zod validation, pino logging, and JSON persistence are all load-bearing for v2.0 and must be reused as-is. The only UI layer being replaced is the pre-built SPA in `public/`; backend architecture is extended, not restructured.

The recommended stack is **React 19.2 + Vite 8** (frontend at `frontend/` sibling to `src/`), with **Recharts 3.8** for charts, **Zustand + TanStack Query + React Hook Form** as the state triad, **Monte Carlo as a ~100-line pure implementation** (no library), and **native fetch** replacing the abandoned `newsapi` npm package. Two non-obvious dependencies emerge: a **Node engine bump to ≥20.19** (Vite 8 peer requirement, not a silent break) and a **route-file split before feature additions** (existing `src/routes/api.js` is at 306 lines and would be unmaintainable after adding forecast/signals/news endpoints).

Three pitfalls dominate the risk landscape and must shape the phase structure: (1) the **NEWSAPI_KEY must never be `VITE_`-prefixed** — a single errant line in `.env` exposes the key permanently in every shipped bundle; (2) the **NewsAPI free tier is 100 requests/day total**, not per-user, so naive per-request fetches exhaust quota in minutes and require server-side caching with a scheduled refresh cadence; and (3) **Monte Carlo with Gaussian returns systematically understates tail risk by 30–50%** — the product claim of "accurate forecasting" fails on the first real correction unless bootstrap sampling from historical returns or a Student's t-distribution is used instead. A **"not investment advice" disclaimer** is a legal prerequisite for anything labeled "buy signal" under SEC §202(a)(11), and **cache-busting headers on `index.html`** are required so existing APDS users don't see broken pages for weeks after the new bundle ships.

The recommended decomposition is **two phases**: **Phase 7 (Backend)** delivers the route split, forecast service, news service, signal service, and validated env/rate-limiter changes — all pure, backend-only, with new endpoints but no user-visible output; **Phase 8 (Frontend)** delivers the React+Vite scaffold, the wizard, dashboard, forecast view, signals panel, and the `server.js` flip from `public/` to `frontend/dist/`. This split keeps each phase reviewable, lets backend contracts freeze before frontend work begins, and isolates the existential risks (quota, key leakage, cache-bust) to specific phase boundaries.

## Key Findings

### Recommended Stack

**Frontend core** (all versions verified against npm registry 2026-04-18):

- **React `^19.2.5` + Vite `^8.0.8` + @vitejs/plugin-react `^6.0.1`** — current stable; Vite 8 pulls peer `@vitejs/plugin-react@^6`, and both peer-depend on Node `^20.19 || >=22.12`. **Engine bump required in `package.json`**.
- **Recharts `^3.8.1`** — React 19 compatible. Wins over Chart.js/ApexCharts/Victory for APDS scale because it natively supports array-valued `dataKey` for P10/P90 confidence bands via layered `Area` components.
- **Zustand `^5.0.12` + @tanstack/react-query `^5.99.1` + react-hook-form `^7.72.1` + @hookform/resolvers `^5.2.2`** — the documented 2026 state triad. TanStack Query owns server state; React Hook Form owns the wizard (Zod resolver shares schemas with backend); Zustand covers cross-component UI state. Redux rejected as overkill; Context rejected due to re-render cascades.

**Backend additions — zero new npm deps (intentional):**

- **Monte Carlo: pure implementation** in `src/services/forecastService.js`. ~100-line GBM with Box-Muller normals. Typed arrays (`Float64Array`) give ~2× speedup; monthly steps for horizons ≥5 years cuts work 21× with negligible accuracy loss. **Optional `seedrandom@^3.0.5`** for test reproducibility only.
- **NewsAPI: native fetch**, **NOT the `newsapi` npm package** — last published 2020-07-23, built against Node 12. Auth via `X-Api-Key` header (not query param).
- **API client: native fetch + thin wrapper**, **NOT axios** — ~14 kB savings on features APDS doesn't need.

**Testing additions:** Vitest `^4.1.4` + @testing-library/react `^16.3.2` + jsdom `^24.1.1` for frontend. Backend stays on `node:test`. Playwright continues as-is.

**Anti-dependencies rejected:** axios, newsapi, Redux, Next.js/Remix, Chart.js/ApexCharts/Victory, d3, lodash, moment, Formik, ml-random, socket.io, redis, TypeScript migration, worker-queue libraries.

### Expected Features

**Table stakes (ship for v2.0 MVP):**

- **Wizard:** 6–8 questions (industry sweet spot 6–13) mapping to three-dimensional persona output — `{riskTolerance, capital, investorType}` — not a single bucket. Per-step Zod validation, progress indicator, age/capital/horizon/downturn-reaction/goal questions, results preview, commit via existing v1.1 `POST /api/personas`.
- **Monte Carlo:** P10/P50/P90 bands via Recharts `Area`, four horizons (1/5/10/20y), 1000 runs default, historical volatility from `yahoo-finance2.historical()`, sensible fallback if fetch fails, seeded PRNG, "past performance" disclaimer.
- **Signals:** Per-ticker 3-tier labels (bullish/neutral/bearish), top 3–5 headlines with source+title+timestamp+URL, scheduled cache refresh (not per-request), visible `lastRefreshed`, graceful fallback on quota exhaustion, non-advisory wording throughout.
- **Dashboard:** Hero row (persona selector + stress KPI + allocation donut) always visible + tabs (Forecast / News / Portfolio / Settings). Loading states, error boundaries, last-updated timestamps, desktop-first responsive.

**Should ship (differentiators):** Conditional wizard branching by age, localStorage wizard persistence, interactive chart tooltips + success-rate headline, Loughran-McDonald finance-tuned lexicon, natural-language dashboard summary, hot-reload persona switch.

**Defer explicitly:** Per-persona custom holdings, multi-goal personas, real-time news streaming, Cholesky per-asset MC, inflation-adjusted toggle, compare-personas overlay, mobile app, i18n.

**Anti-features (do NOT build):** SEC/FINRA-regulated language ("we recommend", "buy this stock"), 20+ question psychometric RTQ, SSN/KYC collection, dark-pattern alerts, per-request NewsAPI fetches, auto-trade/brokerage integration, single-line deterministic MC chart, hidden scoring.

### Architecture Approach

**Directory:** New `frontend/` sibling to `server.js`/`src/`/`data/`. Separate `frontend/package.json`. Root `postinstall` hook runs `cd frontend && npm install`.

**Dev vs prod:**
- **Dev:** two processes — Express :5000 (API only), Vite :5173 (React) with `server.proxy['/api'] = 'http://localhost:5000'`.
- **Prod:** single process — `npm run build` → `frontend/dist/`, Express serves it via `express.static(frontend/dist)` + `app.get('*')` SPA fallback.

**server.js changes are surgical:** path swap `public/` → `frontend/dist/` + startup guard that logs (not crashes) if `frontend/dist/index.html` missing.

**Route split (pre-work):** `src/routes/api.js` (306 lines) splits into per-resource files under `src/routes/` with `index.js` mounter. Pure refactor, zero behavior change.

**Three new services in `src/services/`:**
- `forecastService.js` — pure math. `runMonteCarlo({startValue, holdings, horizonYears, runs, seed?})` + `computePercentileBands()`.
- `newsService.js` — mirrors `marketData.js` cache design (in-memory Map + TTL + `{isLive, cacheAge, warnings}` envelope). In-memory cache only for NewsAPI.
- `signalService.js` — composite: `newsService` articles + `marketData` momentum → `{ticker, signal, confidence, rationale, articles, disclaimer}`.

**Wizard is client-only.** Zustand + localStorage; final step POSTs to existing v1.1 endpoint. No backend session store.

**Rate limiters per-route:** `newsLimiter` (10/min), `forecastLimiter` (20/min).

### Critical Pitfalls

Top five ranked by blast-radius × likelihood:

1. **P-FE-1 — `VITE_NEWSAPI_KEY` leaks the key into every bundle (CRITICAL).** Prevention: never prefix with `VITE_`; frontend calls `/api/signals/*` only; CI grep on `frontend/dist/`.

2. **P-NW-1 — NewsAPI 100 req/day quota burned by per-request fetches (CRITICAL).** Free tier is 100/day total. Prevention: server-side cache with 30-min to 4-hour TTL per ticker, batched OR queries, shared cache across personas for core symbols, disk persistence, fail-soft with `{signal: 'unavailable', reason: 'quota_exhausted'}`.

3. **P-MC-2 — Normal distribution on fat-tailed returns understates crash risk 30–50% (CRITICAL for product credibility).** Prevention: bootstrap from historical SPY log-returns OR Student's t with df=4–6. Unit-test kurtosis >3 on generated samples.

4. **P-NW-5 — Missing "not investment advice" disclaimer (CRITICAL/legal).** "Buy signal" edges toward SEC §202(a)(11). Prevention: descriptive not prescriptive wording; persistent disclaimer banner; `disclaimer` field in every signal API envelope.

5. **P-FE-5 — Static SPA swap without cache-busting `index.html` (HIGH).** Vite hashes assets but `index.html` references those names. Prevention: `setHeaders` — `no-cache, must-revalidate` for `index.html`, `max-age=31536000, immutable` for `/assets/*`. Ship `/api/version` endpoint + stale-bundle banner.

**Additional noteworthy pitfalls:** P-WZ-1 (trivial mapping collapses 80% to "moderate"); P-MC-1 (flaky tests — seeded PRNG); P-MC-3 (independent per-asset returns understate correlation); P-MC-4 (Yahoo rate limits — 24-hour persistent cache); P-NW-2 (ticker ambiguity); P-WZ-3 (XSS via free-text).

## Implications for Roadmap

### Recommended: Two Phases (Phase 7 + Phase 8)

**Phase 7 — Backend: Forecasting, News, Signals, Route Split**

Rationale: Ship backend changes first so frontend has frozen contracts to build against. Legacy SPA keeps working throughout Phase 7 — no user-visible changes until Phase 8.

Delivers:
- Route split: `src/routes/api.js` → per-resource files + `index.js` mounter
- `forecastService.js` + `/api/forecast/:portfolioId` + `/api/forecast/persona/:personaId`. Bootstrap sampling, seeded PRNG, 24-hour historical cache.
- `newsService.js` + in-memory cache with 30-min per-ticker TTL + daily budget counter (95/100 ceiling)
- `signalService.js` + `/api/signals` + `/api/signals/:ticker`
- `src/config/env.js` extensions: `NEWSAPI_KEY` (optional, graceful degrade), `SIMULATION_RUNS`, `NEWS_CACHE_TTL_MS`, `NEWS_DAILY_LIMIT`, `FORECAST_CACHE_TTL_MS`
- Rate limiters: `newsLimiter` (10/min), `forecastLimiter` (20/min)
- Schemas: `forecastSchema.js`, `signalsSchema.js`

**Pitfalls Phase 7 owns:** P-NW-1 (quota), P-MC-2 (fat tails), P-MC-1 (seeded tests), P-MC-3 (correlation), P-MC-4 (Yahoo limits), P-NW-2 (ticker ambiguity), P-NW-3 (stale cache envelope), P-NW-6 (missing key).

**Phase 8 — Frontend: React + Vite, Wizard, Dashboard, Integration**

Rationale: Builds on frozen Phase 7 contracts; isolates highest-blast-radius pitfalls (key leakage, cache-bust, SPA swap) to one phase.

Delivers:
- `frontend/` scaffold, `vite.config.js` with dev proxy, root script additions
- Frontend wired to existing v1.0/v1.1 endpoints first (prove integration before loading new features)
- Wizard feature: 6–8 questions, React Hook Form + Zod, Zustand + localStorage (versioned key), `mapAnswersToPersona` pure function → `{riskTolerance, capital, investorType}`, results preview, commit via `POST /api/personas`
- Forecast view: Recharts `AreaChart` with P10/P50/P90 layered areas, interactive tooltips, success-rate headline, horizon selector, disclaimer
- Signals panel: per-ticker cards + confidence + top 3–5 headlines + `lastRefreshed`, persistent "not investment advice" banner
- Dashboard hero + tabs: persona selector + stress KPI + allocation donut + tabbed deep views
- `server.js` flip: `public/` → `frontend/dist/` with startup guard
- Cache headers: `no-cache` on `index.html`, `immutable` on `/assets/*`
- `/api/version` endpoint + stale-bundle banner
- E2E: preserve v1.0/v1.1 Playwright suites (regression guard); new tests for wizard, forecast, signals, key-leak CI grep
- Vitest frontend unit tests

**Pitfalls Phase 8 owns:** P-FE-1 (key leak), P-FE-5 (cache bust), P-NW-5 (disclaimer), P-WZ-1 (persona mapping), P-WZ-2 (draft persistence), P-WZ-3 (XSS render), P-WZ-4 (backtrack state), P-FE-2 (dev CORS), P-FE-3 (routing), P-FE-4 (bundle size), P-FE-6 (API regression), P-ST-1 through P-ST-4, P-MC-5 visual.

### Research Flags

| Phase | Flag | Reason |
|-------|------|--------|
| Phase 7 | MEDIUM | Fat-tail sampling (P-MC-2) and lexicon integration are novel. |
| Phase 8 | LOW-MEDIUM | Vite + Express, Recharts ranged areas, state triad are well-documented patterns. |

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack versions | HIGH | Verified against registry.npmjs.org 2026-04-18 |
| NewsAPI constraints | HIGH | Direct from newsapi.org/pricing and /docs |
| Wizard patterns | MEDIUM-HIGH | Converging sources; actual APDS abandonment rates unmeasured |
| Monte Carlo methodology | HIGH | GBM + correlation is textbook; fat-tail concern well-documented |
| News signals approach | MEDIUM | Loughran-McDonald is gold-standard; predictive power modest |
| Architecture integration | HIGH | Every pattern derived from existing codebase + Vite docs |
| Route split | HIGH | Express idiomatic pattern; 306 lines at threshold |
| Wizard = client-only | HIGH | PROJECT.md "single-user local dashboard" constraint |
| Pitfalls — security | HIGH | Vite official docs + Sprocket Feb 2026 incident report |
| Pitfalls — MC correctness | HIGH | Kitces documents 30–50% tail-risk understatement |
| **Overall synthesis** | **HIGH** | Research converges across files — no contradictions |

## Open Questions to Resolve During Requirements Definition

1. **Wizard question count: 6, 7, or 8?** Recommendation: 7 (age, capital, horizon, downturn reaction, goal, investor type, experience).
2. **Sentiment approach for v2.0?** Recommendation: signal-as-frequency for v2.0, Loughran-McDonald deferred to v2.1.
3. **Forecast approach: bootstrap or Student's t?** Recommendation: bootstrap from SPY historical joint days — preserves empirical correlation.
4. **Wizard vs v1.1 custom persona form?** Recommendation: coexist — wizard is default landing, "Advanced mode" bypasses to direct form.
5. **NewsAPI priority ticker set?** Recommendation: refresh only `TRACKED_SYMBOLS` on schedule; user-requested tickers on demand up to budget.
6. **Ship `/api/version` + stale-bundle banner in Phase 8?** Recommendation: ship in Phase 8.
7. **Dashboard layout?** Recommendation: hero + tabs for 5 content surfaces.

## Sources

Aggregated across research files (verified 2026-04-18):

**Stack:** npm registry entries (react, react-dom, vite, @vitejs/plugin-react, recharts, zustand, @tanstack/react-query, react-hook-form); vite.dev backend integration + server-options docs; NewsAPI.org pricing + endpoint docs; LogRocket 2026 chart comparison.

**Features:** Vanguard + Edward Jones + Betterment + Wealthfront wizards; T. Rowe Price + Fidelity Monte Carlo methodology; Loughran-McDonald Master Dictionary; Seeking Alpha Quant Ratings FAQ; fintech UX research.

**Architecture:** Vite backend integration docs; yahoo-finance2 npm; Express Router modularization; React wizard multi-step patterns; existing codebase analysis.

**Pitfalls:** Kitces Fat Tails Monte Carlo; NewsAPI.org Pricing + Terms; Vite Official Docs env-and-mode; Sprocket Security Feb 2026 incident report; Oblivious Investor SEC §202(a)(11); ACM Computing Surveys financial sentiment; cache-busting articles.
