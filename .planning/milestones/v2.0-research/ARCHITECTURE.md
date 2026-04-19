# Architecture Patterns: v2.0 Smart Advisor Integration

**Domain:** Brownfield Express three-layer API — adding React+Vite frontend, Monte Carlo forecasting, NewsAPI-driven signals, and multi-step wizard
**Researched:** 2026-04-18
**Confidence:** HIGH — conclusions drawn from reading existing codebase plus verifying Vite/Express integration patterns against official docs

---

## Existing Architecture (Baseline, Already Shipped)

```
┌─────────────────────────────────────────────────────────────────┐
│ server.js (middleware stack — ORDER LOCKED)                     │
│   httpLogger → helmet → cors(buildCorsOptions) → apiLimiter     │
│     → json(10kb) → static(public/) → apiRouter                  │
│     → app.get('*') SPA fallback → notFoundHandler → errorHandler│
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ src/routes/api.js (single file — 306 lines, nearing split size) │
│   /health /quotes /defense-report /portfolios/* /watchlists/*   │
│   /personas/*                                                   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ src/services/ (7 modules)                                       │
│   marketData.js  - Yahoo quotes + cache (pattern to reuse)      │
│   stressEngine.js - stress score/regime/signals (pure funcs)    │
│   reportBuilder.js - orchestrator, builds defense report        │
│   portfolioStore.js - JSON CRUD for portfolios + watchlists     │
│   personaStore.js - JSON CRUD for custom personas (v1.1)        │
│   personaResolver.js - preset → custom → 404 (v1.1)             │
│   insights.js - static insight cards                            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ data/ (JSON persistence)                                         │
│   portfolios.json   watchlists.json   personas.json             │
└─────────────────────────────────────────────────────────────────┘
```

Supporting layers:
- `src/schemas/*.js` — Zod input validation (one file per resource)
- `src/errors/AppError.js` — typed errors (AppError, NotFoundError 404, ValidationError 422, UpstreamError 502, ForbiddenError 403)
- `src/middleware/` — errorHandler, notFoundHandler, rateLimiter, logger
- `src/config/` — env.js (validateEnv), cors.js (buildCorsOptions), constants.js (PERSONAS, TRACKED_SYMBOLS, FALLBACK_PRICES)
- `public/` — **currently holds pre-built Perplexity SPA (index.html + assets/index-D8xg3hvy.js + index-BXDZoque.css) — this is what v2.0 replaces**

---

## 1. Frontend Architecture

### Directory Decision: `frontend/` at repo root

**Recommendation:** Place the new React app at `frontend/` (sibling to `server.js`, `src/`, `data/`).

**Rationale:**
- `src/` is already owned by the backend (routes, services, schemas). Reusing it would force awkward `src/backend/` vs `src/frontend/` or `src/server/` vs `src/client/` splits, breaking all existing import paths in 20+ files.
- `client/` and `ui/` are viable but `frontend/` is the clearest semantic name — it mirrors `backend` conceptually even though backend stays flat.
- `web/` is common for Next.js/full-stack but less idiomatic for a React+Vite SPA.
- No monorepo tooling (pnpm workspaces, Turbo) is needed — this is a single-app repo; `frontend/` is just a sub-directory with its own `package.json`.

**Resulting structure:**

```
apds-complete/
├── server.js                 ← Express entry (unchanged path)
├── package.json              ← backend deps only
├── src/                      ← backend code (unchanged)
├── data/                     ← JSON persistence (unchanged)
├── tests/                    ← backend tests (unchanged)
├── frontend/                 ← NEW: React + Vite app
│   ├── package.json          ← frontend deps (react, vite, recharts, zustand, react-query)
│   ├── vite.config.js        ← build config, proxy to Express in dev
│   ├── index.html            ← Vite entry HTML template
│   ├── src/
│   │   ├── main.jsx          ← React mount
│   │   ├── App.jsx
│   │   ├── routes/           ← React Router pages (Dashboard, Wizard, Forecast)
│   │   ├── components/       ← reusable UI (Card, Chart, WizardStep)
│   │   ├── features/         ← feature-scoped modules
│   │   │   ├── wizard/
│   │   │   ├── forecast/
│   │   │   ├── signals/
│   │   │   └── persona/
│   │   ├── api/              ← fetch wrappers (apiClient.js, useQuotes.js, useForecast.js)
│   │   ├── stores/           ← Zustand stores (wizardStore.js, uiStore.js)
│   │   └── styles/
│   └── dist/                 ← Vite build output (gitignored)
└── public/                   ← DEPRECATED after build pipeline flips
                                (keep directory but point Express at frontend/dist)
```

