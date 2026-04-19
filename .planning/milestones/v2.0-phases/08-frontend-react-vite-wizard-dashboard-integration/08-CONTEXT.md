# Phase 8: Frontend — React+Vite, Wizard, Dashboard, Integration - Context

**Gathered:** 2026-04-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Users interact with APDS through a new React 19 + Vite 8 SPA. Delivers: (1) `frontend/` scaffold with Vite dev proxy + prod build, (2) 7-question Investment Strategy Wizard that creates custom personas via v1.1 `POST /api/personas`, (3) hero+tabs dashboard surfacing stress/forecast/news/portfolio/insights, (4) Recharts P10/P50/P90 forecast chart using Phase 7 `/api/forecast/*` endpoints, (5) signals panel + per-ticker detail pages with persistent "Not investment advice" banner, (6) SPA flip with differentiated cache headers + `/api/version` stale-bundle detection. Handles 15 requirements: WIZ-01..05, UI-01..07, FCST-07, SIG-05 + SIG-06. Out of scope: any backend service work (Phase 7), Loughran-McDonald lexicon, custom holdings, mobile-specific UX.

</domain>

<decisions>
## Implementation Decisions

### Wizard Question Structure
- **Q1 Age:** 4 buckets — 18-29 / 30-44 / 45-59 / 60+ (drives branching + deployConfig tilt)
- **Q2 Capital:** 6 bands ($10K / $100K / $1M / $10M / $100M / $1B+) + custom numeric input
- **Q3 Horizon:** 3 options (short <5y / medium 5-15y / long >15y)
- **Q4 Downturn reaction:** 3 options (sell everything / hold / buy more)
- **Q5 Goal:** dropdown (retirement / house / education / wealth building / income)
- **Q6 Investor type:** radio (retail / institutional) — default retail
- **Q7 Experience:** 3 options (none / some / extensive) — extensive → `investorType=institutional` override
- **Branching logic (WIZ-04):**
  - If age=60+, hide "aggressive" riskTolerance option in preview, force moderate at most
  - If age=18-29, add optional Q5.1 asking retirement horizon (40y / 30y / custom)
- **Mapping function `mapAnswersToPersona`** (pure, exported for unit testing):
  - `riskTolerance`: combines age + downturn + horizon. Age ≥60 → max moderate. If downturn=sell → conservative. If downturn=buy_more AND horizon=long → aggressive. Default moderate.
  - `capital`: Q2 value (parsed number)
  - `investorType`: Q6 radio, overridden to institutional if Q7=extensive
  - 5+ canonical archetype unit test: 5 distinct `{age, capital, riskTolerance, investorType}` triples from 5 test personas → assert 5 distinct results (forces non-trivial mapping, P-WZ-1)

### Dashboard Layout
- **Hero** (always visible above tabs, ~140px tall):
  - Left: Persona selector dropdown (GET /api/personas list)
  - Center: Big Stress Score ring (0-100 circle, color-coded regime)
  - Right: Allocation donut chart (mini, from persona.deployConfig)
- **Tabs** (5 tabs, default Forecast):
  - **Forecast**: Recharts AreaChart with P10/P50/P90, horizon selector (1y/5y/10y/20y), success-rate headline, disclaimer — consumes `/api/forecast/persona/:personaId`
  - **News/Signals**: Per-ticker cards bullish/neutral/bearish, click → detail page with top 3-5 headlines + sentiment breakdown. Persistent "Not investment advice" banner visible on all News tab views (SIG-05)
  - **Portfolio**: Existing portfolio CRUD (create/edit/delete/stress-test) — ports from v1.x Deploy/Action views
  - **Insights**: Market insights content (buildInsights from v1.0)
  - **Settings**: Theme toggle + persona list + GET /api/version display
- **v1.x view integration (UI-04):** Summary view content merges into Forecast tab (stress score is already in hero). Analysis/Action/Deploy/Insights each become their own React components within respective tabs.

### Color Theme
- Dark mode default; light mode via `prefers-color-scheme` + manual toggle in Settings. Theme preference persists in Zustand (localStorage slice).

### Frontend State & Data Fetching
- **API client:** Native `fetch` + `frontend/src/lib/apiClient.js` wrapper. Retry on 429 with exponential backoff (max 3 retries, 1s/2s/4s). Throws `ApiError` with status + code + message for UI handling.
- **TanStack Query:** Every backend endpoint = React Query hook. Naming: `useHealth`, `useDefenseReport(personaId)`, `usePortfolios`, `useForecast(personaId, horizon)`, `useSignals()`, `useSignalDetail(ticker)`, `usePersonas`. Cache `staleTime` matches backend TTL: quotes 60s, forecast 24h (uses historical cache), news 30min, personas 10min.
- **Zustand store** `frontend/src/store/appStore.js` with slices: `wizard` (draft answers, step, visited), `persona` (activeId, activeObject), `ui` (theme, activeTab). Persist `wizard.draft` + `ui.theme` to localStorage via `zustand/middleware/persist`.
- **Error handling:** `ErrorBoundary` at top of App; API errors surface via `react-hot-toast` or Sonner (choose whichever has simpler API). 404/403 render inline in affected component, not toast.

