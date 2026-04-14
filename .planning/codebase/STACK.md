# Technology Stack

**Analysis Date:** 2026-04-14

## Languages

**Primary:**
- JavaScript (ES6+ modules) - Backend server and business logic
- JavaScript (ES6+) - E2E tests and configuration

## Runtime

**Environment:**
- Node.js (v18+) - Server runtime, specified in `package.json` engines field

**Package Manager:**
- npm - Dependency management
- Lockfile: `package-lock.json` present (generated on 2025-04-06)

## Frameworks

**Core:**
- Express.js (v4.18.2) - HTTP server, routing, middleware (entry: `server.js`)
- CORS (v2.8.5) - Cross-origin request handling

**Testing:**
- Playwright (v1.59.1) - End-to-end testing framework
  - Config: `playwright.config.mjs`
  - Test directory: `tests/`
  - Browser: Chromium only
  - BaseURL: `http://localhost:5000`

**Development:**
- Node-fetch (v3.3.2) - HTTP client for external API calls

## Key Dependencies

**Critical:**
- **yahoo-finance2** (v3.14.0) - Yahoo Finance market data API client
  - Used in `src/services/marketData.js` for quote fetches
  - Handles ETF and stock symbols: SPY, QQQ, VIX, HYG, GLD, TLT, IWM, SHY
  - Configured with `suppressNotices: ['yahooSurvey']` to reduce noise

**Infrastructure:**
- **express** (v4.18.2) - Web framework for API and static file serving
- **cors** (v2.8.5) - CORS middleware for frontend requests
- **node-fetch** (v3.3.2) - HTTP client (backup quotes fetching, potential future integrations)

## Configuration

**Environment:**
- `PORT` environment variable (defaults to 5000, read from `src/config/constants.js`)
- `.env` file support via `process.env.PORT`
- Runtime symbols and fallback prices hardcoded in `src/config/constants.js`

**Build:**
- No build step required (ES modules run natively with Node.js)
- Static assets served from `public/` directory via Express
- No bundler or transpiler configured

## Entry Points

**Server:**
- `server.js` - Main application entry point
  - Initializes Express app
  - Sets up CORS middleware
  - Configures static file serving from `public/`
  - Mounts API router at `/api`
  - Listens on configurable `PORT`

**API Routes:**
- `src/routes/api.js` - Express Router handling all API endpoints
  - Health check: `GET /api/health`
  - Defense report: `GET /api/defense-report`
  - Quotes: `GET /api/quotes`
  - Portfolios: CRUD operations and stress testing
  - Watchlists: CRUD operations with quote enrichment

## Data Storage

**Persistence:**
- Local filesystem (JSON files in `data/` directory)
- Files: `portfolios.json`, `watchlists.json`
- Read/write via Node.js `fs/promises` module
- Implements fallback graceful degradation on file read errors

## Caching

**Quote Cache:**
- In-memory cache with TTL (1 minute = 60,000 ms)
- Cache variables: `cachedQuotes`, `cacheTimestamp` in `marketData.js`
- Configurable via `CACHE_TTL_MS` constant
- Automatic refresh on TTL expiration or `forceRefresh` flag

**Fallback System:**
- Hardcoded fallback prices in `FALLBACK_PRICES` constant
- Used when Yahoo Finance API fails or during development

## Platform Requirements

**Development:**
- Node.js v18+ (engines field in `package.json`)
- npm (or compatible package manager)
- No additional system dependencies

**Production:**
- Node.js v18+ runtime
- Network access to Yahoo Finance API
- Writable filesystem for data storage (`data/` directory)
- TCP port 5000 (or configured PORT)

## Module System

**Type:** ES Modules (ESM)
- `"type": "module"` in `package.json`
- All imports use `import` syntax
- URL-based imports for `import.meta.url` support
- Path resolution: `path` and `fileURLToPath` utilities

## Scripts

**Available Commands:**
- `npm start` - Start production server: `node server.js`

---

*Stack analysis: 2026-04-14*
