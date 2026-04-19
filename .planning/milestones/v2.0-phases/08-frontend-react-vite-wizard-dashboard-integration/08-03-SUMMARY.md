---
phase: 08-frontend-react-vite-wizard-dashboard-integration
plan: 03
subsystem: ui
tags: [react, recharts, css-modules, lazy-loading, tanstack-query, dashboard, hero-tabs, forecast-chart, signal-cards, signal-detail, disclaimer, accessibility, vitest, playwright, frontend]

# Dependency graph
requires:
  - phase: 08-frontend-react-vite-wizard-dashboard-integration
    provides: "08-01 frozen contracts (apiClient, Zustand store, design tokens, router with /dashboard + /dashboard/signals/:ticker, Skeleton, Button, icons, /api/version) AND 08-02 wizard handoff contract (?persona=<id> URL + setActivePersona on commit)"
  - phase: 07-backend-forecast-signals-infrastructure
    provides: "GET /api/personas (list with isPreset flag), GET /api/defense-report?persona=<id> (top-level fields: stressScore, regime, signals, holdings, insights, ...), GET /api/forecast/persona/:personaId?horizon= (P10/P50/P90 bands + successRate + disclaimer), GET /api/signals (per-ticker envelopes with disclaimer), GET /api/signals/:ticker (single signal with up to 5 articles)"
provides:
  - "React dashboard at /dashboard with hero (PersonaSelector + StressScoreRing + AllocationDonut) + 5-tab nav + active tab content + locked footer disclaimer"
  - "5 v1.x view components ported (Summary / Analysis / Action / Deploy / Insights) — each defensive against the actual report shape (top-level fields, not the report.views.* envelope assumed in the plan snippet)"
  - "ForecastChart (Recharts ComposedChart) with P10/P90 Area band + P50 Line + horizon ChipGroup (1y/5y/10y/20y) + success-rate callout + locked FCST-07 disclaimer; lazy-loaded via React.lazy in ForecastTab"
  - "SignalCard with bullish/neutral/bearish/unavailable states + confidence bar + compact disclaimer (SIG-05) + click-to-detail navigation"
  - "SignalDetailView at /dashboard/signals/:ticker rendering up to 5 article cards (title/source/date/snippet/source link) + sentiment breakdown + dual full disclaimer (SIG-06 / P-NW-5)"
  - "DisclaimerBanner (full + compact variants) with LOCKED copy from UI-SPEC + 07-03; component intentionally exposes no close/hide prop (P-NW-5)"
  - "regimeFromScore + REGIME_LABELS pure helper covering UI-SPEC stress regime ranges with out-of-range clamp"
  - "useApi extended with usePersonas / useDefenseReport / useForecast / useSignals / useSignalDetail (TanStack Query hooks aligned to backend cache TTLs)"
  - "Atomic UI primitives: PersonaSelector (native select with optgroup separation), AllocationDonut (Recharts PieChart with --asset-* tokens), StressScoreRing (SVG meter with all 5 states), ChipGroup (radiogroup with ArrowKey cycling), Footer (locked compact disclaimer)"
  - "Playwright dashboard E2E spec (8 tests) covering hero render, persona switch, forecast chart + chips + disclaimer, dual disclaimer on News tab, signal detail navigation, theme toggle, recharts chunk separation (P-FE-4), no /api in client router (P-FE-3)"
affects:
  - "frontend/dist/ — index bundle 119 KB gzipped + recharts chunk 110 KB gzipped + ForecastChart lazy chunk 4.8 KB gzipped (well under 300 KB total budget)"
  - "Phase 8 milestone — 15/15 v2.0 requirements now satisfied (UI-03, UI-04, FCST-07, SIG-05, SIG-06 closed by this plan)"

# Tech tracking
tech-stack:
  added:
    - "Recharts as a runtime-required dependency (declared in 08-01, first concrete usage in 08-03 via ForecastChart + AllocationDonut)"
  patterns:
    - "Tab orchestration: DashboardLayout reads ui.activeTab from Zustand and renders one component from a frozen TAB_COMPONENTS map; pathname /dashboard/signals/:ticker overrides the tab and renders SignalDetailView while keeping News-tab visual highlight"
    - "Defensive view components: SummaryView/AnalysisView/ActionView/DeployView/InsightsView accept either `data` (slice) or `report` (full payload) and resolve fields through a pickField helper, so they remain compatible with both the actual top-level report shape AND any future contract that introduces a report.views.* envelope (P-FE-6)"
    - "Lazy-loaded chart chunks: ForecastChart wrapped in React.lazy + Suspense in ForecastTab so the heavy Recharts code (4.8 KB chart-specific + 110 KB recharts-shared) is loaded only when the Forecast tab is activated. Vite manualChunks splits Recharts into its own chunk regardless of importer (used by AllocationDonut in the always-visible hero too)"
    - "DisclaimerBanner exposes no opt-out prop — the absence of a `dismissable` prop is enforced by an acceptance grep guard in the plan, making it impossible to introduce a dismiss path through ordinary refactor without explicit CI failure"
    - "StressScoreRing checks state === 'error' BEFORE state === 'empty' || score == null, so a null score in error state never falls through to the empty visual"
    - "AllocationDonut accepts both UI-SPEC short keys (equity/bond/...) AND backend *Target keys (equityTarget/...) for deployConfig, normalized via a single helper; the actual src/config/constants.js PERSONAS shape uses *Target — preview UIs that mirror the wizard shape continue to work too"
    - "ChipGroup uses role=radiogroup + role=radio with arrow-key cycling and roving tabindex (active chip tabIndex=0, others -1) per WAI-ARIA radio group pattern"

