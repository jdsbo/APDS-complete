---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Smart Advisor
status: verifying
stopped_at: Completed 08-03-PLAN.md (React dashboard with hero+tabs+5 v1.x views+lazy ForecastChart+SignalCards+SignalDetailView+persistent disclaimer). All 15 v2.0 milestone requirements satisfied. 161 backend + 77 Vitest + 8 dashboard E2E + 27 wizard/personas/scaffold E2E + 9 forecast + 7 signals E2E pass. Bundle 240KB gzipped (under 300KB budget). Phase 8 DONE.
last_updated: "2026-04-18T23:59:29.300Z"
last_activity: 2026-04-18
progress:
  total_phases: 2
  completed_phases: 2
  total_plans: 6
  completed_plans: 6
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-18)

**Core value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.
**Current focus:** Phase 08 — Frontend — React+Vite, Wizard, Dashboard, Integration

## Current Position

Phase: 08 (Frontend — React+Vite, Wizard, Dashboard, Integration) — COMPLETE
Plan: 3 of 3
Status: Phase complete — ready for verification
Milestone: v2.0 Smart Advisor — ALL 15 REQUIREMENTS DELIVERED
Last activity: 2026-04-18

Progress: [██████████] 100% (2 of 2 phases complete; Phase 07 + Phase 08 fully delivered, all 15 v2.0 requirements satisfied)

## Performance Metrics

**Velocity (v1.0 + v1.1 reference):**

- Total plans completed: 15 (v1.0: 11 + v1.1: 4)
- Average duration: ~90-240s per plan
- v1.1 total execution: ~20 min for 4 plans

**v2.0 Current Trend:**

- Last 5 plans: 07-01 (5m 20s, 2 tasks, 14 files), 07-02 (12m, 3 tasks, 10 files), 07-03 (12m 54s, 3 tasks, 10 files)
- Trend: signal plan matched forecast plan in effort — 6 RED/GREEN TDD commits, one Rule-1 behavior-vs-snippet fix, one Rule-3 ESM cache-isolation discovery, one operational stale-server kill; no architectural deviations

| Plan | Duration | Tasks | Files | Completed |
|------|----------|-------|-------|-----------|
| 07-01 | 5m 20s | 2 | 14 | 2026-04-18 |
| 07-02 | 12m 0s | 3 | 10 | 2026-04-18 |
| 07-03 | 12m 54s | 3 | 10 | 2026-04-18 |

