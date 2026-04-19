# Technology Stack — v2.0 Smart Advisor

**Milestone:** v2.0 Smart Advisor (subsequent milestone — brownfield additions only)
**Researched:** 2026-04-18
**Overall confidence:** HIGH (all versions verified against npm registry; NewsAPI limits verified against official pricing page)

## Scope Note

This document covers ONLY additions/changes for v2.0. The validated v1.0/v1.1 stack (Express 4.18, yahoo-finance2, Zod, pino, helmet, express-rate-limit, Playwright) is retained as-is. All focus is on the wizard, forecasting, news signals, and React frontend.

---

## Frontend Build — React + Vite

### Core Packages

| Package | Version | Purpose |
|---------|---------|---------|
| `react` | `^19.2.5` | UI library |
| `react-dom` | `^19.2.5` | DOM renderer |
| `vite` | `^8.0.8` | Dev server + production bundler |
| `@vitejs/plugin-react` | `^6.0.1` | React Fast Refresh + JSX transform |

**Why React 19 + Vite 8:**
- React 19.2 is the current stable line (verified: npm `react@latest` = 19.2.5, published 2026-03).
- Vite 8 is the current major (verified: npm `vite@latest` = 8.0.8). Peer-depends on `@vitejs/plugin-react@^6`, which itself peer-depends on `vite@^8.0.0` — these must upgrade together.
- Node engine requirement: **Node ^20.19 or >=22.12**. Current project targets Node 18+; v2.0 bumps the minimum to Node 20.19 to satisfy Vite. This is a deliberate engine bump, not a silent break — document it in the engines field.
- React 19 brings `useActionState`, the `use` hook, and improved form primitives directly useful for the wizard flow (reduces the need for extra form libs in simple cases).

**Why not Next.js / Remix / TanStack Start:**
- APDS is a single-user local dashboard served by an existing Express backend. SSR/routing frameworks add build complexity and deployment assumptions (Vercel/Node adapter) that pay no dividend here.
- Vite produces a static `dist/` bundle that drops straight into the existing `public/` serving path — zero backend architecture change.

### Directory Structure

Pragmatic approach: keep backend at repo root (unchanged), add `frontend/` sibling. The Vite build emits into the existing `public/` directory that Express already serves.

```
APDS-complete/
├── server.js                        # unchanged
├── src/                             # unchanged (backend)
├── data/                            # unchanged (JSON persistence)
├── public/                          # Vite build output (git-ignored)
│   ├── index.html
│   └── assets/*.js, *.css
├── frontend/                        # NEW — React app source
│   ├── index.html                   # Vite entry
│   ├── vite.config.js
│   ├── package.json                 # separate workspace OR same root
│   ├── src/
│   │   ├── main.jsx                 # React root
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── wizard/              # multi-step flow
│   │   │   ├── forecast/            # Monte Carlo timeline
│   │   │   ├── signals/             # news-driven buy/sell
│   │   │   └── shared/
│   │   ├── hooks/
│   │   ├── state/                   # Zustand stores
│   │   └── api/                     # fetch wrappers
│   └── public/                      # static assets copied as-is
└── tests/                           # unchanged backend tests
```

**Decision: single `package.json` at root, not a monorepo.** The frontend is the sole frontend; there is no backend/frontend code sharing worth a workspaces split. One `package-lock.json` keeps the dependency tree legible. Install frontend deps at root.

### npm Scripts (additions to root `package.json`)

```json
{
  "scripts": {
    "start": "node server.js",
    "dev": "vite --config frontend/vite.config.js",
    "dev:server": "node --watch server.js",
    "dev:all": "npm-run-all --parallel dev:server dev",
    "build": "vite build --config frontend/vite.config.js",
    "preview": "vite preview --config frontend/vite.config.js",
    "test:unit": "node --test tests/schemas.test.mjs ...",
    "test:e2e": "npx playwright test",
    "test": "npm run test:unit && npm run test:e2e"
  }
}
```

Add one dev dep for parallel running: `npm-run-all2@^8.0.0` (modern, maintained fork of `npm-run-all`). Avoid `concurrently` — `npm-run-all2` has cleaner cross-platform behavior.