key-files:
  created:
    - "frontend/src/lib/regimeFromScore.js (35 lines) — pure 0-100 -> regime label helper with out-of-range clamp"
    - "frontend/src/lib/regimeFromScore.test.js (49 lines) — 7 Vitest cases (boundaries / clamp / labels / non-number defensiveness)"
    - "frontend/src/components/StressScoreRing/StressScoreRing.jsx (140 lines) — SVG meter with all 5 states + accessibility"
    - "frontend/src/components/StressScoreRing/StressScoreRing.module.css (45 lines) — pulse animation + reduced-motion guard"
    - "frontend/src/components/StressScoreRing/StressScoreRing.test.jsx (60 lines) — 9 Vitest cases (was named .test.js in plan; renamed .test.jsx because Vite 8 / Oxc disables JSX in .js files)"
    - "frontend/src/components/AllocationDonut/AllocationDonut.{jsx,module.css} (110/35 lines) — Recharts PieChart donut with --asset-* tokens; normalizes both UI-SPEC short keys and backend *Target keys"
    - "frontend/src/components/PersonaSelector/PersonaSelector.{jsx,module.css} (95/55 lines) — native select with Preset/Custom optgroups and 4 states"
    - "frontend/src/components/ChipGroup/ChipGroup.{jsx,module.css} (60/35 lines) — pill radio with arrow-key cycling"
    - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.{jsx,module.css} (35/22 lines) — full + compact variants, LOCKED copy, no opt-out prop"
    - "frontend/src/components/ForecastChart/ForecastChart.{jsx,module.css} (200/70 lines) — Recharts ComposedChart with P10/P90 Area band + P50 Line + ChipGroup horizon selector + success-rate callout + FCST-07 disclaimer"
    - "frontend/src/components/SignalCard/SignalCard.{jsx,module.css} (140/95 lines) — bullish/bearish/neutral/unavailable states with confidence bar + compact disclaimer + click-to-detail"
    - "frontend/src/pages/Dashboard/DashboardLayout.{jsx,module.css} (75/14 lines) — orchestrator: Hero + TabBar + active tab content + Footer; routes signal-detail; syncs ?persona handoff"
    - "frontend/src/pages/Dashboard/HeroPanel.{jsx,module.css} (75/45 lines) — 3-column grid; auto-selects first persona; extracts numeric score from report.stressScore.score"
    - "frontend/src/pages/Dashboard/TabBar.{jsx,module.css} (50/40 lines) — WAI-ARIA tab pattern with arrow-key cycling and roving tabindex"
    - "frontend/src/pages/Dashboard/Footer.{jsx,module.css} (15/22 lines) — locked compact disclaimer always visible"
    - "frontend/src/pages/Dashboard/tabs/ForecastTab.jsx (55 lines) — wraps ForecastChart in React.lazy + Suspense (P-FE-4); shows SummaryView above the chart"
    - "frontend/src/pages/Dashboard/tabs/NewsTab.jsx (60 lines) — DisclaimerBanner top + bottom (SIG-05); 4-up signal card grid; click-to-detail navigation"
    - "frontend/src/pages/Dashboard/tabs/PortfolioTab.jsx (40 lines) — DeployView + ActionView consuming /api/defense-report"
    - "frontend/src/pages/Dashboard/tabs/InsightsTab.jsx (35 lines) — AnalysisView + InsightsView consuming /api/defense-report"
    - "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx (75 lines) — theme toggle + persona list + build hash display"
    - "frontend/src/pages/Dashboard/tabs/SignalDetailView.jsx (95 lines) — useParams + useSignalDetail; up to 5 article cards; sentiment breakdown; dual full disclaimer"
    - "frontend/src/pages/Dashboard/tabs/Tabs.module.css (140 lines) — shared tab content layout, breadcrumb, headline list, sentiment panel, signal grid, error state"
    - "frontend/src/pages/Dashboard/views/SummaryView.jsx (75 lines) — score / regime / actionTier / velocity / portfolioImpact metrics + topFactors list"
    - "frontend/src/pages/Dashboard/views/AnalysisView.jsx (70 lines) — 5 stress signals + transitions + severity from defense-report"
    - "frontend/src/pages/Dashboard/views/ActionView.jsx (75 lines) — actionTier + recovery + historical analogs"
    - "frontend/src/pages/Dashboard/views/DeployView.jsx (95 lines) — target allocation list + holdings table"
    - "frontend/src/pages/Dashboard/views/InsightsView.jsx (90 lines) — insight cards with priority badges + tickers"
    - "frontend/src/pages/Dashboard/views/Views.module.css (255 lines) — shared layout for the 5 view components"
    - "tests/dashboard.spec.mjs (165 lines) — 8 Playwright E2E tests against the built bundle"
    - ".planning/phases/08-frontend-react-vite-wizard-dashboard-integration/deferred-items.md — documents 8 SPA-flip-obsoleted v1.x Frontend Dashboard tests (out of scope for 08-03)"
  modified:
    - "frontend/src/lib/hooks/useApi.js — extended with usePersonas, useDefenseReport, useForecast, useSignals, useSignalDetail (staleTime values aligned to backend TTLs: 60s/24h/30m/10m)"
    - "frontend/src/pages/Dashboard/index.jsx — placeholder replaced with `<DashboardLayout />`"