### Vite Configuration

`frontend/vite.config.js`:

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})
```

**Critical:** `proxy: { '/api': 'http://localhost:5000' }` lets the React dev server (port 5173) forward `/api/*` calls to the Express backend (port 5000) — same-origin behavior without CORS gymnastics.

### Express Integration: Dev vs Prod

**Development mode** (two processes):
- Terminal 1: `npm start` (from root) → Express on :5000, serves API only
- Terminal 2: `cd frontend && npm run dev` → Vite on :5173, proxies `/api` to :5000

Developer opens `http://localhost:5173` — hot module replacement works, API calls transparently reach Express.

**Production mode** (single process):
1. Build step: `cd frontend && npm run build` produces `frontend/dist/` (index.html + hashed asset chunks)
2. Express serves `frontend/dist/` as static assets, SPA fallback at `app.get('*')`
3. Single deployable: `npm start` from root serves both API and static bundle

### server.js Changes (minimal, surgical)

**Current (line 26 + 30-32):**
```javascript
app.use(express.static(path.join(__dirname, 'public')));
// ...
app.get('*', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);
```

**Becomes:**
```javascript
const STATIC_DIR = path.join(__dirname, 'frontend', 'dist');
app.use(express.static(STATIC_DIR));
// ...
app.get('*', (_req, res) =>
  res.sendFile(path.join(STATIC_DIR, 'index.html'))
);
```

**Order (LOCKED by existing middleware stack):** static → apiRouter → SPA fallback — matches production best practice (static first so hashed assets return 200; API routes before `*` so `/api/foo` doesn't fall through to index.html).

**Startup guard (recommended):** If `frontend/dist/index.html` does not exist, log a warning directing the developer to run `npm run build:frontend`. Do not crash — the API must remain usable even if the build hasn't run yet.

### Root package.json script additions

```json
{
  "scripts": {
    "start": "node server.js",
    "build:frontend": "cd frontend && npm run build",
    "dev:backend": "node server.js",
    "dev:frontend": "cd frontend && npm run dev",
    "build": "npm run build:frontend",
    "postinstall": "cd frontend && npm install"
  }
}
```

The `postinstall` hook keeps a single `npm install` at the repo root sufficient for fresh clones.

### Frontend State Management

| Concern | Choice | Rationale |
|---------|--------|-----------|
| Server state (quotes, report, forecast, signals) | **TanStack Query (React Query v5)** | Polling-friendly (quotes refresh every 60s matches `REFETCH_INTERVAL_MS`), cache + stale-while-revalidate semantics mirror backend TTL behavior |
| Wizard progress state | **Zustand** | 7-step form with branching, persists to localStorage via middleware (survives refresh), no Context re-render storms |
| UI state (active view, modals) | **Zustand** (same store, separate slices) | Keeps bundle lean, no Redux ceremony |
| Form field state | **react-hook-form** per step | Battle-tested, validation-friendly, pairs with Zod |

Do **not** introduce Redux — overhead unjustified for single-user dashboard.

---

## 2. New Backend Services

All new services live in `src/services/` following the existing naming convention (camelCase, purpose-suffixed).

### 2.1 `src/services/newsService.js`

**Responsibility:** Fetch financial news from NewsAPI.org, cache results, normalize payload for downstream consumers.

**Dependencies:**
- `node-fetch` (already in package.json — no new dep needed)
- `src/middleware/logger.js` for warnings
- `src/errors/AppError.js` for `UpstreamError` on NewsAPI failures
- New env var: `NEWSAPI_KEY` (validated in `src/config/env.js`)

**Pattern reuse:** Mirror `marketData.js` in-memory TTL cache design:
```javascript
let cachedNews = null;
let cacheTimestamp = 0;
const NEWS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min (NewsAPI free tier is 100 req/day)
```

**Exports:**
- `getNewsForTickers(tickers: string[], { forceRefresh? })` → `{ articles, isLive, cacheAge, dataSource, warnings }`
- `getCacheMetadata()` → same shape as marketData for health check reuse
- `isLiveNews()` — mirrors `isLiveData()`

**Fallback:** Empty articles array with warning — never crash a report.

### 2.2 `src/services/forecastService.js`

**Responsibility:** Monte Carlo simulation engine. Pure functions, no I/O, no caching (simulations are cheap at 1000 runs).

**Dependencies:**
- `src/services/marketData.js` for current portfolio prices
- Historical volatility data source (see §4 Data Flow)
- No new dependencies (implement GBM with `Math.random` + Box-Muller transform for normal sampling)

**Algorithm:** Geometric Brownian Motion (standard for equity price paths).
```
S(t+dt) = S(t) * exp((μ - σ²/2)dt + σ*sqrt(dt)*Z)
  μ = annualized mean return (drift)
  σ = annualized volatility (shock scale)
  Z = standard normal sample (Box-Muller)
  dt = 1/252 (one trading day)
```

**Exports:**
- `runMonteCarlo({ startValue, holdings, horizonYears, runs? = 1000 })` → `{ paths, percentiles }`
- `computePercentileBands(paths, [10, 50, 90])` → `{ p10: number[], p50: number[], p90: number[] }`
- `estimateVolatility(historicalPrices)` — pure stats utility

**Config:** `SIMULATION_RUNS` env var (default 1000), validated in env.js.

### 2.3 `src/services/signalService.js`

**Responsibility:** Transform news articles + quote context into buy/sell/hold signals per ticker.

**Dependencies:**
- `src/services/newsService.js` (news)
- `src/services/marketData.js` (price momentum context)
- `src/errors/AppError.js`

**Algorithm (lightweight, no ML dep):**
1. Fetch articles for ticker via `newsService`
2. Keyword-based sentiment scoring (positive: "upgrade", "beat", "growth"; negative: "miss", "downgrade", "investigation", "lawsuit")
3. Combine with 1-day and 5-day price momentum from quotes
4. Bucket into BUY / HOLD / SELL with confidence score (0-100)

**No external ML library** — keeps bundle minimal, deterministic, and testable. Upgrade path (TensorFlow.js, OpenAI API) stays open but is explicitly out of scope.

**Exports:**
- `getSignalForTicker(ticker)` → `{ ticker, signal: 'BUY'|'HOLD'|'SELL', confidence, rationale, articles, updatedAt }`
- `getSignalsForTickers(tickers: string[])` → `Array<Signal>`

### 2.4 Wizard: No Backend Service

**Recommendation:** Keep the wizard **fully client-side (Zustand + localStorage)**. Backend exposes only a completion endpoint that reuses existing persona creation.

**Rationale:**
- Wizard state is single-user, local, ephemeral, recoverable from the client. No multi-device sync requirement (PROJECT.md: "single-user local dashboard").
- Adding `POST /wizard/start` + `POST /wizard/answer` + server-side session storage introduces stateful sessions into a currently stateless API — significant complexity, zero user-visible benefit.
- The question tree is static (see `frontend/src/features/wizard/questions.js`) — no reason to serve it from the backend.

**The only backend change:** wizard's final step POSTs to `/api/personas` (existing endpoint, v1.1). No new wizard service required.

**Mapping logic** (answers → persona fields) lives in `frontend/src/features/wizard/mapAnswersToPersona.js`. Pure function, unit-testable on the frontend.

---

## 3. New Routes

### Router Split: Feature-Scoped Router Files

`src/routes/api.js` is currently 306 lines — approaching the 800-line soft limit. v2.0 will add forecast + signals + news endpoints. Split **now** before the single file becomes unmaintainable.

**New layout:**

```
src/routes/
├── index.js            ← mounts all sub-routers, exports default Router
├── health.js           ← /health + component checks
├── quotes.js           ← /quotes
├── reports.js          ← /defense-report
├── portfolios.js       ← /portfolios/*
├── watchlists.js       ← /watchlists/*
├── personas.js         ← /personas/*
├── forecast.js         ← NEW: /forecast/*
├── signals.js          ← NEW: /signals/*
└── news.js             ← NEW: /news/*  (optional — may be internal-only)
```

`src/routes/index.js`:
```javascript
import { Router } from 'express';
import health from './health.js';
import quotes from './quotes.js';
import reports from './reports.js';
import portfolios from './portfolios.js';
import watchlists from './watchlists.js';
import personas from './personas.js';
import forecast from './forecast.js';
import signals from './signals.js';

const router = Router();
router.use(health);
router.use(quotes);
router.use(reports);
router.use('/portfolios', portfolios);
router.use('/watchlists', watchlists);
router.use('/personas', personas);
router.use('/forecast', forecast);
router.use('/signals', signals);
export default router;
```

`server.js` import stays `import apiRouter from './src/routes/api.js';` → change to `./src/routes/index.js`. Keep `api.js` as a re-export (`export { default } from './index.js'`) for one milestone then delete, minimizing churn.

**Split scope:** Doing the split is its own phase/step — avoid combining with feature additions. Pure refactor = pure behavior preservation = trivial review.

### New Endpoints

| Method | Path | Purpose | Router file |
|--------|------|---------|-------------|
| GET | `/api/forecast/:portfolioId?horizon=1y\|5y\|10y\|20y` | Monte Carlo projection for a portfolio | `forecast.js` |
| GET | `/api/forecast/persona/:personaId?horizon=...` | Forecast using persona's implied holdings (presets or custom) | `forecast.js` |
| GET | `/api/signals` | All signals for tracked symbols | `signals.js` |
| GET | `/api/signals/:ticker` | Single-ticker signal with articles | `signals.js` |
| GET | `/api/news/:ticker` | (optional) Raw news passthrough for UI "Recent Articles" panel | `news.js` |

**No new wizard endpoints** (per §2.4) — frontend calls `POST /api/personas` at wizard completion.

**Rate limiting:**
- `/api/signals` and `/api/news` → apply `apiLimiter` (global) + a new `newsLimiter` (10 req/min) to protect NewsAPI quota
- `/api/forecast` → CPU-bound; add `forecastLimiter` (20 req/min) to prevent DoS via massive simulation runs

Rate limiters defined in `src/middleware/rateLimiter.js` (existing file, additive).

### Schemas

New files in `src/schemas/`:
- `forecastSchema.js` — validates `:portfolioId` / `:personaId` format, `horizon` enum, optional `runs` integer
- `signalsSchema.js` — validates `:ticker` format (uppercase, alnum)
- `newsSchema.js` — same as signals

---

## 4. Data Flow Diagrams

### 4.1 Wizard Flow (client-side + existing persona endpoint)

```
┌──────────────┐
│  User opens  │
│  /wizard     │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────┐
│ React component mounts               │
│ Zustand store (wizardStore) init'd   │
│ from localStorage if available       │
└──────┬───────────────────────────────┘
       │
       ▼ (user answers step 1..7)
┌──────────────────────────────────────┐
│ Each step: zustand.setAnswer(key,v)  │
│ persists to localStorage on change   │
└──────┬───────────────────────────────┘
       │
       ▼ (user clicks "Generate Persona")
┌──────────────────────────────────────┐
│ mapAnswersToPersona(answers) →       │
│ { name, capital, riskTolerance,      │
│   investorType, description }        │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│ POST /api/personas  (existing v1.1)  │
│ body: persona object                 │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│ personaStore.createPersona()         │
│ writes data/personas.json            │
│ returns created persona (201)        │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│ Client redirects to                  │
│ /dashboard?persona=cp_<uuid>         │
│ clears wizard localStorage           │
└──────────────────────────────────────┘
```

**Zero new backend code** for wizard — pure reuse of v1.1 persona CRUD.

### 4.2 Forecast Flow

```
GET /api/forecast/:portfolioId?horizon=10y
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ forecast.js route handler                           │
│ parseOrThrow(forecastSchema, req.params + req.query)│
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ portfolioStore.getPortfolio(id) →                   │
│ { holdings: [{ticker, weight, drawdownBeta}, ...] } │
│ (throws NotFoundError if missing)                   │
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ For each holding ticker:                            │
│   yahoo-finance2 historical() → 1-year daily prices │
│ estimateVolatility(prices) → σ                      │
│ estimateDrift(prices) → μ                           │
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ forecastService.runMonteCarlo({                     │
│   startValue: sum(quote.price * weight),            │
│   holdings: [{μ, σ, weight}, ...],                  │
│   horizonYears: 10,                                 │
│   runs: 1000                                        │
│ })                                                  │
│ returns { paths: number[][], endValues: number[] }  │
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ computePercentileBands(paths, [10, 50, 90])         │
│ returns { p10, p50, p90 } over time                 │
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ res.json({ horizon, runs, bands, meta:{             │
│   vol, drift, computedAt } })                       │
└─────────────────────────────────────────────────────┘
```

**Historical volatility source:** `yahoo-finance2.historical(ticker, { period1, period2 })` — already part of the existing npm package, **no new dependency**. Cache historical data with 24-hour TTL (daily prices don't change intraday after close).

**Optional enhancement (defer to later milestone):** Pre-compute volatilities for the TRACKED_SYMBOLS set at server start, refresh nightly. Avoids blocking first forecast request. Not required for MVP.

### 4.3 Signal Flow

```
GET /api/signals/:ticker
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ signals.js route handler                            │
│ parseOrThrow(signalsSchema, req.params)             │
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ signalService.getSignalForTicker(ticker)            │
└──────┬──────────────────────────────────────────────┘
       │
       ├──► newsService.getNewsForTickers([ticker])   │
       │    ├─ NewsAPI.org cache hit? return cached   │
       │    └─ cache miss → fetch NewsAPI             │
       │                    → UpstreamError on 4xx/5xx│
       │                    → fallback [] on network  │
       │
       ├──► marketData.getQuotesForSymbols([ticker])  │
       │    (existing, reused)                        │
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ scoreSentiment(articles) → positive - negative      │
│ momentum = quote.changePercent + 5d change          │
│ signal = classify(sentiment, momentum)              │
└──────┬──────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────┐
│ res.json({                                          │
│   ticker, signal: 'BUY'|'HOLD'|'SELL',              │
│   confidence, rationale,                            │
│   articles: [{title, url, publishedAt, source}],    │
│   dataQuality: { isLive, cacheAge, dataSource }     │
│ })                                                  │
└─────────────────────────────────────────────────────┘
```

---

## 5. Integration with Existing Code

### 5.1 Files That MUST Change

| File | Change | Reason | Backward Compat Risk |
|------|--------|--------|----------------------|
| `server.js` | Line 26 + 31: swap `public/` for `frontend/dist/` | New frontend location | **HIGH without build** — add startup fallback (see §1) |
| `src/routes/api.js` | Split into multiple files in `src/routes/` | Prevent 1000-line file | None if re-export preserved during transition |
| `src/config/env.js` | Add `NEWSAPI_KEY`, `SIMULATION_RUNS`, `FORECAST_CACHE_TTL_MS` validation | New service requirements | None — additive |
| `src/middleware/rateLimiter.js` | Add `newsLimiter` (10/min), `forecastLimiter` (20/min) | Protect NewsAPI quota + CPU | None — additive |
| `package.json` (root) | Add `build:frontend`, `dev:backend`, `dev:frontend`, `postinstall` scripts | Frontend build pipeline | None — additive |
| `.gitignore` | Add `frontend/node_modules/`, `frontend/dist/` | Standard Vite ignore | None |

### 5.2 Files That MAY Change (Optional Enhancements)

| File | Change | Reason |
|------|--------|--------|
| `src/services/reportBuilder.js` | Add optional `forecast` field to report output | Single-fetch dashboard — frontend could fetch `/api/defense-report` and get forecast inline instead of a second call |
| `src/routes/reports.js` (post-split) | `?include=forecast,signals` query param | Composable report assembly; keeps `/defense-report` backward compatible |
| `src/routes/health.js` (post-split) | Add `newsApi` component check | Health check surfaces NewsAPI outages |

**Recommendation:** Keep forecast and signals as **separate endpoints first** (loose coupling, independent caching, simpler to test). Only integrate into report via `?include=` query param if frontend performance requires it — YAGNI until measured.

### 5.3 Files That Are UNTOUCHED

- `src/services/marketData.js` — reused as-is
- `src/services/stressEngine.js` — reused as-is (pure functions)
- `src/services/portfolioStore.js` — reused as-is (forecast reads portfolios)
- `src/services/personaStore.js` — reused as-is (wizard writes here via existing POST /personas)
- `src/services/personaResolver.js` — reused as-is
- `src/services/insights.js` — reused as-is
- `src/errors/AppError.js` — reused as-is (no new error class needed)
- `src/schemas/` existing files — reused as-is
- All existing tests — must still pass (regression guard during refactor)

### 5.4 Data Directory Changes

| File | Status |
|------|--------|
| `data/portfolios.json` | Unchanged |
| `data/watchlists.json` | Unchanged |
| `data/personas.json` | Unchanged (wizard writes via existing CRUD) |
| `data/forecast-cache.json` | **Optional** — if volatility pre-compute is added; otherwise purely in-memory |
| `data/news-cache.json` | **Do not persist** — in-memory only; NewsAPI TOS may restrict disk caching |

---

## 6. Dependency Graph & Build Order

### Service Dependency Graph

```
                    ┌────────────────┐
                    │ config/env.js  │
                    │ (NEWSAPI_KEY   │
                    │  validated)    │
                    └────────┬───────┘
                             │
          ┌──────────────────┼──────────────────┐
          │                  │                  │
          ▼                  ▼                  ▼
  ┌──────────────┐  ┌──────────────┐   ┌──────────────┐
  │ marketData   │  │ newsService  │   │ forecastSvc  │
  │ (existing)   │  │ (NEW, indep.)│   │ (NEW, indep.)│
  │              │  │              │   │ depends on   │
  │              │  │              │   │ marketData   │
  │              │  │              │   │ (historical) │
  └──────┬───────┘  └──────┬───────┘   └──────┬───────┘
         │                 │                   │
         └────────┬────────┘                   │
                  │                            │
                  ▼                            ▼
         ┌─────────────────┐          ┌────────────────┐
         │ signalService   │          │ reports route  │
         │ (NEW) needs     │          │ (existing,     │
         │ news + quotes   │          │ optional       │
         └────────┬────────┘          │ forecast field)│
                  │                   └────────────────┘
                  ▼
         ┌─────────────────┐
         │ signals route   │
         │ (NEW)           │
         └─────────────────┘

Frontend (parallel track, no backend deps after API contracts are frozen):
  ┌─────────────────────────────────────────────────────┐
  │ frontend/ (React + Vite)                            │
  │   depends on: STABLE /api contracts                 │
  │   can be built in parallel once schemas are locked  │
  └─────────────────────────────────────────────────────┘
```

### Recommended Build Order (Phase Sequencing)

**Pure services first (no integration), then routes, then frontend, then integration:**

1. **Route split (refactor-only)**
   - Split `src/routes/api.js` into per-resource files under `src/routes/`
   - Zero behavior change, pure mechanical refactor
   - Unblocks all future route additions without file-size anxiety
   - **Dependencies:** none

2. **forecastService + /api/forecast endpoint**
   - Pure math, unit-testable without any external service
   - Uses `yahoo-finance2.historical()` for volatility (already in deps)
   - Ships a working endpoint before any frontend exists
   - **Dependencies:** route split (phase 1) — soft; could land first if split is deferred
   - **Why first:** smallest surface area, no new npm deps, pure functions, deterministic tests

3. **newsService + signalService + /api/signals endpoint**
   - Requires `NEWSAPI_KEY` env var (fail-fast in env.js)
   - newsService cache mirrors marketData pattern (low novelty risk)
   - signalService is the first composite service (news + quotes) — has integration complexity
   - **Dependencies:** route split (phase 1)
   - **Why second:** more moving parts than forecast, introduces external API dependency, needs env management

4. **Frontend scaffold: Vite + React + basic routing**
   - `frontend/` structure, `vite.config.js`, root layout, dashboard skeleton
   - Wire to existing API endpoints (`/api/defense-report`, `/api/quotes`, `/api/personas`)
   - No new backend required — use v1.1 contracts as-is
   - **Dependencies:** none (parallel to phases 2-3)
   - **Why now:** ship a visible React app against stable APIs; proves Vite/Express integration works before loading new features on top

5. **Frontend: Wizard (client-side only)**
   - Zustand store + localStorage persistence
   - 7-step form with branching logic
   - Final step POSTs to `/api/personas` (v1.1 endpoint, zero backend change)
   - **Dependencies:** phase 4 (frontend scaffold)

6. **Frontend: Forecast view (Recharts timeline)**
   - Calls `/api/forecast/:portfolioId` from phase 2
   - P10/P50/P90 band chart component
   - **Dependencies:** phase 2 (forecast endpoint) + phase 4 (frontend scaffold)

7. **Frontend: Signals panel**
   - Calls `/api/signals` and `/api/signals/:ticker` from phase 3
   - **Dependencies:** phase 3 (signals endpoint) + phase 4 (frontend scaffold)

8. **Integration + polish**
   - `server.js` flip: `public/` → `frontend/dist/`
   - `npm run build` produces production bundle
   - Optional: `reportBuilder.js` accepts `?include=forecast,signals`
   - E2E tests updated for new frontend
   - Remove deprecated `public/` assets
   - **Dependencies:** all prior phases

**Critical ordering rule:** Do not flip `server.js` static root to `frontend/dist/` until the React app can replace the SPA's views. Maintain the legacy SPA in `public/` through phases 1-7; only switch in phase 8.

### Phase Ordering Alternatives Considered

- **"Frontend first, backend last"** — rejected: leaves frontend calling nonexistent endpoints, no testable state until the very end
- **"Monolithic v2.0 phase"** — rejected: 8 concerns in one phase is unreviewable and hits the roadmap's coarse-but-not-unreasonable phase sizing (v1.1 shipped 11 reqs in 2 phases, but those were tightly coupled)
- **"NewsAPI before Forecast"** — rejected: forecast has zero external deps (more resilient to ship first), news has quota risk (better to land after simpler win)

---

## 7. Configuration Changes

### 7.1 Environment Variables

`src/config/env.js` gains validation for:

| Variable | Type | Default | Required? | Purpose |
|----------|------|---------|-----------|---------|
| `NEWSAPI_KEY` | string | — | **Yes** (if signals enabled) | NewsAPI.org authentication |
| `SIMULATION_RUNS` | integer (100-10000) | `1000` | No | Monte Carlo runs per forecast request |
| `FORECAST_CACHE_TTL_MS` | integer | `86_400_000` (24h) | No | Historical volatility cache TTL |
| `NEWS_CACHE_TTL_MS` | integer | `600_000` (10min) | No | News cache TTL |
| `NEWSAPI_BASE_URL` | string | `https://newsapi.org/v2` | No | Override for testing/mocking |

Add feature flags for safe rollout:
- `DISABLE_SIGNALS` — skip signalService wiring (for environments without NEWSAPI_KEY)
- `DISABLE_FORECAST` — skip forecast endpoint registration (for degraded operation)

Both default to `false`. Signals + forecast endpoints return 503 `FEATURE_DISABLED` when the corresponding flag is set.

### 7.2 `.env.example`

Create `.env.example` at repo root (does not exist yet) to document required vars:
```
PORT=5000
NODE_ENV=development
LOG_LEVEL=info
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5000
NEWSAPI_KEY=your-newsapi-org-key-here
SIMULATION_RUNS=1000
```

### 7.3 `src/config/cors.js` Changes

Current CORS allows `http://localhost:5000` by default (same-origin). Add `http://localhost:5173` (Vite dev server) to dev allowlist.

**Pattern (recommended):**
```javascript
const defaultOrigins = process.env.NODE_ENV === 'production'
  ? `http://localhost:${PORT}`
  : `http://localhost:${PORT},http://localhost:5173`;
```

Production keeps the strict same-origin policy.

### 7.4 `src/config/constants.js` (Minor)

Add constants for new signal logic (keep magic numbers out of service code):
```javascript
export const SIGNAL_THRESHOLDS = {
  BUY: 60,    // combined sentiment + momentum
  SELL: -40,
  CONFIDENCE_FLOOR: 20,
};

export const NEWS_LOOKBACK_DAYS = 7;
export const FORECAST_HORIZONS = {
  '1y':  { years: 1,  tradingDays: 252 },
  '5y':  { years: 5,  tradingDays: 1260 },
  '10y': { years: 10, tradingDays: 2520 },
  '20y': { years: 20, tradingDays: 5040 },
};
```

### 7.5 Middleware Changes

`server.js` middleware order stays the same. Only additions:
- Nothing changes in the middleware stack structure
- New rate limiters registered in `src/middleware/rateLimiter.js`, applied per-route in feature routers (not globally)

### 7.6 Package.json Dependencies (New)

**Root `package.json`:** No new backend deps (newsService uses `node-fetch` already installed; forecastService is pure math).

**New `frontend/package.json` (separate):**

```json
{
  "name": "apds-frontend",
  "private": true,
  "version": "2.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "react-router-dom": "^6.26.0",
    "@tanstack/react-query": "^5.51.0",
    "zustand": "^4.5.0",
    "react-hook-form": "^7.52.0",
    "zod": "^3.25.0",
    "recharts": "^2.12.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.0",
    "vite": "^5.4.0",
    "@playwright/test": "^1.59.1"
  }
}
```

**Note:** `zod` duplicated in both package.jsons is intentional — frontend schemas share validation logic with backend but bundled separately. Version pinned to avoid drift.

---

## 8. Anti-Patterns to Avoid

### 8.1 Do NOT: Create a Backend Wizard Session Store

Adding `wizard_sessions.json` or a wizard state table introduces stateful sessions in a stateless API. Single-user local dashboard does not need this. If multi-device sync is ever required, it's a separate feature with real auth requirements.

### 8.2 Do NOT: Mutate the Defense Report Shape

`reportBuilder.js` output is the API contract the legacy SPA depends on during the migration phase. Add fields (e.g., `forecast`, `signals`) **optionally** behind a query param until the React app fully replaces the legacy SPA. Then consider schema v2 and deprecation.

### 8.3 Do NOT: Bundle a Heavy ML Library for Sentiment

Keyword-based sentiment (positive/negative word lists) ships in ~5KB. `natural`, `sentiment`, or TensorFlow.js balloon the runtime without proportional accuracy gain for 7-day NewsAPI windows. Ship minimal; upgrade only when measured signal quality is inadequate.

### 8.4 Do NOT: Share Code Between Frontend and Backend via Symlinks

Tempting (e.g., symlink `frontend/src/shared/schemas` → `src/schemas`), but breaks Vite's module graph, breaks Playwright tests, and entangles two independent build pipelines. If sharing is needed, extract to a tiny `shared/` package with its own `package.json` — but only when the pain justifies the plumbing.

### 8.5 Do NOT: Run Monte Carlo in a Web Worker on Server

1000 runs × 252 days × 5 holdings ≈ 1.26M multiplications — completes in <100ms on Node. `worker_threads` adds complexity without benefit for this scale. Revisit if `SIMULATION_RUNS` ever exceeds 10_000.

### 8.6 Do NOT: Cache NewsAPI Responses to Disk

NewsAPI TOS restricts redistribution. In-memory cache is fine (single user, ephemeral); JSON file cache may violate terms. Review `https://newsapi.org/terms` before adding persistence.

---

## 9. Scalability Considerations

For a single-user local dashboard, "scalability" means responsiveness — not concurrency.

| Concern | Current (v1.1) | After v2.0 | Mitigation |
|---------|----------------|------------|------------|
| Memory footprint | ~50 MB (Express + quotes cache) | ~60 MB (+ news cache) | In-memory caches bounded by TTL |
| API response time | <200ms (quotes cache hit) | <200ms same + <100ms forecast + <500ms signals (first call, news fetch) | News cache 10min keeps repeat hits fast |
| Build time | N/A (pre-built SPA) | ~3-5s Vite build | Acceptable — dev mode has HMR |
| Cold start | <500ms | <700ms (larger dist + frontend init) | Not user-facing for local dashboard |
| NewsAPI quota | 0 | ~50-100 calls/day | 10-min cache + per-ticker consolidation |

If real usage ever escalates (multi-user), the natural migration path is: JSON → SQLite, in-memory cache → Redis, stateless wizard remains stateless.

---

## Sources

- [Vite Backend Integration](https://vite.dev/guide/backend-integration) — HIGH confidence, official docs
- [Vite Server Options (proxy config)](https://vite.dev/config/server-options) — HIGH confidence, official docs
- [Vite Build Options](https://vite.dev/config/build-options) — HIGH confidence, official docs
- [yahoo-finance2 on npm](https://www.npmjs.com/package/yahoo-finance2) — HIGH confidence, verified historical module exists
- [Express Router modularization patterns](https://copyprogramming.com/howto/express-js-use-routes-in-separate-file) — MEDIUM confidence, corroborated by multiple sources
- [Monte Carlo GBM for stock prices (Medium article by Zhijing Eu)](https://medium.com/analytics-vidhya/building-a-monte-carlo-method-stock-price-simulator-with-geometric-brownian-motion-and-bootstrap-e346ff464894) — MEDIUM confidence, algorithm well-documented
- [NewsAPI.org for financial news](https://medium.com/neural-engineer/financial-news-sentiment-analysis-for-us-stocks-using-newsapi-org-31d0417895b1) — MEDIUM confidence, verified 100 req/day free tier
- [React wizard multi-step patterns](https://medium.com/doctolib/how-to-build-a-smart-multi-step-form-in-react-359469c32bbe) — MEDIUM confidence, stateless vs stateful tradeoffs
- Existing codebase (`server.js`, `src/routes/api.js`, `src/services/*.js`, `.planning/PROJECT.md`, `.planning/milestones/v1.1-research/ARCHITECTURE.md`) — HIGH confidence, direct source of truth

---

## Confidence Summary

| Area | Confidence | Notes |
|------|------------|-------|
| Directory structure (frontend/) | HIGH | Matches ecosystem convention; no monorepo tooling needed |
| Express ↔ Vite integration (dev + prod) | HIGH | Verified against Vite official docs |
| Service file placement (src/services/) | HIGH | Mirrors existing pattern precisely |
| Route file split | HIGH | Existing api.js size + idiomatic Express pattern |
| Wizard = client-only | HIGH | Single-user dashboard constraint + existing persona CRUD |
| Monte Carlo algorithm (GBM) | HIGH | Standard financial modeling, well-documented |
| NewsAPI cache pattern | HIGH | Direct reuse of marketData.js cache design |
| Sentiment approach (keyword vs ML) | MEDIUM | Keyword is reasonable MVP; accuracy unmeasured until shipped |
| Build order sequencing | HIGH | Derives from dependency graph; flexible on swap of phases 2/3 |
| Historical volatility source | HIGH | yahoo-finance2.historical() confirmed in package |
