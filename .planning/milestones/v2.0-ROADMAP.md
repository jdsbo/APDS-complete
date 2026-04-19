# Roadmap: APDS — Portfolio Defense System

## Milestones

- ✅ **v1.0** — Phases 1-4 (shipped 2026-04-17) — Production hardening: errors, security, logging, validation, observability, tests
- ✅ **v1.1 Custom Personas** — Phases 5-6 (shipped 2026-04-18) — Custom investor persona CRUD with preset protection
- ✅ **v2.0 Smart Advisor** — Phases 7-8 (shipped 2026-04-19) — Guided investment advisor: wizard, Monte Carlo forecasting, news-driven signals, React+Vite frontend

See `.planning/milestones/` for archived milestone details.

## Phases

<details>
<summary>✅ v1.0 (Phases 1-4) — SHIPPED 2026-04-17</summary>

- [x] Phase 1: Foundation + Security (3/3 plans) — completed 2026-04-14
- [x] Phase 2: Logging + Data Integrity (2/2 plans) — completed 2026-04-17
- [x] Phase 3: Validation + Observability (3/3 plans) — completed 2026-04-17
- [x] Phase 4: Test Coverage (3/3 plans) — completed 2026-04-17

</details>

<details>
<summary>✅ v1.1 Custom Personas (Phases 5-6) — SHIPPED 2026-04-18</summary>

- [x] Phase 5: Schema + Store + Report Integration (2/2 plans) — completed 2026-04-18
- [x] Phase 6: Routes + Preset Protection (2/2 plans) — completed 2026-04-18

See `.planning/milestones/v1.1-ROADMAP.md` for full details.

</details>

### 📋 v2.0 Smart Advisor (Phases 7-8) — PLANNED

**Milestone Goal:** Transform APDS from a stress-monitoring dashboard into a guided investment advisor — users complete a wizard to get a personalized persona, see Monte Carlo growth projections for their portfolio, and receive news-driven buy/sell signals, all in a new React dashboard.

- [x] **Phase 7: Backend — Forecast, Signals, Infrastructure** — Route split + Monte Carlo forecast service + NewsAPI-backed signal service + env/rate-limiter extensions
- [x] **Phase 8: Frontend — React+Vite, Wizard, Dashboard, Integration** — React 19 + Vite 8 scaffold, 7-question wizard, hero+tabs dashboard, forecast chart, signals panel, SPA flip with cache-bust

## Phase Details

### Phase 7: Backend — Forecast, Signals, Infrastructure
**Goal**: Backend exposes forecast and signal endpoints with proper infrastructure (route split, env validation, rate limiting) so Phase 8 has frozen API contracts to build against — legacy SPA keeps working, no user-visible changes until Phase 8.
**Depends on**: Phase 6 (v1.1 persona infrastructure)
**Requirements**: INF-01, INF-02, INF-03, INF-04, FCST-01, FCST-02, FCST-03, FCST-04, FCST-05, FCST-06, SIG-01, SIG-02, SIG-03, SIG-04, SIG-07
**Success Criteria** (what must be TRUE):
  1. `GET /api/forecast/:portfolioId?horizon=1y|5y|10y|20y` returns P10/P50/P90 percentile bands and a `successRate` from a seeded, bootstrap-sampled Monte Carlo simulation
  2. `GET /api/forecast/persona/:personaId` returns a forecast derived from the persona's `deployConfig` — preset and custom personas both work (retail falls back to deployConfig because its preset is all-CASH)
  3. `GET /api/signals` returns per-ticker `{signal, confidence, rationale, articles, disclaimer}` for every symbol in `TRACKED_SYMBOLS`; `GET /api/signals/:ticker` returns the same plus top 3–5 headlines with source/title/timestamp/URL/snippet
  4. News caching protects the NewsAPI 100/day free-tier quota — 30-min per-ticker TTL plus a daily budget counter; at 95/100 the service fails soft with `{signal: 'unavailable', reason: 'quota_exhausted'}` and when `NEWSAPI_KEY` is missing returns `{signal: 'unavailable', reason: 'api_key_missing'}` instead of crashing
  5. Backend builds and all v1.0 + v1.1 behavior remains intact — `src/routes/api.js` is explicitly deleted and split into per-resource files (health, quotes, reports, portfolios, watchlists, personas, forecast, signals) with an `index.js` mounter, Node engine is `^20.19 || >=22.12`, new env vars (`NEWSAPI_KEY`, `SIMULATION_RUNS` [max 2000], `NEWS_CACHE_TTL_MS`, `NEWS_DAILY_LIMIT`, `HISTORICAL_CACHE_TTL_MS`) are validated on startup, and `/api/signals/*` is rate-limited to 10/min while `/api/forecast/*` is rate-limited to 20/min
