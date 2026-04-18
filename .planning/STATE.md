---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Smart Advisor
status: executing
stopped_at: Completed 07-02-PLAN.md (forecast service + /api/forecast/* endpoints). Ready for 07-03 (signals).
last_updated: "2026-04-18T21:01:13.586Z"
last_activity: 2026-04-18
progress:
  total_phases: 2
  completed_phases: 0
  total_plans: 3
  completed_plans: 2
  percent: 67
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-18)

**Core value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.
**Current focus:** Phase 07 — Backend — Forecast, Signals, Infrastructure

## Current Position

Phase: 07 (Backend — Forecast, Signals, Infrastructure) — EXECUTING
Plan: 3 of 3
Status: Ready to execute
Last activity: 2026-04-18

Progress: [███████░░░] 67%

## Performance Metrics

**Velocity (v1.0 + v1.1 reference):**

- Total plans completed: 15 (v1.0: 11 + v1.1: 4)
- Average duration: ~90-240s per plan
- v1.1 total execution: ~20 min for 4 plans

**v2.0 Current Trend:**

- Last 5 plans: 07-01 (5m 20s, 2 tasks, 14 files), 07-02 (12m, 3 tasks, 10 files)
- Trend: forecast plan heavier due to TDD (6 RED/GREEN commits), yahoo-finance2 v3 API correction, strict acceptance greps

| Plan | Duration | Tasks | Files | Completed |
|------|----------|-------|-------|-----------|
| 07-01 | 5m 20s | 2 | 14 | 2026-04-18 |
| 07-02 | 12m 0s | 3 | 10 | 2026-04-18 |

*Updated after each plan completion*

## Accumulated Context

### Decisions (v2.0)

- Coarse granularity: 2 phases (Backend then Frontend) per research recommendation — SIG-05 banner bundled into Phase 8 since frontend owns the visible disclaimer
- INF-02 route split is the first task group in Phase 7 — prerequisite for any new endpoint
- Frontend constraint lifted — React + Vite SPA replaces pre-built bundle in Phase 8
- News source: NewsAPI.org (free tier, requires NEWSAPI_KEY env var); server-side caching mandatory per P-NW-1
- Forecasting: bootstrap-sampled Monte Carlo (1000 runs default) preserving empirical correlation and fat tails per P-MC-2/P-MC-3
- Persistence stays JSON — no database migration in v2.0
- Wizard creates Custom Personas via v1.1 CRUD — no new persona storage layer
- Route split mechanical: 306-line src/routes/api.js deleted, replaced with 8 per-resource files (helpers.js + index.js mounter + 6 sub-routers) — zero behavior change verified by full CRUD smoke tests (07-01)
- Env var named HISTORICAL_CACHE_TTL_MS (not FORECAST_CACHE_TTL_MS per B-5) — gates 5yr historical data cache, leaves room for future forecast-result cache TTL (07-01)
- SIMULATION_RUNS capped at 2000 per W-4 (was 10000 in research) — prevents CPU-budget exhaustion attacks via `?runs=…` (07-01)
- package.json test:unit pre-declares ALL 8 Phase-7 unit test paths in plan 07-01 (W-1 coordination) — 07-02 and 07-03 only create matching test files, never edit the script
- Forecasts normalized with startValue=1; frontend multiplies bands by persona.capital (or portfolio capital) for display (B-4) — payload stays compact and the UI controls scale (07-02)
- Retail preset is 100% CASH → naive forecast would be flat; runForecastFor falls back to holdingsFromDeployConfig (W-5). Response field holdingsSource exposes 'preset_holdings' vs 'deploy_config_fallback' for observability (07-02)
- Bootstrap joint-day sampling (NOT Gaussian) preserves empirical correlation + fat tails; W-9 assertion with seed=42 on crash-laced history confirms P10 is below Gaussian 1σ lower bound (07-02)
- yahoo-finance2 v3 API: must use `new YahooFinance({suppressNotices: ['ripHistorical','yahooSurvey']})`; the v2 pattern of static methods on the default export throws at call-time. Documented inline to prevent regression (07-02)
- Route registration order: /persona/:id must be registered BEFORE /:id inside the forecast sub-router so Express doesn't dispatch 'persona' as a portfolioId (07-02)
- .gitignore introduced in 07-02 covering data/, node_modules/, test-results/, playwright-report/ — historical-cache.json would otherwise churn git diffs on every forecast call

### Carried forward from v1.1

- cp_ prefix enforced at store layer (personaStore.js)
- resolvePersona: preset → custom → NotFoundError (no silent retail fallback)
- ForbiddenError / PRESET_IMMUTABLE semantics for preset writes
- buildReport accepts optional overridePersona arg

### Pending Todos

None captured via /gsd:add-todo.

### Blockers/Concerns

- None currently — Phase 7 ready to plan

## Session Continuity

Last session: 2026-04-18T21:01:13.586Z
Stopped at: Completed 07-02-PLAN.md (forecast service + /api/forecast/* endpoints). Ready for 07-03 (signals).
Resume file: None