### SPA Flip Strategy
- **Staged flip** via `USE_LEGACY_SPA` env var (default `false` → serve new frontend):
  - `frontend/dist/` (default)
  - `public/` (legacy fallback when `USE_LEGACY_SPA=true`)
- `server.js` reads env var at startup, logs which bundle is served
- Cache headers (UI-06): `no-cache, must-revalidate` on `index.html`; `max-age=31536000, immutable` on `/assets/*`
- `/api/version` endpoint (UI-07) returns build hash derived from `frontend/dist/.vite/manifest.json` or computed at build time; frontend fetches on load + polls every 5min, shows toast banner "New version available — refresh" on mismatch
- After ~1 week stable: delete `public/` entirely (out of scope for Phase 8 — v2.0.1 or manual)

### Testing Strategy
- **Vitest** for components + hooks (`frontend/src/**/*.test.{js,jsx}`) — fast unit tests
- **Playwright** for wizard flow + dashboard integration (extend existing `tests/` directory)
- **Regression guard:** existing v1.0 + v1.1 Playwright suites (tests/e2e.spec.mjs, tests/personas.spec.mjs, tests/security.spec.mjs) still pass against new SPA (they hit /api/* which is unchanged)
- CI grep for `VITE_NEWSAPI_KEY` leak prevention — `! grep -r "VITE_NEWSAPI_KEY" frontend/src/ frontend/.env*`

### Dev Workflow
- `npm run dev` at project root → `concurrently` starts Express :5000 + Vite :5173
- Vite proxies `/api/*` to Express — user hits `:5173` in dev
- `npm run build` → `cd frontend && npm run build` → `frontend/dist/`
- `npm start` → serves frontend/dist/ via Express on :5000 (or USE_LEGACY_SPA=true for fallback)

### Build Output
- `frontend/vite.config.js`: `outDir: 'dist'`, base `/`, proxy config for dev
- Express `static(frontend/dist)` in server.js with SPA fallback `app.get('*', (req, res) => res.sendFile(frontend/dist/index.html))` — must be AFTER `/api` router mount

### Claude's Discretion
- Exact React component names (PascalCase, semantic)
- CSS approach: Tailwind vs CSS modules vs vanilla CSS — **default to CSS modules** (simpler, no new build tooling, Vite handles natively; Tailwind adds config overhead)
- Exact disclaimer banner wording (must include "Not investment advice")
- Color scheme (financial-dashboard aesthetic — pick reasonable dark palette with stress-regime colors)
- Typography choices (system fonts preferred for zero external load)
- Icon library (Heroicons via @heroicons/react or just SVG — lean: inline SVG for minimal deps)
- Folder structure within `frontend/src/` (components/, hooks/, pages/, lib/, store/ conventional)
- Exact Zod schemas for wizard steps (derive from persona schema + age/experience extensions)
- Version hash algorithm for /api/version (git commit short hash or build timestamp)

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- All Phase 7 services (forecastService, newsService, signalService) — consumed via TanStack Query hooks
- v1.1 persona CRUD: POST /api/personas receives wizard output; GET /api/personas returns combined list
- v1.0 defense-report: GET /api/defense-report?persona=ID returns full stress report (drives hero content)
- v1.0 portfolio CRUD, watchlists, quotes all unchanged
- `src/config/constants.js` PERSONAS, PRESET_HOLDINGS still authoritative

### Established Patterns
- ES modules, 2-space indent, try-catch on async
- Tests: `tests/*.spec.mjs` Playwright; new frontend: `frontend/src/**/*.test.{js,jsx}` Vitest
- JSON envelope: responses have data + `{isLive, cacheAge, dataSource, warnings}` for market data; `{disclaimer}` for signals

### Integration Points
- `server.js` — static path changes from `public/` to `frontend/dist/` (with USE_LEGACY_SPA fallback)
- `server.js` — add `/api/version` route OR put in src/routes/version.js + mount
- `package.json` — add `frontend/` postinstall hook, `dev` (concurrently), update `build` + `start`
- NEW: `frontend/` top-level directory with own `package.json`
- UNTOUCHED: all `src/services/*`, all `src/routes/*.js` except maybe `src/routes/index.js` if version endpoint goes there

</code_context>

<specifics>
- Follow TDD where reasonable — Vitest RED→GREEN for mapAnswersToPersona, wizard state transitions, apiClient retry logic
- Use React 19's native form actions where appropriate (wizard submission)
- Avoid large component libraries (MUI, Chakra) per research anti-deps — build lean custom components + CSS modules
- Recharts `AreaChart` + two `<Area>` components with array dataKey = P10/P90 (research confirmed pattern)
- Persist wizard draft to localStorage under key `apds-wizard-draft-v1` (versioned per W-? future)

</specifics>

<deferred>
## Deferred Ideas

- Delete `public/` legacy bundle entirely (post-v2.0 after stability period)
- Mobile-specific responsive tweaks (desktop-first — responsive basics only)
- Loughran-McDonald sentiment integration (backend v2.1)
- i18n (all text English, disclaimer hardcoded)
- Custom persona holdings UI (not in v2.0 scope — FEATURES.md defer)
- Persona import/export (v2.1+)
- Advanced chart interactions (brush/zoom/compare-personas — defer)
- Native system menu / tray integration (not applicable to web)
- PWA / offline mode (explicitly out of scope per PROJECT.md)

</deferred>