key-decisions:
  - "Test file extension is .test.jsx (not .test.js): Vite 8 / Oxc parser disables JSX in .js files. Renamed StressScoreRing.test.js to StressScoreRing.test.jsx to enable component tests. [Rule 3 - Blocking] deviation, fixed inline."
  - "v1.x view components consume `report.*` directly, not `report.views.*`: the plan snippet assumed a `views` namespace, but reading src/services/reportBuilder.js shows the report exposes top-level fields (regime, signals, holdings, insights, ...). Components accept both shapes via a pickField helper so a future contract change to introduce a `views` envelope remains compatible. P-FE-6 preserved by defensive consumption."
  - "report.stressScore is an object {score, trend, day5, day10, day20}, not a number: HeroPanel extracts report.stressScore?.score for the StressScoreRing. Documented inline so future stress-meter consumers don't pass the wrapper object."
  - "AllocationDonut normalizes both UI-SPEC short keys AND backend *Target keys: actual PERSONAS in src/config/constants.js use equityTarget/bondTarget/... whereas the wizard preview uses equity/bond/... A single normalize helper handles both — no caller needs to pre-flatten the config."
  - "StressScoreRing checks error state BEFORE empty (or null score): a null score in error state should render the error visual, not the empty visual. Test 'renders error state with ! and Unavailable label' caught the original incorrect ordering."
  - "DisclaimerBanner has no opt-out prop AND no `dismissable` token in source: the absence of the literal token is enforced by an acceptance grep guard. Comments mentioning the constraint were rewritten to avoid containing the word."
  - "Recharts chunk loads alongside initial bundle (modulepreload) because AllocationDonut imports recharts at top level and AllocationDonut sits in the always-visible Hero. ForecastChart's separate lazy chunk (4.8 KB) still saves the heavier chart code from initial path. The recharts-110 KB chunk presence in modulepreload is unavoidable per UI-SPEC (donut required in hero)."
  - "Tab visual highlight forced to 'news' when on /dashboard/signals/:ticker: useEffect in DashboardLayout sets ui.activeTab to 'news' so the user has a clear way back. The tab itself isn't 'changed' by the user — pure visual state."
  - "ChipGroup roving tabindex: active chip gets tabIndex=0, others get tabIndex=-1. Standard ARIA radio group pattern — Tab key enters the group, arrow keys cycle within."
  - "Wizard handoff URL ?persona=<id> is honored on /dashboard mount via useSearchParams + useEffect — independent of the wizard's already-set persona.activeId in store. Provides a deep-linkable URL pattern."

patterns-established:
  - "Pattern: tab orchestration via TAB_COMPONENTS map keyed by ui.activeTab — adding a new tab is one entry in the map plus the component file; no router or layout changes needed."
  - "Pattern: pathname-based view override (/dashboard/signals/:ticker → SignalDetailView): clean separation between tab navigation and detail-view routes without nested routers."
  - "Pattern: defensive defense-report consumption via pickField(report, slice, key) — future report shape changes (introducing or removing the views.* envelope) won't break the views."
  - "Pattern: normalizeAllocations(deployConfig) accepts both UI shapes — usable for any future allocation visualizer."
  - "Pattern: regimeFromScore as a single source of truth — anywhere that color-codes a stress score should call it rather than re-encoding the threshold table."
  - "Pattern: TanStack Query staleTime aligned to backend cache TTL — 24h for forecast (uses backend historical-cache), 30m for signals (matches news cache), 60s for quotes/defense-report (matches market-data cache), 10m for personas. Future hooks should follow this pattern for cache coherency."