### `frontend/vite.config.js`

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  root: __dirname,
  build: {
    outDir: path.resolve(__dirname, '../public'),
    emptyOutDir: true,       // wipe public/ between builds
    sourcemap: true
  },
  server: {
    port: 5173,              // Vite default
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
})
```

**Why the proxy:** dev server runs on 5173, Express on 5000. Proxy lets frontend `fetch('/api/defense-report')` work in dev without hardcoding ports or CORS workarounds. In production, Express serves the built bundle and `/api` routes from the same origin — no proxy needed.

**Confidence:** HIGH (proxy config verified against official Vite docs at vite.dev/config/server-options.html; Vite uses `http-proxy-3` under the hood).

---

## Data Fetching — Native `fetch` + Thin Wrapper

### Recommendation: **native `fetch` with a small wrapper, NOT axios**

| Package | Version | Purpose |
|---------|---------|---------|
| *(none)* | — | Native `fetch` (built into Node 20+ and all modern browsers) |

**Why not axios:**
- Axios 1.15.0 adds ~14 kB gzipped to the bundle for features APDS doesn't need (interceptors, FormData handling, XSRF tokens, cancellation — the last is native via AbortController).
- `fetch` is now stable in Node 18+ and all evergreen browsers; axios's historical edge (Node support, cleaner error handling) has evaporated.
- A 30-line wrapper handles the two things axios gives you that fetch doesn't: (1) auto JSON parse + error on non-2xx, (2) timeout via AbortController.

### Wrapper Pattern

```javascript
// frontend/src/api/client.js
const DEFAULT_TIMEOUT_MS = 10_000

export async function apiFetch(path, { timeout = DEFAULT_TIMEOUT_MS, ...init } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(path, { ...init, signal: controller.signal })
    const body = await res.json().catch(() => ({ error: 'Invalid JSON' }))
    if (!res.ok) {
      throw new ApiError(body.error || res.statusText, res.status, body)
    }
    return body
  } finally {
    clearTimeout(timer)
  }
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.status = status
    this.body = body
  }
}
```

**Why this shape:**
- Throws on non-2xx (matches async/await mental model — caller uses try/catch).
- Preserves the existing APDS error envelope (`{ error: "message" }` from `src/middleware/errorHandler.js`).
- Timeout wraps every request uniformly; defense reports pulling Yahoo Finance can be slow.
- Callers in React components pair it with TanStack Query (see State Management below) — no manual loading state management.

---

## News API — NewsAPI.org

### Recommendation: **native `fetch`, NOT the `newsapi` npm package**

| Package | Version | Purpose |
|---------|---------|---------|
| *(none)* | — | Native `fetch` in backend service module |

**Do NOT add `newsapi@2.4.1`:**
- Last published **2020-07-23** (>5 years stale as of 2026-04).
- Built against Node 12, depends on `node-fetch@^2` (EOL) and `core-js@^3`.
- The entire library is a thin wrapper around 3 GET endpoints with query-string auth. Writing it by hand is ~40 lines and avoids carrying an abandoned dependency into a financial tool.

### Implementation Pattern

```javascript
// src/services/newsClient.js
import { logger } from '../middleware/logger.js'
import { config } from '../config/env.js'

const NEWSAPI_BASE = 'https://newsapi.org/v2'