**Plans**: 3 plans
  - [x] 07-01-PLAN.md — Infrastructure: Node engine bump, route split, env vars, rate limiters (INF-01..04) [wave 1]
  - [x] 07-02-PLAN.md — Forecast service: Monte Carlo + historical cache + endpoints (FCST-01..06) [wave 2]
  - [x] 07-03-PLAN.md — News + Signals service: NewsAPI fetcher + keyword sentiment + endpoints (SIG-01..04, SIG-07) [wave 3]

**Wave sequencing note (revision iteration 1, B-6):** 07-03 moved from wave 2 → wave 3 with `depends_on: [07-01, 07-02]`. Rationale: 07-02 and 07-03 both edit `src/routes/index.js` (to mount `forecast` and `signals` sub-routers respectively). Running them concurrently would produce a merge race. Wave 3 sequencing ensures 07-03 sees 07-02's forecast mount in the file before adding the signals mount.

**Pitfalls owned** (from research/PITFALLS.md):
- P-NW-1 (NewsAPI 100/day quota) — server-side cache + daily budget counter
- P-MC-2 (fat tails) — bootstrap sampling from historical SPY returns, not Gaussian (W-9 explicit assertion with deterministic seed)
- P-MC-1 (seeded tests) — optional `seed` param for deterministic CI
- P-MC-3 (ignoring correlation) — bootstrap joint-day sampling preserves empirical correlation
- P-MC-4 (Yahoo rate limits) — 24-hour historical cache persisted to `data/historical-cache.json` (gated by `HISTORICAL_CACHE_TTL_MS`, renamed from `FORECAST_CACHE_TTL_MS` for clarity)
- P-NW-2 (ticker ambiguity) — company-name+ticker OR queries
- P-NW-3 (stale cache) — `fetchedAt`/`ttlSeconds`/`stale` envelope fields
- P-NW-6 (missing key) — startup log warning + fail-soft service response
- P-NW-7 (legal disclaimer in API) — every signal response includes `disclaimer` field with non-advisory wording

### Phase 8: Frontend — React+Vite, Wizard, Dashboard, Integration
**Goal**: Users interact with APDS through a new React 19 + Vite 8 SPA — a wizard creates custom personas, a hero+tabs dashboard surfaces stress/forecast/signals/portfolio/settings, and the production server flips from the legacy `public/` bundle to `frontend/dist/` with cache-busting that prevents existing users from seeing stale bundles.
**Depends on**: Phase 7 (frozen backend contracts)
**Requirements**: WIZ-01, WIZ-02, WIZ-03, WIZ-04, WIZ-05, UI-01, UI-02, UI-03, UI-04, UI-05, UI-06, UI-07, FCST-07, SIG-05, SIG-06
**Success Criteria** (what must be TRUE):
  1. A user can complete a 7-question wizard (age, capital, horizon, downturn reaction, goal, investor type, experience), preview the derived persona, and commit it via the v1.1 `POST /api/personas` endpoint — wizard answers persist to localStorage (versioned key) across refresh and branch conditionally on age (<30 adds long-term goal question; >60 hides aggressive option)
  2. The dashboard renders a persistent hero (persona selector + stress KPI + allocation donut) with tabs for Forecast, News/Signals, Portfolio, Settings — all five v1.x views (Summary, Analysis, Action, Deploy, Insights) render as React components with behavior identical to the legacy SPA, and persona switching hot-reloads without a full page refresh
  3. The Forecast tab renders the Phase 7 forecast API as a Recharts AreaChart with layered P10/P50/P90 bands, horizon selector (1/5/10/20y), interactive tooltips, and a "past performance does not guarantee future results" disclaimer (frontend multiplies normalized bands × persona.capital for display — see B-4 in Phase 7 context)
  4. The Signals panel shows per-ticker cards (bullish/neutral/bearish + confidence + rationale) with a detail page per ticker showing top 3–5 headlines and sentiment breakdown; a persistent "Not investment advice" banner is always visible on signal-adjacent views
  5. Production serves `frontend/dist/` via Express with `no-cache, must-revalidate` on `index.html` and `max-age=31536000, immutable` on `/assets/*`; `GET /api/version` returns the build hash and the frontend shows a "new version available — refresh" banner on mismatch; dev mode runs Express :5000 + Vite :5173 with `server.proxy['/api']`; no `VITE_`-prefixed secrets exist in any shipped bundle (CI grep enforces)