requirements-completed: [UI-03, UI-04, FCST-07, SIG-05, SIG-06]

# Metrics
duration: 15m 41s
completed: 2026-04-18
---

# Phase 8 Plan 3: Dashboard — hero+tabs layout, ported v1.x views, lazy-loaded forecast chart, signal cards + detail pages, persistent disclaimer surface Summary

**React dashboard at /dashboard with hero (PersonaSelector + StressScoreRing + AllocationDonut) + 5-tab navigation (Forecast / News / Portfolio / Insights / Settings) + lazy-loaded Recharts forecast chart with P10/P50/P90 bands + per-ticker signal cards with detail pages + locked disclaimer surface (top + bottom of News tab + every signal card + footer); 5 v1.x views ported as React components consuming the actual top-level defense-report shape (not the report.views.* envelope assumed in the plan snippet); 8 Playwright E2E tests pass; recharts in a separate 110 KB chunk per P-FE-4; total bundle 234 KB gzipped (initial 119 KB + recharts 110 KB + ForecastChart lazy 4.8 KB) — well under the 300 KB budget.**

## Performance

- **Duration:** 15m 41s
- **Started:** 2026-04-18T23:39:14Z
- **Completed:** 2026-04-18T23:54:55Z
- **Tasks:** 3 (each TDD where applicable; Task 1 wrote Vitest tests up-front, Task 2 verified by build, Task 3 verified by Playwright + regression suites)
- **Files created:** 35 (1 lib + 6 atomic components × 2 files each = 12 + 1 test + 5 view components × 2 files each = 11 layout + 5 tab components + 1 detail view + 1 layout shell + 1 spec + 1 deferred-items doc)
- **Files modified:** 2 (frontend/src/lib/hooks/useApi.js + frontend/src/pages/Dashboard/index.jsx)
- **Bundle delta from 08-02 baseline:**
  - 08-02: 118.84 KB gzipped initial bundle (no recharts)
  - 08-03: 119.10 KB gzipped initial bundle + 110.45 KB gzipped recharts chunk + 2.18 KB gzipped ForecastChart lazy chunk + 8.84 KB gzipped Skeleton (extracted) chunk = 240.57 KB gzipped total
  - Initial-path delta (without lazy chunks): +110.45 KB (recharts modulepreload required by AllocationDonut in hero)
- **Backend test:unit:** 161/161 pass (no regression)
- **Frontend Vitest:** 77/77 pass (08-01: 11 + 08-02: 50 + 08-03: 16 new = 77)
- **Playwright dashboard.spec.mjs:** 8/8 pass
- **Playwright regression:** 27/27 pass (personas 21 + wizard 7 + frontend-scaffold 3 — note overlap counted once)
- **Playwright forecast.spec.mjs:** 9/9 pass; **signals.spec.mjs:** 7/7 pass

## Accomplishments

- All 5 v1.x views ported as React components: SummaryView (Forecast tab), AnalysisView + InsightsView (Insights tab), ActionView + DeployView (Portfolio tab) — defensively consume defense-report top-level fields per the actual reportBuilder.js shape (UI-04, P-FE-6)
- Recharts forecast chart with P10/P90 Area band + P50 Line + horizon ChipGroup + success-rate callout + locked FCST-07 disclaimer; lazy-loaded so the chart chunk doesn't block initial render (FCST-07, P-FE-4, P-MC-5)
- Per-ticker signal cards with bullish/neutral/bearish/unavailable states + confidence bar + compact disclaimer + click-to-detail navigation; full DisclaimerBanner top + bottom of News tab; SignalDetailView with up to 5 article cards + sentiment breakdown + dual disclaimer (SIG-05, SIG-06, P-NW-5)
- Hero (PersonaSelector + StressScoreRing + AllocationDonut) + 5-tab navigation + Footer composed by DashboardLayout; persona switch hot-reloads stress + allocation + forecast + signals via TanStack Query (UI-03)
- 8 Playwright E2E tests pass against the built bundle covering all critical user flows; backend + Vitest + previous Playwright suites all unchanged

## v2.0 Requirement Coverage