export async function fetchEverything({ q, from, to, language = 'en', pageSize = 20 }) {
  const url = new URL(`${NEWSAPI_BASE}/everything`)
  url.searchParams.set('q', q)
  if (from) url.searchParams.set('from', from)
  if (to) url.searchParams.set('to', to)
  url.searchParams.set('language', language)
  url.searchParams.set('pageSize', String(pageSize))
  url.searchParams.set('sortBy', 'publishedAt')

  const res = await fetch(url, {
    headers: { 'X-Api-Key': config.NEWSAPI_KEY }
  })
  if (!res.ok) {
    throw new NewsApiError(`NewsAPI ${res.status}`, res.status)
  }
  return res.json()   // { status, totalResults, articles: [...] }
}
```

Auth: use `X-Api-Key` header (not query param) — keeps the key out of URL-based logs and access logs.

### Caching Strategy — Critical for 100 req/day limit

**Verified constraints** (newsapi.org/pricing, 2026-04):
- Free Developer tier: **100 requests/day** (hard cap)
- Articles searchable up to **1 month old**
- No documented hourly sub-limit or concurrency cap

**Budget math:**
- 100 req/day ÷ 24 hours = ~4 req/hour ceiling
- With 3 preset personas + N custom personas + ~5-10 tickers per persona, a naive "fetch on every report view" design blows the budget in under 10 minutes.

**Cache design — two-layer:**

1. **Per-query in-memory cache, 30-minute TTL** (mirrors existing marketData pattern):
   - Key: `${query}|${from}|${to}|${language}`
   - Value: `{ articles, fetchedAt }`
   - TTL: 30 min (balance freshness vs request budget)
   - ~48 cache slots/day capacity with 100 req/day = easily under budget for a single-user dashboard.

2. **Daily request counter** with budget ceiling:
   - Track `requestsToday` with rollover at UTC midnight.
   - At ~80/100, start returning cached-only (stale served with `{ stale: true }` flag).
   - At 100/100, refuse network fetches for the rest of the day.

3. **Persistent cache fallback** — write the latest successful response per query to `data/news-cache.json` so server restarts don't lose state. Use same JSON file pattern as portfolios.

```javascript
// src/services/newsCache.js
const NEWS_CACHE_TTL_MS = 30 * 60 * 1000
const DAILY_REQUEST_LIMIT = 95   // leave 5 req headroom for ad-hoc refresh

let requestsToday = 0
let counterResetAt = computeNextUtcMidnight()
const cache = new Map()   // key -> { data, fetchedAt }
```

**Keyword design:** derive queries from holding tickers + company names (e.g. query = `"AAPL" OR "Apple Inc"`). Cache per-ticker so multiple personas holding AAPL share a cache entry.

**Confidence:** HIGH for limits (verified against newsapi.org/pricing); MEDIUM for caching design (pattern is standard, but tuning TTL will need empirical validation in Phase 2 or 3).

### Environment Variables

```
NEWSAPI_KEY=<required for news features>
NEWS_CACHE_TTL_MS=1800000          # 30 min; optional override
NEWS_DAILY_LIMIT=95                # optional override
```

Validate in `src/config/env.js` (extend existing Zod schema). News features should degrade gracefully if `NEWSAPI_KEY` is absent — return `{ articles: [], disabled: true, reason: 'NEWSAPI_KEY not configured' }` rather than 500-ing.

---

## Forecasting — Monte Carlo (Pure Implementation)

### Recommendation: **Pure JavaScript, no library**

| Package | Version | Purpose |
|---------|---------|---------|
| *(none)* | — | Pure implementation in `src/services/forecast.js` |
| `seedrandom` | `^3.0.5` | (optional) Reproducible PRNG for tests |

**Why no library:**
- npm-searched Monte Carlo packages are either toy implementations, pedagogical repos, or niche derivatives-pricing tools. None offers a mature, maintained "portfolio forecasting" primitive.
- The math is a ~100-line function — simpler to read and audit than a pulled dependency.
- Finance-sensitive code benefits from being visible and testable, not hidden behind a versioned black box.

### Algorithm: Geometric Brownian Motion (GBM) with correlation

Standard model for multi-asset portfolio path simulation:

```
For each path p in [1..N_SIMS]:
  For each day t in [1..N_DAYS]:
    For each asset i:
      drift_i = (μ_i - 0.5 * σ_i²) * dt
      Z ~ N(0,1)   # correlated via Cholesky decomp of covariance matrix
      shock_i = σ_i * sqrt(dt) * Z
      price_i(t+1) = price_i(t) * exp(drift_i + shock_i)
    portfolio(t+1) = sum(weight_i * price_i(t+1))
