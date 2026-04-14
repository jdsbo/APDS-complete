# Codebase Structure

**Analysis Date:** 2026-04-14

## Directory Layout

```
APDS-complete/
├── server.js                  # Express server entry point
├── package.json               # Dependencies: express, cors, yahoo-finance2, node-fetch
├── package-lock.json          # Locked dependency versions
├── playwright.config.mjs       # E2E test configuration
├── .planning/                 # Documentation and planning artifacts
│   └── codebase/              # Generated codebase analysis
├── src/                       # Backend source code
│   ├── config/
│   │   └── constants.js       # App configuration, personas, tracked symbols
│   ├── routes/
│   │   └── api.js             # Express Router with all REST endpoints
│   ├── services/              # Business logic and data access
│   │   ├── marketData.js      # Yahoo Finance integration, quote caching
│   │   ├── stressEngine.js    # Stress scoring, regime classification
│   │   ├── reportBuilder.js   # Defense report generation
│   │   ├── portfolioStore.js  # Portfolio/watchlist CRUD + persistence
│   │   └── insights.js        # Static market insights data
│   └── data/                  # (Reserved for future data access layer)
├── public/                    # Frontend static assets (pre-built SPA)
│   ├── index.html             # Single-page app shell
│   └── assets/
│       ├── index-D8xg3hvy.js  # Compiled vanilla JS application
│       └── index-BXDZoque.css # Compiled CSS
├── data/                      # Persistent JSON data files
│   ├── portfolios.json        # User-created portfolios
│   └── watchlists.json        # User-created watchlists
├── tests/                     # Test suite
│   └── e2e.spec.mjs           # Playwright E2E tests
└── test-results/              # Playwright test output artifacts
```

## Directory Purposes

**src/:**
- Purpose: All backend source code
- Contains: Configuration, routing, services for business logic
- Key files: `server.js` is the runtime entry, routes delegate to services

**src/config/:**
- Purpose: Centralized application configuration
- Contains: Environment variables, tracked market symbols, personas, preset holdings
- Key files: `constants.js` - PORT, TRACKED_SYMBOLS, FALLBACK_PRICES, PERSONAS, PRESET_HOLDINGS, CACHE_TTL_MS

**src/routes/:**
- Purpose: HTTP request handling and routing
- Contains: Express Router with all API endpoints
- Key files: `api.js` - 15 REST endpoints for health, reports, quotes, portfolios, watchlists

**src/services/:**
- Purpose: Business logic, market data fetching, calculations, data persistence
- Contains: Five specialized service modules
- Key files:
  - `marketData.js` - Yahoo Finance API client with quote caching
  - `stressEngine.js` - Stress scoring algorithms and market regime classification
  - `reportBuilder.js` - Orchestrates services to build defense reports
  - `portfolioStore.js` - CRUD operations and JSON file persistence
  - `insights.js` - Static market insights (helium, uranium, rare earth)

**public/:**
- Purpose: Frontend static assets
- Contains: Pre-built single-page application
- Key files: `index.html` (app shell), `assets/index-*.js` (compiled JS)
- Generated: Yes (built separately, committed as dist artifacts)
- Served by: Express static middleware at `app.use(express.static())`

**data/:**
- Purpose: Persistent JSON storage
- Contains: User-created portfolios and watchlists
- Key files: `portfolios.json`, `watchlists.json` (created on first write)
- Committed: No (Git-ignored, user data)

**tests/:**
- Purpose: E2E testing
- Contains: Playwright tests covering critical user flows
- Key files: `e2e.spec.mjs` - Multi-scenario test suite

## Key File Locations

**Entry Points:**
- `server.js`: HTTP server startup and middleware setup
- `src/routes/api.js`: REST endpoint definitions
- `public/index.html`: Frontend app shell

**Configuration:**
- `src/config/constants.js`: PORT, symbols, personas, cache TTL

**Core Logic:**
- `src/services/marketData.js`: Market data fetching and caching
- `src/services/stressEngine.js`: Stress calculations and scoring
- `src/services/reportBuilder.js`: Report orchestration
- `src/services/portfolioStore.js`: Portfolio persistence and enrichment

**Frontend:**
- `public/assets/index-D8xg3hvy.js`: Main SPA JavaScript bundle
- `public/assets/index-BXDZoque.css`: Compiled stylesheet