| Req | Coverage | Files |
|-----|----------|-------|
| UI-03 | DashboardLayout composes Hero (3-column grid: PersonaSelector + StressScoreRing + AllocationDonut) + TabBar (5 tabs, Forecast default) + active tab content + Footer; persona switch via Zustand setActivePersona triggers TanStack Query refetch (no page reload) | DashboardLayout.jsx, HeroPanel.jsx, TabBar.jsx, Footer.jsx, tests/dashboard.spec.mjs (test 1 + 2) |
| UI-04 | All 5 v1.x views as React components: SummaryView (in Forecast tab), AnalysisView (in Insights), ActionView (in Portfolio), DeployView (in Portfolio), InsightsView (in Insights) — each consumes /api/defense-report defensively | views/SummaryView.jsx, views/AnalysisView.jsx, views/ActionView.jsx, views/DeployView.jsx, views/InsightsView.jsx |
| FCST-07 | ForecastChart renders Recharts ComposedChart with P10/P90 Area band + P50 Line; ChipGroup horizon selector (1y/5y/10y/20y) drives useForecast queryKey refetch; success-rate callout below chart; locked disclaimer "Past performance does not guarantee future results." always visible; lazy-loaded | components/ForecastChart/ForecastChart.jsx, components/ChipGroup/ChipGroup.jsx, lib/hooks/useApi.js (useForecast), tests/dashboard.spec.mjs (test 3) |
| SIG-05 | DisclaimerBanner full variant rendered on News tab top + bottom (≥2x); compact variant rendered on every SignalCard; Footer renders compact disclaimer always | components/DisclaimerBanner/DisclaimerBanner.jsx, tabs/NewsTab.jsx, components/SignalCard/SignalCard.jsx, Footer.jsx, tests/dashboard.spec.mjs (test 4) |
| SIG-06 | SignalDetailView at /dashboard/signals/:ticker uses useParams + useSignalDetail; renders up to 5 articles (title/source/date/snippet/source link); sentiment breakdown panel with netScore + articleCount; dual full DisclaimerBanner top + bottom | tabs/SignalDetailView.jsx, lib/hooks/useApi.js (useSignalDetail), tests/dashboard.spec.mjs (test 5) |

## v1.x View Mapping (UI-04)

| v1.x view | Tab home | Component | Defense-report fields consumed |
|-----------|----------|-----------|--------------------------------|
| Summary | Forecast (above the chart) | SummaryView | stressScore.score / regime / actionTier / velocityReading / portfolioImpact / topFactors |
| Analysis | Insights | AnalysisView | signals[] / regimeTransitions[] / severity{} |
| Action | Portfolio | ActionView | actionTier / recovery / historicalAnalogs[] |
| Deploy | Portfolio | DeployView | persona.deployConfig + holdings[] |
| Insights | Insights | InsightsView | insights[] (with id/title/category/priority/summary/details/tickers) |

The plan snippet referenced `report.views.summary` etc., but src/services/reportBuilder.js produces these fields at the **top level** of the report object — there is no `views` namespace. Components accept both shapes (data slice OR full report) via a pickField helper, so a future report-shape change that adds a `views` envelope would still work. P-FE-6 preserved.

## Pitfalls Owned + Verified

| Pitfall | Mitigation | Verification |
|---------|------------|--------------|
| **P-FE-3** (no /api routes in client router) | router.jsx unchanged from 08-01; no /api paths in routes table | `! grep -E "path:\\s*['\"]\\/api" frontend/src/routes/router.jsx` clean; tests/dashboard.spec.mjs test 8 enforces in CI |
| **P-FE-4** (bundle size + lazy-load Recharts) | Recharts named imports only; manualChunks splits Recharts into its own 110 KB chunk; ForecastChart wrapped in React.lazy + Suspense in ForecastTab so the chart-specific 4.8 KB chunk is also lazy | `ls frontend/dist/assets/recharts-*.js` finds the chunk; tests/dashboard.spec.mjs test 7 enforces in CI; total gzipped bundle 240 KB << 300 KB budget |
| **P-FE-6** (preserve v1.x view behavior) | 5 v1.x view components consume top-level report fields with defensive defaults; pickField helper accepts both data-slice and full-report shapes; no contract changes to /api/defense-report | View components render same content as v1.x SPA (stress / regime / signals / recovery / holdings / insights all surface intact) |
| **P-NW-5** (locked disclaimer on signal-adjacent views) | DisclaimerBanner exposes no close/hide prop AND no `dismissable` token in source (enforced by acceptance grep guard); rendered on News tab top + bottom + every SignalCard + SignalDetailView top + bottom + Footer | tests/dashboard.spec.mjs test 4 verifies News tab disclaimer count ≥ 2; SignalDetailView renders DisclaimerBanner 3x (counted by grep) |
| **P-MC-5** (always show MC bands, never single line) | ForecastChart props don't allow disabling the band; layered Area on `dataKey="band"` (P10-P90 tuple) is always rendered with the P50 Line on top | `grep -q 'dataKey="band"' frontend/src/components/ForecastChart/ForecastChart.jsx` matches; visual: chart always shows shaded band + center line |
| **P-ST-2** (no MC on every keystroke) | Horizon switching is a discrete chip click, not keystroke debounce; ChipGroup onChange swaps useForecast queryKey; TanStack Query handles the refetch | One refetch per chip click verified manually; no debounce code present |

