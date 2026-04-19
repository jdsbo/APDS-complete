# Requirements: APDS — Portfolio Defense System

**Defined:** 2026-04-18
**Core Value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

## v2.0 Requirements — Smart Advisor

Requirements for the v2.0 Smart Advisor milestone — wizard-guided persona creation, Monte Carlo forecasting, news-driven signals, and a new React frontend.

### Investment Strategy Wizard

- [x] **WIZ-01**: User can complete a 7-question wizard (age, capital, horizon, downturn reaction, goal, investor type, experience) that maps answers to `{riskTolerance, capital, investorType}` for a v1.1 custom persona
- [x] **WIZ-02**: Wizard progress persists to localStorage (versioned key) — user can resume after refresh or returning later
- [x] **WIZ-03**: Wizard shows a results preview (derived persona + deployConfig template) before committing via `POST /api/personas`
- [x] **WIZ-04**: Wizard branches conditionally on age — if age <30, additional long-term goal question; if age >60, aggressive riskTolerance is hidden
- [x] **WIZ-05**: Wizard completion creates a custom persona using the existing v1.1 CRUD endpoint — no new persistence layer

### Monte Carlo Growth Forecast

- [x] **FCST-01**: GET `/api/forecast/:portfolioId` returns Monte Carlo projection with P10/P50/P90 percentile bands for 1/5/10/20-year horizons
- [x] **FCST-02**: GET `/api/forecast/persona/:personaId` returns forecast based on persona's deployConfig
- [x] **FCST-03**: Simulation uses bootstrap sampling from historical SPY+tracked-symbol joint daily returns (not Gaussian) — preserves empirical correlation and fat tails
- [x] **FCST-04**: Simulation is seeded (deterministic tests) via optional `seed` parameter; default 1000 runs (configurable via `SIMULATION_RUNS` env var)
- [x] **FCST-05**: Forecast response includes a `successRate` field ("% of simulations ending above starting value")
- [x] **FCST-06**: Historical return data is cached to `data/historical-cache.json` with 24-hour TTL (protects Yahoo Finance rate limits)
- [x] **FCST-07**: Frontend renders forecast as a Recharts AreaChart with layered P10/P50/P90 bands, horizon selector, and "past performance" disclaimer

### News-Driven Signals

- [x] **SIG-01**: GET `/api/signals` returns per-ticker `{signal: 'bullish'|'neutral'|'bearish', confidence, rationale, articles, disclaimer}` for all TRACKED_SYMBOLS
- [x] **SIG-02**: GET `/api/signals/:ticker` returns detailed signal with top 3–5 headlines (source, title, timestamp, URL, snippet)
- [x] **SIG-03**: Signal calculation uses signal-as-frequency (positive vs negative article counts over time window) — keyword-based, no ML model
- [x] **SIG-04**: News is cached server-side with 30-min TTL per ticker; daily budget counter enforces 95/100 NewsAPI ceiling (fail-soft with `{signal: 'unavailable', reason: 'quota_exhausted'}`)
- [x] **SIG-05**: Every signal response includes a `disclaimer` field with non-advisory wording; frontend shows a persistent "Not investment advice" banner
- [x] **SIG-06**: Signal UI includes a detail page per ticker with full article list and sentiment breakdown
- [x] **SIG-07**: NewsAPI service is robust to missing `NEWSAPI_KEY` — returns `{signal: 'unavailable', reason: 'api_key_missing'}` rather than crashing

### New Frontend (React + Vite)

- [x] **UI-01**: New `frontend/` directory scaffold with React 19 + Vite 8 + Vitest; separate `frontend/package.json`; root `postinstall` installs frontend deps
- [x] **UI-02**: Development mode runs Express :5000 + Vite :5173 with `server.proxy['/api']`; production builds to `frontend/dist/` and Express serves it with SPA fallback
- [x] **UI-03**: Dashboard uses hero + tabs layout — persona selector + stress KPI + allocation donut always visible; tabs for Forecast, News/Signals, Portfolio, Settings
- [x] **UI-04**: Dashboard integrates all 5 v1.x views (Summary, Analysis, Action, Deploy, Insights) as React components, preserving existing content + stress engine behavior
- [x] **UI-05**: Wizard UI is built with React Hook Form + Zod resolver (shared schemas with backend) + Zustand for cross-step state
- [x] **UI-06**: `server.js` serves `frontend/dist/` with `no-cache, must-revalidate` headers on `index.html` and `max-age=31536000, immutable` on `/assets/*`
- [x] **UI-07**: GET `/api/version` returns build hash; frontend detects stale bundle on version mismatch and shows "new version available — refresh" banner

### Infrastructure