**Plans**: 3 plans
  - [x] 08-01-PLAN.md — Frontend scaffold + infrastructure: React+Vite scaffold, design tokens CSS, apiClient + Zustand store + TanStack Query + ErrorBoundary, /api/version + VersionBanner + cache headers + USE_LEGACY_SPA fallback (UI-01, UI-02, UI-05, UI-06, UI-07) [wave 1]
  - [x] 08-02-PLAN.md — Wizard feature: 7-question flow, age-conditional branching, localStorage draft persistence, mapAnswersToPersona pure function (P-WZ-1 5-archetype proof), preview + commit via POST /api/personas (WIZ-01..05) [wave 2, depends on 08-01]
  - [x] 08-03-PLAN.md — Dashboard + Forecast + Signals + v1.x integration: Hero+TabBar+5 tabs, Recharts AreaChart with P10/P50/P90 + lazy load, SignalCard + SignalDetailView with top headlines, persistent disclaimer banner, theme toggle (UI-03, UI-04, FCST-07, SIG-05, SIG-06) [wave 3, depends on 08-01 + 08-02]
**UI hint**: yes

**Wave sequencing rationale:** 08-01 must complete before 08-02 (wizard needs apiClient, store, Button, router placeholders) and before 08-03 (dashboard needs same foundation + components like Skeleton). 08-03 depends on 08-02 not for code reuse but to avoid file-write races on `frontend/src/pages/Dashboard/index.jsx` placeholder replacement (08-01 writes placeholder; 08-03 replaces it). Sequential 1 → 2 → 3 also gives cleaner E2E testing: each plan's Playwright spec runs against the in-progress build without conflict.

**Pitfalls owned** (from research/PITFALLS.md):
- P-FE-1 (VITE_ key leak) — never prefix NEWSAPI_KEY; CI grep on frontend/dist [08-01 + 08-02]
- P-FE-5 (cache bust on SPA swap) — differentiated cache headers + /api/version stale-bundle banner [08-01]
- P-NW-5 (disclaimer banner) — persistent "Not investment advice" banner on all signal views [08-03]
- P-WZ-1 (trivial persona mapping) — 5+ canonical archetype unit test forces distinct `{riskTolerance, capital, investorType}` triples [08-02]
- P-WZ-2 (draft persistence) — localStorage versioned key + resume prompt [08-02]
- P-WZ-3 (XSS in description) — React JSX escape + max-length Zod at route boundary [08-02]
- P-WZ-4 (backtrack state) — flat answer map keyed by question ID; downstream reset on upstream change [08-02]
- P-FE-2 (dev CORS) — Vite proxy, no CORS leak to prod allowlist [08-01]
- P-FE-3 (routing) — React Router must not define `/api` routes; E2E asserts `/api/health` returns JSON [08-01 + 08-03]
- P-FE-4 (bundle size) — named Recharts imports + lazy-load Forecast; 300KB gzipped budget [08-01 chunk split + 08-03 lazy]
- P-FE-6 (API regression) — preserve v1.0 + v1.1 E2E suite; Zod schemas are source of truth [08-03]
- P-ST-1 (prop drilling) — Zustand cross-step wizard state [08-01 store + 08-02 consumer]
- P-ST-2 (MC on every keystroke) — discrete chip click triggers refetch (no debounce needed) [08-03]
- P-ST-3 (form state on refresh) — same localStorage pattern as wizard [08-02]
- P-ST-4 (forgotten npm scripts) — root postinstall + dev + build + preview [08-01]
- P-MC-5 (single-line MC misleading) — ForecastChart prop signature requires P10/P50/P90 band — never P50 alone [08-03]

## Progress

**Execution Order:**
Phases execute in numeric order: 7 → 8

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation + Security | v1.0 | 3/3 | Complete | 2026-04-14 |
| 2. Logging + Data Integrity | v1.0 | 2/2 | Complete | 2026-04-17 |
| 3. Validation + Observability | v1.0 | 3/3 | Complete | 2026-04-17 |
| 4. Test Coverage | v1.0 | 3/3 | Complete | 2026-04-17 |
| 5. Schema + Store + Report Integration | v1.1 | 2/2 | Complete | 2026-04-18 |
| 6. Routes + Preset Protection | v1.1 | 2/2 | Complete | 2026-04-18 |
| 7. Backend — Forecast, Signals, Infrastructure | v2.0 | 3/3 | Complete | 2026-04-18 |
| 8. Frontend — React+Vite, Wizard, Dashboard, Integration | v2.0 | 3/3 | Complete | 2026-04-18 |
</content>