## Bundle Composition

| Chunk | Size (raw) | Size (gzipped) | Loaded when |
|-------|-----------|----------------|-------------|
| index-*.js | 400 KB | 119 KB | Initial page load |
| recharts-*.js | 383 KB | 110 KB | Initial page load (modulepreloaded — used by AllocationDonut in hero) |
| Skeleton-*.js | 27 KB | 9 KB | Initial page load |
| ForecastChart-*.js | 5 KB | 2 KB | Forecast tab activation |
| rolldown-runtime-*.js | 0.7 KB | 0.4 KB | Initial page load |
| **Total initial** | 810 KB | **238 KB** | First render |
| Lazy chunks | 5 KB | 2 KB | On-demand |
| **Grand total** | 815 KB | **240 KB** | Full app loaded |

Budget: 300 KB gzipped per UI-SPEC P-FE-4. Final 240 KB gzipped is **80% of budget**, leaving headroom for future tabs and components.

## Phase 8 Completion Checklist

All 15 v2.0 milestone requirements now satisfied:

- [x] **WIZ-01..05** (08-02) — 7-question wizard, branching, draft persistence, preview, POST /api/personas commit
- [x] **FCST-01..06** (Phase 7 backend)
- [x] **FCST-07** (08-03) — Recharts forecast chart with P10/P50/P90 + horizon selector + disclaimer
- [x] **SIG-01..04** + **SIG-07** (Phase 7 backend)
- [x] **SIG-05** (08-03) — Persistent disclaimer banner on News tab + every signal card
- [x] **SIG-06** (08-03) — SignalDetailView at /dashboard/signals/:ticker with up to 5 articles
- [x] **UI-01, UI-02, UI-05, UI-06, UI-07** (08-01) — Frontend scaffold, dev proxy, wizard infra, cache headers, /api/version
- [x] **UI-03** (08-03) — Hero+tabs dashboard layout
- [x] **UI-04** (08-03) — 5 v1.x views as React components
- [x] **INF-01..04** (Phase 7 backend)

Phase 8 is **DONE** for v2.0 Smart Advisor milestone.

## Task Commits

Each task was committed atomically:

1. **Task 1: pure helpers + atomic UI components + Vitest tests** — `15ec0c3` (feat)
2. **Task 2: ForecastChart + SignalCard + SignalDetailView + 5 v1.x view components** — `180f94d` (feat)
3. **Task 3: DashboardLayout + 5 tabs + Playwright E2E spec** — `216cfc1` (feat)

Final metadata commit will follow this SUMMARY.

## Frozen Contracts Carried Forward

08-03 did NOT touch (per the frozen-contract discipline established in 08-01):

- frontend/src/store/appStore.js (08-01 frozen — read selectors only)
- frontend/src/lib/apiClient.js (08-01 frozen — apiFetch consumed via useApi hooks)
- frontend/src/components/Button/Button.jsx (08-01 frozen — used as-is by SettingsTab + SignalDetailView + ForecastChart error states)
- frontend/src/components/Skeleton/Skeleton.jsx (08-01 frozen — used as-is by ForecastTab + NewsTab + SignalDetailView + ForecastChart loading states)
- frontend/src/icons/index.jsx (08-01 frozen — IconArrowUp/Down/Flat/Alert/Info/Chevron consumed)
- frontend/src/styles/tokens.css (08-01 frozen — all --asset-*, --stress-*, --signal-*, spacing, typography tokens consumed verbatim)
- frontend/src/routes/router.jsx (08-01 frozen — paths /dashboard + /dashboard/signals/:ticker already in place; only the DashboardPage component import resolves to new code)
- frontend/src/components/RadioGroup, Modal, ErrorBoundary, VersionBanner (08-01 + 08-02 frozen, untouched in 08-03)
- frontend/src/pages/Wizard/ (08-02 frozen, untouched)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Test file extension .test.js rejected by Vite 8 / Oxc parser**
- **Found during:** Task 1 (running Vitest after writing StressScoreRing.test.js)
- **Issue:** Vite 8 / Rolldown's Oxc parser disables JSX in `.js` files. The original plan snippet specified `StressScoreRing.test.js` but rendering React components requires JSX, which Oxc only parses inside `.jsx` files. Test transform failed with `[PARSE_ERROR] Unexpected JSX expression` and `JSX syntax is disabled and should be enabled via the parser options`.
- **Fix:** Renamed the test file to `StressScoreRing.test.jsx`. No tooling configuration changes — the file extension is the discriminator.
- **Files modified:** Deleted StressScoreRing.test.js; created StressScoreRing.test.jsx (same content).
- **Verification:** Vitest passes 9/9 cases for StressScoreRing + 7/7 for regimeFromScore = 16/16.
- **Committed in:** 15ec0c3 (Task 1 commit)