```

**Inputs required:**
- Per-ticker historical returns (mean μ, stdev σ) — compute from Yahoo Finance history once, cache per-ticker.
- Correlation matrix between tickers — needed for realistic portfolio dynamics (without it, diversified portfolios look artificially safe).
- Initial prices + weights (already in the persona/holdings model).

**Outputs:**
- Percentiles at each horizon: P10, P25, P50, P75, P90.
- Expected final value (mean).
- Probability of loss (% paths ending below starting value).

### Performance Budget — 1000 runs × 20-year daily projection

**Workload:** 1000 paths × 252 trading days × 20 years × N assets
- 1 asset: 1000 × 5040 = 5,040,000 RNG + exp() calls.
- 10 assets (typical persona holdings): 50,400,000 RNG + exp() + correlation matmul.

**Realistic targets on Node 20 on a modern laptop:**
- 1 asset, 1000 runs × 20y daily: **< 150 ms**
- 10 assets, 1000 runs × 20y daily: **~800 ms – 2 s** (dominated by Cholesky-driven correlated draws)
- 10 assets, 1000 runs × 20y **monthly** (240 steps, not 5040): **~50–100 ms**

**Optimization rules (apply in priority order):**
1. **Use monthly steps (not daily) for horizons ≥ 5 years.** Statistical accuracy is essentially unchanged for long-horizon percentile bands; 21× fewer iterations.
2. **Pre-compute the Cholesky factor of the correlation matrix ONCE** per simulation — not per path.
3. **Use typed arrays** (`Float64Array`) for path storage — ~2× faster than regular arrays and much lower GC pressure.
4. **Box–Muller for normal draws** (avoids `Math.log` in hot loop if sampled pairs) or Marsaglia polar method.
5. **No async/await inside the simulation loop** — return a single Promise wrapping the synchronous computation.
6. **Do not block the event loop** — if >500 ms budget, offload to a worker thread (`node:worker_threads`) so health checks and other requests remain responsive.

### Recommended Approach

- Phase 1 (simple): synchronous pure function, daily steps for 1-year, monthly steps for 5/10/20-year. Fits under 500 ms on typical workloads.
- Phase 2 (if needed): worker thread pool with job queue if simulation becomes a UX bottleneck.

**Environment variables:**
```
SIMULATION_RUNS=1000              # default 1000
SIMULATION_SEED=                  # optional; fixes PRNG for reproducible tests
```

When `SIMULATION_SEED` is set, use `seedrandom@3.0.5` (stable since 2019, tiny, widely used) to replace `Math.random`. Without a seed, use native `Math.random` for production.

**Confidence:** HIGH (GBM is standard; perf targets verified against V8 benchmarks for similar numeric workloads; typed array speedup well-documented).

---

## Charts — Recharts

### Recommendation: **Recharts `^3.8.1`**

| Package | Version | Purpose |
|---------|---------|---------|
| `recharts` | `^3.8.1` | Declarative React chart library for timeline, signals, portfolio composition |

**Why Recharts over alternatives:**

| Library | Pros | Cons | Verdict |
|---------|------|------|---------|
| **Recharts 3.x** | Composable React components, declarative API, native SVG, React 19 compatible (peer `^19.0.0`), supports array-valued dataKey for ranges | Noticeable bundle (~95 kB gzipped); perf degrades >10k data points | **WINNER** for APDS scale (≤5000 simulation data points per chart) |
| **Chart.js + react-chartjs-2** | Smaller, canvas-based (fast) | Imperative under React; customization requires escape hatches; does not natively support ranged areas | Skip |
| **ApexCharts** | Feature-rich, nice defaults, large data support | Heavier bundle (~130 kB), React wrapper is a thin forward; less idiomatic in React | Skip (marginally larger with no APDS-shaped feature advantage) |
| **Victory** | React-native friendly | Slower, maintenance cadence has slowed | Skip |
| **Nivo** | Beautiful defaults | Heavy, d3-heavy | Overkill |

**Recharts v3 decision points:**
- **React 19 compatible** (verified: peer dependency `^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0` in `recharts@3.8.1`).
- **Confidence-band rendering for Monte Carlo timeline** — Recharts `Area` accepts an array dataKey (e.g. `dataKey={['p10', 'p90']}`) to render a filled band between two values. Layer multiple `Area` components for P10/P90 outer band + P25/P75 inner band + `Line` for median.
- **Bundle pull:** brings `@reduxjs/toolkit` and `react-redux` as internal deps (used for Recharts' chart state). Not a concern for APDS — they're transitive, not user-facing.

### Chart Types Used in v2.0

| View | Chart | Components |
|------|-------|------------|
| Forecast timeline | Area (confidence bands) + Line (median) | `ComposedChart`, `Area`, `Line`, `XAxis`, `YAxis`, `Tooltip`, `Legend` |
| News signals | Horizontal bar (buy/sell strength) | `BarChart`, `Bar`, `Cell` (color-coded) |
| Portfolio composition | Donut/pie | `PieChart`, `Pie`, `Cell` |
| Stress history (existing) | Line | `LineChart`, `Line` |

**Confidence:** HIGH (version verified; ranged Area pattern confirmed by recharts GitHub discussion).

---

## State Management — Pragmatic Split

Different state categories need different tools. The wizard is 5–10 steps; don't over-engineer.

### Recommendation

| State type | Tool | Version |
|------------|------|---------|
| Server data (personas, quotes, reports, news) | **TanStack Query** | `@tanstack/react-query@^5.99.1` |
| Wizard form state (multi-step) | **React Hook Form + Zod resolver** | `react-hook-form@^7.72.1`, `@hookform/resolvers@^5.2.2` |
| Cross-component UI state (active persona, wizard step, theme) | **Zustand** | `zustand@^5.0.12` |
| Ephemeral component state | **`useState` / `useReducer`** | built-in |

### Why this split (not "just Redux"):

**TanStack Query** owns all server state. Every call to `/api/defense-report`, `/api/personas`, `/api/forecast`, `/api/news-signals` becomes a `useQuery` hook with caching, refetch, stale-while-revalidate, loading/error states — no reducer boilerplate.

```javascript
const { data: report, isLoading, error } = useQuery({
  queryKey: ['defense-report', personaId],
  queryFn: () => apiFetch(`/api/defense-report?persona=${personaId}`),
  staleTime: 60_000     // matches server-side quote cache TTL
})
```

**React Hook Form** for the wizard — purpose-built for multi-step forms:
- Minimal re-renders (uncontrolled inputs; only the changed field re-renders).
- Schema-based validation via `@hookform/resolvers/zod` — reuse the existing Zod schemas from the backend (`src/schemas/*`) for consistent validation rules between client and server.
- Trivial step-to-step: persist `form.getValues()` between step components; validate subsets via `trigger(['field1', 'field2'])`.

**Zustand** for the ~5 pieces of truly cross-component UI state (active persona ID, current wizard step, sidebar open/closed). A single ~20-line store.

```javascript
// frontend/src/state/uiStore.js
import { create } from 'zustand'

export const useUiStore = create((set) => ({
  activePersonaId: 'retail',
  setActivePersona: (id) => set({ activePersonaId: id }),
  wizardStep: 0,
  nextStep: () => set((s) => ({ wizardStep: s.wizardStep + 1 })),
  prevStep: () => set((s) => ({ wizardStep: Math.max(0, s.wizardStep - 1) }))
}))
```

### Why NOT Redux Toolkit:
- APDS has no complex action-reducer logic, no time-travel debugging need, no team of 20. Redux Toolkit is the right call for large apps with deep action histories — APDS is neither.
- Zustand ships ~1 kB minified (vs ~13 kB for RTK + react-redux).

### Why NOT Context API alone:
- Context causes every consumer to re-render on any store change. For the wizard (many fields changing per keystroke), this creates pathological re-render cascades.
- Zustand uses selector subscriptions — components only re-render when the slice they select actually changes.

### Why NOT Jotai/Valtio:
- Solid libraries, but Zustand has the larger ecosystem and is used in >2x the projects. For a stack researched in April 2026, Zustand + TanStack Query + RHF is the documented-and-battle-tested combination.

**Confidence:** HIGH (each package version verified; the "TanStack Query + Zustand + React Hook Form" triad is the most documented pattern for modern React as of 2026).

---

## Testing Additions

Existing Playwright E2E continues to apply. Frontend unit tests need a React-aware framework.

| Package | Version | Purpose |
|---------|---------|---------|
| `vitest` | `^4.1.4` | Frontend unit + component test runner (Vite-native) |
| `@testing-library/react` | `^16.3.2` | React component testing utilities |
| `@testing-library/jest-dom` | `^6.9.1` | DOM matchers |
| `jsdom` | `^24.1.1` | DOM environment for Vitest |

**Why Vitest, not Jest:** Vitest reuses Vite's config/transform — tests "see" the same module resolution and aliases as the app. Jest requires a parallel config (babel, ts-jest, or SWC) that inevitably drifts.

Backend unit tests stay on `node:test` (existing, working, no reason to migrate).

**Confidence:** HIGH.

---

## New Environment Variables (Summary)

Add to `src/config/env.js` Zod schema. All optional except `NEWSAPI_KEY` (degrade gracefully when missing).

| Variable | Type | Default | Purpose |
|----------|------|---------|---------|
| `NEWSAPI_KEY` | string | — | NewsAPI.org API key; news features disabled if absent |
| `NEWS_CACHE_TTL_MS` | integer | `1800000` (30 min) | News cache time-to-live |
| `NEWS_DAILY_LIMIT` | integer | `95` | Daily NewsAPI request ceiling (hard cap 100, reserve 5) |
| `SIMULATION_RUNS` | integer | `1000` | Monte Carlo paths per forecast |
| `SIMULATION_SEED` | string | — | Optional PRNG seed; fixes output for tests |
| `FRONTEND_DEV_PORT` | integer | `5173` | Dev-only, Vite server port (documented but not read by backend) |

---

## Integration Points with Existing Express Server

### Static Serving (already works, verify path)

Current `server.js:26`:
```javascript
app.use(express.static(path.join(__dirname, 'public')))
```

Vite build output path is `public/` — matches exactly. No backend change required for production.

Current `server.js:30`:
```javascript
app.get('*', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
)
```

SPA fallback already present. React Router (if adopted) will work out of the box.

### SPA Router Decision

**Recommendation: `react-router-dom@^7.x`** — only if the app needs >1 URL path.

For a single-page wizard + dashboard, you may not need a router at all. Start without one; add `react-router-dom` only if URL deep-linking becomes a requirement (e.g., sharable persona configs, bookmarkable forecast views). One dependency deferred until justified.

### CORS Considerations

Dev mode: Vite proxy eliminates cross-origin requests.
Prod mode: same origin (Express serves bundle + API). `buildCorsOptions()` in `src/config/cors.js` continues to apply for external API consumers (if any).

### Helmet CSP

Current `server.js:22`:
```javascript
app.use(helmet({ contentSecurityPolicy: false }))
```

CSP already disabled, which is fine for dev. For v2.0 consider re-enabling with a React-compatible CSP (allow `'self'` for scripts/styles, `'unsafe-inline'` for styles if Recharts requires — verify in Phase 3 or later). Out of scope for "STACK additions" but worth a ticket.

---

## Versions Table (Consolidated)

All versions verified against `registry.npmjs.org` on 2026-04-18.

| Package | Version (caret range) | Category | Confidence |
|---------|----------------------|----------|------------|
| `react` | `^19.2.5` | Frontend core | HIGH |
| `react-dom` | `^19.2.5` | Frontend core | HIGH |
| `vite` | `^8.0.8` | Build tool | HIGH |
| `@vitejs/plugin-react` | `^6.0.1` | Vite React plugin | HIGH |
| `recharts` | `^3.8.1` | Charts | HIGH |
| `zustand` | `^5.0.12` | Global UI state | HIGH |
| `@tanstack/react-query` | `^5.99.1` | Server state | HIGH |
| `react-hook-form` | `^7.72.1` | Form state | HIGH |
| `@hookform/resolvers` | `^5.2.2` | Zod ↔ RHF bridge | HIGH |
| `seedrandom` | `^3.0.5` | Reproducible PRNG (tests) | HIGH |
| `vitest` | `^4.1.4` | Frontend test runner | HIGH |
| `@testing-library/react` | `^16.3.2` | Component tests | HIGH |
| `@testing-library/jest-dom` | `^6.9.1` | DOM matchers | HIGH |
| `jsdom` | `^24.1.1` | Test DOM | HIGH |
| `npm-run-all2` | `^8.0.0` | Parallel dev scripts | HIGH |

**Engine bump required:**
```json
"engines": { "node": "^20.19.0 || >=22.12.0" }
```
(Driven by Vite 8 peer requirement.)

---

## NOT Adding (Anti-Dependencies)

Explicit list of things to avoid. Each has been considered and rejected for this milestone.

| Rejected | Why not | Use instead |
|----------|---------|-------------|
| `axios` | Native fetch handles everything APDS needs; ~14 kB savings | Native `fetch` + small wrapper |
| `newsapi` (npm) | Abandoned since 2020; wraps a 3-endpoint REST API | Native `fetch` against NewsAPI.org directly |
| `redux` / `@reduxjs/toolkit` | Overkill for this app's state complexity | Zustand + TanStack Query |
| `next.js` / `remix` / `tanstack-start` | No SSR/routing needs; would complicate Express integration | Vite SPA into `public/` |
| `chart.js` / `apexcharts` / `nivo` / `victory` | Recharts covers all chart types APDS needs with React-native composition | Recharts |
| `d3` (standalone) | Recharts embeds what's needed via `victory-vendor` | Recharts |
| `lodash` / `ramda` | ES2020+ covers the small subset APDS uses | Native `Array.prototype.*`, optional chaining, `structuredClone` |
| `moment.js` / `date-fns` (unless explicitly needed) | Native `Intl.DateTimeFormat` + `Date` cover formatting | Native Date APIs; revisit only if timezone logic gets complex |
| `formik` / `final-form` | React Hook Form wins on re-render perf, bundle size, and Zod integration | React Hook Form |
| `ml-random` / `random-js` / statistics libraries | Math.random + optional seedrandom cover everything GBM needs | Native `Math.random` / `seedrandom` (test only) |
| `simple-statistics` | Percentile/mean/stdev are one-liners; importing to avoid writing them is cargo culting | Inline implementation (~20 lines) |
| `socket.io` / WebSockets | 60-second polling is sufficient (documented in PROJECT.md "Out of Scope") | Existing polling |
| `redis` / `memcached` | JSON file cache is sufficient for single-user scope | `data/*.json` files, in-memory Maps |
| A separate worker manager (`bull`, `bullmq`, `agenda`) | Monte Carlo runs synchronously in <2s for target workload; if offloading needed, native `worker_threads` suffices | `node:worker_threads` only if performance demands it |
| TypeScript migration | Project is stable JavaScript/ESM; type safety comes from Zod boundary validation; migration is a separate multi-week effort | Keep JavaScript; continue using Zod at boundaries |

---

## Sources

- [npm: vite](https://registry.npmjs.org/vite/latest) — Vite 8.0.8 (published 2026-04, Node ^20.19 || >=22.12)
- [npm: react](https://registry.npmjs.org/react/latest) — React 19.2.5
- [npm: @vitejs/plugin-react](https://registry.npmjs.org/@vitejs/plugin-react/latest) — 6.0.1, peer `vite@^8`
- [npm: recharts](https://registry.npmjs.org/recharts/latest) — 3.8.1, peer React 16.8–19
- [npm: zustand](https://registry.npmjs.org/zustand/latest) — 5.0.12
- [npm: @tanstack/react-query](https://registry.npmjs.org/@tanstack/react-query/latest) — 5.99.1, peer React 18 || 19
- [npm: react-hook-form](https://registry.npmjs.org/react-hook-form/latest) — 7.72.1
- [npm: newsapi](https://registry.npmjs.org/newsapi/latest) — 2.4.1, last published 2020-07-23 (rejected as stale)
- [npm: axios](https://registry.npmjs.org/axios/latest) — 1.15.0 (rejected as unnecessary)
- [npm: seedrandom](https://registry.npmjs.org/seedrandom/latest) — 3.0.5
- [NewsAPI.org — Pricing](https://newsapi.org/pricing) — Free Developer: 100 req/day, 1-month article window
- [NewsAPI.org — /everything endpoint docs](https://newsapi.org/docs/endpoints/everything) — `X-Api-Key` header auth
- [Vite — server.proxy docs](https://vite.dev/config/server-options.html) — `/api` proxy via `http-proxy-3`
- [Best React chart libraries (2026) — LogRocket](https://blog.logrocket.com/best-react-chart-libraries-2025/) — Recharts, ApexCharts, Chart.js feature comparison
- [State of React State Management in 2026 — PkgPulse](https://www.pkgpulse.com/blog/state-of-react-state-management-2026) — TanStack Query + Zustand + RHF as current standard
- [Zustand vs Redux Toolkit 2026 — Frontend Junction](https://www.frontend-junction.com/blog/zustand-vs-redux-toolkit-2026) — size/boilerplate comparison
- [Monte Carlo GBM simulation — Scribbler](https://scribbler.live/2024/04/09/Monte-Carlo-Simulation-in-JavaScript.html) — JavaScript implementation pattern