*Updated after each plan completion*
| Phase 08-frontend-react-vite-wizard-dashboard-integration P01 | 11m 5s | 3 tasks | 38 files |
| Phase 08-frontend-react-vite-wizard-dashboard-integration P02 | 14m 12s | 3 tasks | 29 files |
| Phase 08-frontend-react-vite-wizard-dashboard-integration P03 | 15m 41s | 3 tasks | 35 files |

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
- Native fetch (no newsapi npm package) for NewsAPI.org integration — aligns with marketData.js pattern of calling vendor libs directly (07-03)
- Fail-soft universal for operational failures — missing NEWSAPI_KEY / quota exhaustion / upstream error all return 200 with {available:false, reason} envelope, never 5xx (07-03)
- Sequential getSignalsForAllTickers (not Promise.all) to avoid racing the daily budget counter — parallel fetches could exceed the 95/100 NewsAPI ceiling in one 8-ticker batch (07-03)
- DISCLAIMER lives in signalService.js (not constants.js) — tightly coupled to the signal contract it disclaims; exported for route-layer composition (07-03)
- ESM dynamic-import query-strings produce fresh module instances but inner static imports DO NOT carry the query — tests must explicitly reset shared state on the canonical module (documented in freshSignalService pattern, 07-03)
- COMPANY_NAMES map in constants.js for ticker→name disambiguation — eliminates ambiguity in NewsAPI queries (07-03)
- W-6 NODE_ENV-gated test helpers (__testSetBudget / __testResetCache) throw in production to prevent state corruption; four dedicated tests verify both allowed + blocked paths (07-03)
- W-7 single-word-token-only keyword lists with invariant test — multi-word phrases cannot survive a code review because `\b`-bound regex would silently not match them (07-03)
- Vite 8 / Rolldown manualChunks must be a function (object form rejected) — fixed inline in 08-01; STACK.md notes Vite 8 syntax change
- concurrently@9.2.2 not on registry → corrected to 9.2.1 (latest available); STACK.md should be updated (08-01)
- /api/version buildHash = manifest.json mtime+size in base36 (deterministic, cheap, no extra deps); dev-{ts} fallback when manifest missing (08-01)
- Zustand partialize excludes wizard.currentStep + visitedSteps + ui.activeTab — refresh resumes draft answers but lands on step 0 to confirm (08-01)
- VersionBanner suppressed in dev mode (bundled __APP_VERSION__='dev' short-circuits mismatch flag) — avoids false-positive toasts (08-01)
- ErrorBoundary mounted OUTSIDE QueryClientProvider — query errors never crash the boundary handler itself (08-01)
- USE_LEGACY_SPA env var defaults false → serves frontend/dist/, =true serves public/ (D-01 staged flip — delete public/ in v2.0.1 once stable) (08-01)
- Differentiated cache headers via setHeaders callback in express.static: index.html `no-cache, must-revalidate`, /assets/* `public, max-age=31536000, immutable` (P-FE-5, 08-01)
- envPrefix:['VITE_'] explicit in vite.config.js + grep guard in Playwright smoke test (P-FE-1, 08-01) — backend secrets like NEWSAPI_KEY can never accidentally bundle into client JS
- Wizard pure logic (mapAnswersToPersona, computeStepSequence, wizardSchema, draftPersistence) lives under pages/Wizard/lib/ — unit-testable without React, separate from container/component layer (08-02)
- P-WZ-1 acceptance proven by Set.size === 5 over 5 canonical archetypes (young aggressive / pre-retiree conservative / mid-career moderate / institutional moderate / old-aggressive-clamped) — explicit Vitest assertion prevents regression to all-moderate trivial mapping (08-02)
- Wizard step components are pure presentation: only WizardContainer reads/writes the store; step components receive { answers, onAnswer, onNext, onBack, validationError, isFirstStep } props — single-orchestrator pattern over per-component store bindings (P-ST-1, 08-02)
- computeStepSequence is pure on answers: changing age via Back from 30-44 to 18-29 dynamically inserts retirementHorizon on next render — no stale step indices, no special re-routing logic (P-WZ-4, 08-02)
- WIZARD_SCHEMA_VERSION = 1 discriminates stored-draft compatibility; loadDraft auto-discards on mismatch — avoids confusing "resume this old format" UX (P-WZ-2, 08-02)
- Wizard draft reuses Zustand persist key 'apds-app-v1' (not separate apds-wizard-draft-v1) — one localStorage write path, one schemaVersion field, simpler invalidation. (08-01 SUMMARY flagged this; 08-02 chose unification.)
- RadioGroup uses visually-hidden native <input type="radio"> + clickable <label> — preserves screen-reader semantics + keyboard arrow-key cycling + focus-visible. Trade-off: Playwright getByLabel().click() trips because the label intercepts pointer events; tests use clickOption(page, labelText) helper (08-02)
- DEPLOY_TEMPLATES_PREVIEW in WizardPreview is a 5-bucket (equity/bond/gold/cash/intl) mirror of the server's 9-field DEPLOY_TEMPLATES — preview shows the user-facing aggregate, backend is authoritative for the actual config (08-02)
- WizardSuccess auto-navigates to /dashboard?persona=<id> after 2s via setTimeout + cleanup; setActivePersona is also called on mutation onSuccess so dashboard mounts with new persona pre-selected without depending on URL parsing (08-02)
- Playwright trap: visually-hidden input + label-on-top → getByLabel().click() times out; use locator('label', {hasText}).click() instead (08-02)
- v1.x view components consume top-level defense-report fields (regime/signals/holdings/insights/...) — no report.views.* envelope exists in src/services/reportBuilder.js; pickField helper accepts both shapes for forward compatibility (P-FE-6, 08-03)
- report.stressScore is an object {score, trend, day5, day10, day20}, not a number — HeroPanel extracts report.stressScore?.score before rendering StressScoreRing (08-03)
- Vitest test files using JSX MUST use .test.jsx extension, not .test.js — Vite 8 / Oxc parser disables JSX in .js files (Rule 3 deviation, 08-03)
- DisclaimerBanner exposes no opt-out prop AND no 'dismissable' literal in source — enforced by acceptance grep guard; constraint comments rewritten to avoid the forbidden token (P-NW-5, 08-03)
- Recharts split into own 110KB gzipped chunk via manualChunks; ForecastChart additionally lazy-loaded (4.8KB chunk via React.lazy + Suspense). AllocationDonut in always-visible Hero forces recharts modulepreload, but the chart-specific code is still saved from initial path (P-FE-4, 08-03)
- StressScoreRing checks state==='error' BEFORE state==='empty'||score==null so a null score in error state renders the error visual not the empty visual (Rule 1 fix, 08-03)
- AllocationDonut normalizes both UI-SPEC short keys (equity/bond/...) AND backend *Target keys (equityTarget/bondTarget/...) for deployConfig — single helper handles both shapes (08-03)
- ChipGroup uses WAI-ARIA radiogroup + roving tabindex (active=0, others=-1) with arrow-key cycling — reusable for any future single-choice picker (08-03)
- DashboardLayout pathname-based view override (/dashboard/signals/:ticker → SignalDetailView) keeps tab navigation and detail-view routes cleanly separated without nested routers (08-03)

### Carried forward from v1.1

- cp_ prefix enforced at store layer (personaStore.js)
- resolvePersona: preset → custom → NotFoundError (no silent retail fallback)
- ForbiddenError / PRESET_IMMUTABLE semantics for preset writes
- buildReport accepts optional overridePersona arg

### Pending Todos

None captured via /gsd:add-todo.

### Blockers/Concerns

- None currently — Phase 8 complete, all 15 v2.0 milestone requirements satisfied. Ready for verification.
- Pre-existing 7 E2E failures unchanged from Phase 6 (rate-limit header format + Phase-4 400→422 contract drift + intermittent /api/health upstream probe) — documented in .planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md
- 8 v1.x `Frontend: Dashboard ›` tests in tests/e2e.spec.mjs target the legacy public/ SPA bundle that the 08-01 SPA flip retired; new dashboard.spec.mjs covers the React equivalents. Documented in .planning/phases/08-frontend-react-vite-wizard-dashboard-integration/deferred-items.md (SPA-flip casualties, accepted by D-01)

## Session Continuity

Last session: 2026-04-18T23:59:29.297Z
Stopped at: Completed 08-03-PLAN.md (React dashboard with hero+tabs+5 v1.x views+lazy ForecastChart+SignalCards+SignalDetailView+persistent disclaimer). All 15 v2.0 milestone requirements satisfied. 161 backend + 77 Vitest + 8 dashboard E2E + 27 wizard/personas/scaffold E2E + 9 forecast + 7 signals E2E pass. Bundle 240KB gzipped (under 300KB budget). Phase 8 DONE.
Resume file: None