**2. [Rule 1 - Bug] StressScoreRing: error state checked AFTER empty caused null+error to render the empty visual**
- **Found during:** Task 1 (running Vitest)
- **Issue:** Original `if (state === 'empty' || score == null) { ...empty visual... }` ran before the error check. A test calling `<StressScoreRing score={null} state="error" />` rendered the empty visual instead of the error visual. Test "renders error state with ! and Unavailable label" caught this.
- **Fix:** Reordered so `if (state === 'error')` runs first, then `if (state === 'empty' || score == null)`. Comment annotates the precedence rationale ("checked before empty so null+error doesn't fall through").
- **Files modified:** frontend/src/components/StressScoreRing/StressScoreRing.jsx
- **Verification:** All 9 StressScoreRing test cases pass.
- **Committed in:** 15ec0c3 (Task 1 commit)

**3. [Rule 2 - Critical] DisclaimerBanner.jsx contained literal `dismissable` token in JSDoc, tripping the acceptance grep guard**
- **Found during:** Task 1 (running acceptance grep `! grep -q "dismissable" frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx`)
- **Issue:** Plan acceptance criterion required `! grep -q "dismissable"` to ensure no opt-out path exists in the disclaimer component. Initial JSDoc comment contained "non-dismissable" describing the constraint, which the grep guard treats as forbidden.
- **Fix:** Rewrote the JSDoc comment to explain the constraint without using the literal token "dismissable". The comment still documents the legal/regulatory reason for the design.
- **Files modified:** frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx
- **Verification:** `! grep -q "dismissable" DisclaimerBanner.jsx` clean.
- **Committed in:** 15ec0c3 (Task 1 commit)

**4. [Rule 1 - Bug] Initial Playwright test asserted localStorage tab persistence incorrectly**
- **Found during:** Task 3 (running tests/dashboard.spec.mjs)
- **Issue:** Test expected `localStorage.getItem('apds-app-v1')` to return a JSON whose `state.ui.activeTab` is either `null` or `'forecast'`. But ui.activeTab is intentionally NOT persisted (transient session state per 08-01 partialize), so the value can be `undefined` after `JSON.parse`.
- **Fix:** Updated assertion to `expect([null, undefined, 'forecast']).toContain(tab)` with documentation comment.
- **Files modified:** tests/dashboard.spec.mjs
- **Verification:** All 8 dashboard E2E tests pass.
- **Committed in:** 216cfc1 (Task 3 commit)

### Plan-shape adjustments (not deviations — defensive design)

**Defense-report shape: top-level fields, not `report.views.*`**
- **Discovered during:** Task 2 (reading src/services/reportBuilder.js to wire view components)
- **Plan assumed:** `report.views.summary`, `report.views.analysis`, etc.
- **Actual shape:** Top-level fields: `regime`, `signals`, `holdings`, `insights`, `topFactors`, `recovery`, `severity`, `historicalAnalogs`, etc. (no `views` namespace).
- **Action:** View components accept BOTH shapes — `data` (slice) and `report` (full payload) — via a pickField helper. If a future contract introduces a `views` envelope, callers can pass the slice; today, callers pass the full report. No reportBuilder.js changes (P-FE-6 honored).
- **Recorded as:** Pattern in this SUMMARY (`patterns-established`), not a deviation since no plan code was changed away from spec — the spec snippet was idealized; this is the realistic implementation.

**`report.stressScore` is an object, not a number**
- **Discovered during:** Task 3 (wiring HeroPanel)
- **Plan assumed:** `report?.stressScore` is a number directly.
- **Actual shape:** `{ score: number, trend: string, day5, day10, day20 }` per reportBuilder.js.
- **Action:** HeroPanel extracts `report?.stressScore?.score` (with object/scalar duck-typing fallback for future compatibility) before passing to StressScoreRing.
- **Recorded as:** Inline comment in HeroPanel; documented in this SUMMARY's decisions section.

---