**Testing:**
- `tests/e2e.spec.mjs`: Playwright E2E test suite

## Naming Conventions

**Files:**
- camelCase for all source files (e.g., `marketData.js`, `stressEngine.js`)
- Service files named by domain: `marketData`, `stressEngine`, `portfolioStore`, `reportBuilder`
- Routes file: `api.js`
- Config file: `constants.js`

**Directories:**
- lowercase with hyphens for multi-word dirs: `src/config/`, `src/routes/`, `src/services/`, `src/data/`
- camelCase for Node modules and public assets

**Functions:**
- camelCase for all function names
- Prefixed with verb: `getQuotes`, `buildReport`, `computeStressScore`, `stressTestPortfolio`
- Query/read functions start with `get` or `fetch`
- Build/generate functions start with `build` or `compute`
- Create/update/delete use clear CRUD verbs: `createPortfolio`, `updateWatchlist`, `deletePortfolio`

**Variables:**
- camelCase for all variables
- Descriptive names: `cachedQuotes`, `stressScore`, `enrichedHoldings`, `portfolioDrawdown`
- Constants in SCREAMING_SNAKE_CASE: `TRACKED_SYMBOLS`, `FALLBACK_PRICES`, `CACHE_TTL_MS`

**Data Objects:**
- API responses: kebab-case keys where appropriate, otherwise camelCase
- Portfolio: `{id, name, holdings: [{ticker, weight, ...}], createdAt, updatedAt}`
- Watchlist: `{id, name, symbols: [], createdAt, updatedAt}`
- Quote: `{symbol, price, change, changePercent, prevClose, dayHigh, dayLow, volume, marketCap, shortName}`

## Where to Add New Code

**New Feature (endpoint + business logic):**
- Primary code: `src/routes/api.js` (add router method), `src/services/newModule.js` (create service)
- Tests: `tests/e2e.spec.mjs` (add scenario)

**New Service Module:**
- Implementation: `src/services/newDomain.js`
- Export functions from service, import in `src/routes/api.js`
- Follow naming pattern: descriptive camelCase filename, verb-prefixed function names

**New Configuration:**
- Add to: `src/config/constants.js`
- Export as named constant (SCREAMING_SNAKE_CASE)
- Import in services/routes as needed

**Utilities/Helpers:**
- Create: `src/services/helperName.js` (if domain-specific) or `src/utils/helperName.js` (if general)
- Keep files focused: 200-400 lines max

**Static Data/Insights:**
- Similar to current `src/services/insights.js`: Create module, export data generation function
- Preferred: Create function that returns data object (allows future parameterization)

## Special Directories

**data/:**
- Purpose: Persistent user data storage
- Generated: Yes (JSON files created on first portfolio/watchlist creation)
- Committed: No (Git-ignored, user-specific data)
- Format: JSON arrays of portfolio and watchlist objects

**test-results/:**
- Purpose: Playwright E2E test artifacts (screenshots, traces, videos)
- Generated: Yes (created during test runs)
- Committed: No (Build artifacts)

**public/assets/:**
- Purpose: Pre-compiled SPA JavaScript and CSS bundles
- Generated: Yes (built from source, committed to repo)
- Committed: Yes (Distribution artifacts for deployment)
- Note: Hash in filename (index-D8xg3hvy.js) changes when content changes

**.planning/codebase/:**
- Purpose: Generated codebase analysis documents
- Generated: Yes (by gsd:map-codebase command)
- Committed: Yes (Reference documentation)
- Contains: ARCHITECTURE.md, STRUCTURE.md, CONVENTIONS.md, TESTING.md, CONCERNS.md

## File Organization Principles

**High Cohesion, Low Coupling:**
- Each service module handles one domain (market data, stress, portfolios, etc.)
- Routes layer orchestrates services without knowing implementation details
- Services import only what they need, export focused functions

**Small Files Preferred:**
- Largest file: `src/routes/api.js` (~207 lines) for all endpoints (acceptable as router)
- Service files: 90-200 lines each, focused on single domain
- Exception: stressEngine.js is 192 lines due to multiple signal calculation functions (related, acceptable)

**Clear Separation:**
- Configuration in `constants.js` (not scattered in services)
- Routing in `api.js` (not mixed with business logic)
- Business logic in services (not in routes)
- Persistence in portfolioStore (single source of truth for JSON I/O)

---

*Structure analysis: 2026-04-14*