- [x] **INF-01**: Node engine bumped to `^20.19 || >=22.12` in `package.json` (Vite 8 peer requirement)
- [x] **INF-02**: `src/routes/api.js` (306 lines) split into per-resource files: `health.js`, `quotes.js`, `reports.js`, `portfolios.js`, `watchlists.js`, `personas.js`, `forecast.js`, `signals.js` + `index.js` mounter — zero behavior change (pure refactor)
- [x] **INF-03**: `src/config/env.js` validates new vars: `NEWSAPI_KEY` (optional — graceful degrade), `SIMULATION_RUNS` (default 1000), `NEWS_CACHE_TTL_MS` (default 1800000), `NEWS_DAILY_LIMIT` (default 95), `FORECAST_CACHE_TTL_MS` (default 86400000)
- [x] **INF-04**: Per-route rate limiters: `newsLimiter` (10/min on /api/signals/*), `forecastLimiter` (20/min on /api/forecast/*)

## v1.x Requirements (Completed)

All 34 requirements delivered across v1.0 (23 reqs) + v1.1 (11 reqs):
- v1.0 (4 phases): Error handling, Security, Logging, Data integrity, Validation, Observability, Testing
- v1.1 (2 phases): Persona schema, Store, Resolver, Routes, Preset protection

See `.planning/milestones/v1.0-*` and `.planning/milestones/v1.1-*` for archived details.

## Future Requirements (Deferred)

- Loughran-McDonald finance-tuned sentiment lexicon (defer from v2.0 signal-as-frequency approach — upgrade path in v2.1)
- Custom holdings per custom persona (deferred from v1.1 — requires stock lookup, weight validation)
- Per-persona multi-goal support (retirement + college + house down payment)
- Cholesky per-asset Monte Carlo (beyond bootstrap joint-days approach — v2.1+ for concentrated portfolios)
- Inflation-adjusted forecast toggle
- Compare-personas overlay (side-by-side forecasts)
- Real-time news streaming (WebSocket)
- Persona import/export (JSON/CSV)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mobile app | Desktop-first per PROJECT.md; responsive web is sufficient |
| Multi-user / authentication | Single-user local dashboard per PROJECT.md |
| Database migration | JSON persistence still sufficient at this scale |
| Auto-trade / brokerage integration | Out of scope; advisor must stay descriptive not prescriptive |
| SEC/FINRA-regulated recommendations | Legal non-starter — all wording must describe market state, never prescribe user action |
| Dark-pattern alerts (blinking, urgency framing) | Anti-pattern rejected in FEATURES.md research |
| Per-request NewsAPI fetches | Quota-suicide on 100 req/day free tier; server-side cache mandatory |
| Single-line deterministic MC chart | Misleading — must show distribution bands (industry standard) |
| TypeScript migration | Large scope, not required for Smart Advisor features |
| Real-time WebSocket news streaming | 30-min refresh cadence is adequate |
| Full KYC / SSN collection | Out of scope — not a registered RIA |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| WIZ-01 | Phase 8 | Complete |
| WIZ-02 | Phase 8 | Complete |
| WIZ-03 | Phase 8 | Complete |
| WIZ-04 | Phase 8 | Complete |
| WIZ-05 | Phase 8 | Complete |
| FCST-01 | Phase 7 | Complete |
| FCST-02 | Phase 7 | Complete |
| FCST-03 | Phase 7 | Complete |
| FCST-04 | Phase 7 | Complete |
| FCST-05 | Phase 7 | Complete |
| FCST-06 | Phase 7 | Complete |
| FCST-07 | Phase 8 | Complete |
| SIG-01 | Phase 7 | Complete |
| SIG-02 | Phase 7 | Complete |
| SIG-03 | Phase 7 | Complete |
| SIG-04 | Phase 7 | Complete |
| SIG-05 | Phase 8 | Complete |
| SIG-06 | Phase 8 | Complete |
| SIG-07 | Phase 7 | Complete |
| UI-01 | Phase 8 | Complete |
| UI-02 | Phase 8 | Complete |
| UI-03 | Phase 8 | Complete |
| UI-04 | Phase 8 | Complete |
| UI-05 | Phase 8 | Complete |
| UI-06 | Phase 8 | Complete |
| UI-07 | Phase 8 | Complete |
| INF-01 | Phase 7 | Complete |
| INF-02 | Phase 7 | Complete |
| INF-03 | Phase 7 | Complete |
| INF-04 | Phase 7 | Complete |

**Coverage:**
- v2.0 requirements: 30 total
- Mapped to phases: 30 (Phase 7: 15, Phase 8: 15)
- Unmapped: 0

---
*Requirements defined: 2026-04-18 for v2.0 Smart Advisor*
*Traceability updated: 2026-04-18 after roadmap creation (Phases 7-8)*