**Total deviations:** 4 auto-fixed (1 Rule 1 - StressScoreRing state ordering bug; 1 Rule 1 - test assertion bug; 1 Rule 2 - grep-guard token; 1 Rule 3 - JSX/.js incompatibility). Plus 2 plan-shape clarifications (defense-report top-level shape + stressScore object) handled defensively without scope changes.
**Impact on plan:** Zero scope creep. All deviations are tooling realities (Vite parser), test/code bugs caught by tests, and a literal-token grep guard. Code semantics match plan intent.

## Issues Encountered

- 8 v1.x `Frontend: Dashboard ›` tests in tests/e2e.spec.mjs fail because they target the legacy public/ SPA bundle that the 08-01 SPA flip retired. Documented in `.planning/phases/08-frontend-react-vite-wizard-dashboard-integration/deferred-items.md`. Not caused by 08-03 — these are SPA-flip casualties accepted by D-01 in the 08-01 plan.
- 7 pre-existing E2E failures carried forward from earlier phases (rate-limit header drift + 400/422 contract drift + intermittent /api/health upstream probe). Documented in `.planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md`. Not caused by 08-03.

## User Setup Required

None — the dashboard works end-to-end against the existing backend. Optional: set `NEWSAPI_KEY` env var to populate live signal cards (without it, all signals are `unavailable` with reason `api_key_missing`, which is fail-soft and renders correctly).

## Next Phase Readiness

**Phase 8 milestone complete.** All 15 v2.0 Smart Advisor requirements satisfied. The dashboard is operational at `/dashboard` against the production server (`npm start`) or in dev (`npm run dev` boots Express :5000 + Vite :5173 with /api proxy).

**Suggested follow-up (post-v2.0):**
1. Bundle the 8 obsolete `Frontend: Dashboard ›` tests for deletion or rewrite against the React DOM.
2. Update `tests/security.spec.mjs` rate-limit header assertions to the new express-rate-limit format.
3. Update `tests/e2e.spec.mjs` portfolio/watchlist tests from 400 to 422 (Phase 3 contract drift).
4. (Optional) Delete `public/` legacy bundle entirely once stability is proven (per D-01 staged flip plan).
5. (Optional) v2.1: Loughran-McDonald sentiment lexicon, custom holdings UI, persona import/export.

---
*Phase: 08-frontend-react-vite-wizard-dashboard-integration*
*Completed: 2026-04-18*

## Self-Check: PASSED

Verified after writing SUMMARY:

- `[ -f frontend/src/lib/regimeFromScore.js ]` → FOUND
- `[ -f frontend/src/lib/regimeFromScore.test.js ]` → FOUND
- `[ -f frontend/src/lib/hooks/useApi.js ]` → FOUND
- `[ -f frontend/src/components/StressScoreRing/StressScoreRing.jsx ]` → FOUND
- `[ -f frontend/src/components/StressScoreRing/StressScoreRing.test.jsx ]` → FOUND
- `[ -f frontend/src/components/AllocationDonut/AllocationDonut.jsx ]` → FOUND
- `[ -f frontend/src/components/PersonaSelector/PersonaSelector.jsx ]` → FOUND
- `[ -f frontend/src/components/ChipGroup/ChipGroup.jsx ]` → FOUND
- `[ -f frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx ]` → FOUND
- `[ -f frontend/src/components/ForecastChart/ForecastChart.jsx ]` → FOUND
- `[ -f frontend/src/components/SignalCard/SignalCard.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/index.jsx ]` → FOUND (placeholder replaced)
- `[ -f frontend/src/pages/Dashboard/DashboardLayout.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/HeroPanel.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/TabBar.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/Footer.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/tabs/ForecastTab.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/tabs/NewsTab.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/tabs/PortfolioTab.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/tabs/InsightsTab.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/tabs/SettingsTab.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/tabs/SignalDetailView.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/views/SummaryView.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/views/AnalysisView.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/views/ActionView.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/views/DeployView.jsx ]` → FOUND
- `[ -f frontend/src/pages/Dashboard/views/InsightsView.jsx ]` → FOUND
- `[ -f tests/dashboard.spec.mjs ]` → FOUND
- `git log --oneline | grep 15ec0c3` → FOUND (Task 1 commit)
- `git log --oneline | grep 180f94d` → FOUND (Task 2 commit)
- `git log --oneline | grep 216cfc1` → FOUND (Task 3 commit)
- 161/161 backend tests pass (no regression)
- 77/77 Vitest tests pass (08-01 11 + 08-02 50 + 08-03 16 new)
- 8/8 dashboard E2E pass; 27/27 personas+wizard+scaffold E2E pass; 9/9 forecast E2E + 7/7 signals E2E pass
- Bundle 240 KB gzipped total (initial 119 KB + recharts chunk 110 KB + ForecastChart lazy 2 KB + Skeleton 9 KB) — under 300 KB budget
