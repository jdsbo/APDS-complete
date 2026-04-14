# External Integrations

**Analysis Date:** 2026-04-14

## APIs & External Services

**Market Data:**
- **Yahoo Finance API** - Stock/ETF quotes and fundamentals
  - SDK/Client: `yahoo-finance2` (v3.14.0)
  - Implementation: `src/services/marketData.js`
  - Symbols tracked: SPY, QQQ, ^VIX, HYG, GLD, TLT, IWM, SHY
  - Auth: None required (public API, Yahoo handles rate limiting)
  - Method: `yf.quote(symbols)` returns price, change, volume, market cap
  - Fallback: Hardcoded prices used on fetch failure
  - Cache: 1-minute TTL with in-memory storage
  - Error handling: Graceful degradation to fallback prices with console warning

## Data Storage

**Databases:**
- None - no SQL/NoSQL database configured

**File Storage:**
- Local filesystem only
- Location: `data/` directory in project root
  - `data/portfolios.json` - User-created portfolio definitions
  - `data/watchlists.json` - User-created watchlist definitions
- Read/Write: Node.js `fs/promises` module (`readFile`, `writeFile`)
- Format: JSON with pretty-printing (2-space indentation)
- Implementation: `src/services/portfolioStore.js` (functions: `loadJson`, `saveJson`)

**Caching:**
- In-memory only (no Redis or external cache)
- Quote cache: 60-second TTL refreshed automatically

## Authentication & Identity

**Auth Provider:**
- Custom (none) - Public API, no authentication layer
- All API endpoints are public (no auth middleware)
- Portfolio and watchlist management is local only (no user accounts)

## Monitoring & Observability

**Error Tracking:**
- None detected - No Sentry, Datadog, or similar

**Logs:**
- `console.warn()` - Yahoo Finance fetch failures and fallback usage
  - Example: `src/services/marketData.js` line 55, 77
- `console.error()` - API error handling
  - Example: `src/routes/api.js` line 26, 45
- No structured logging library (Pino, Winston, etc.)

## CI/CD & Deployment

**Hosting:**
- Not deployed (local development only)
- Configured for localhost:5000

**CI Pipeline:**
- No CI/CD automation detected
- E2E tests can be run locally with Playwright

## Environment Configuration

**Required env vars:**
- `PORT` (optional, defaults to 5000)

**Secrets location:**
- No secrets required
- No `.env` file needed
- All configuration is hardcoded or environment-driven

## Webhooks & Callbacks

**Incoming:**
- None detected

**Outgoing:**
- None detected - No external notification services

## Frontend Integration

**Static File Serving:**
- Express serves pre-built frontend from `public/` directory
- `server.js` line 13: `app.use(express.static(path.join(__dirname, 'public')))`
- Frontend assets: `public/index.html` (SPA root)
- CSS/JS: `public/assets/` (pre-built bundles)
  - `index-D8xg3hvy.js` (main bundle, Vite-built)

**CORS Configuration:**
- Enabled globally: `app.use(cors())` in `server.js` line 11
- Allows all origins (permissive for local development)

## Test Infrastructure

**E2E Testing:**
- Framework: Playwright v1.59.1
- Config: `playwright.config.mjs`
- Browser: Chromium only
- Test directory: `tests/`
- Base URL: `http://localhost:5000`
- Test timeout: 30 seconds
- Expect timeout: 10 seconds
- Tracing: Enabled on first retry
- Parallel: Disabled (`fullyParallel: false`)
- Reporter: List format

## Request Parsing

**JSON Handling:**
- Express JSON middleware: `app.use(express.json())`
- Parser for request body in API endpoints

**Query Parameters:**
- Manual parsing in route handlers
  - Example: `src/routes/api.js` line 35-36 for symbol splitting

## Data Flow Patterns

**Quotes Fetching:**
1. Client requests `/api/quotes` or `/api/quotes?symbols=SPY,QQQ`
2. Route handler calls `getQuotes()` or `getQuotesForSymbols(symbols)` from `marketData.js`
3. Service checks in-memory cache (1-minute TTL)
4. If expired/missing, fetches from Yahoo Finance API
5. On failure, uses hardcoded fallback prices
6. Returns keyed object: `{ SPY: {...}, QQQ: {...} }`

**Portfolio Stress Testing:**
1. Client requests `/api/portfolios/:id/stress-test`
2. Route handler fetches market quotes and portfolio data
3. `stressEngine.js` computes stress score from VIX, SPY, HYG, GLD movements
4. Each holding enriched with current price and estimated drawdown
5. Portfolio-level metrics calculated (drawdown, hedge ratio, risk rating)

**Defense Report Generation:**
1. Client requests `/api/defense-report?persona=retail`
2. `reportBuilder.js` orchestrates service calls:
   - Fetches quotes via `marketData.js`
   - Computes stress metrics via `stressEngine.js`
   - Builds insights from hardcoded data in `insights.js`
3. Returns comprehensive report with regime, signals, analogs, recovery estimates

## Fallback & Resilience

**Quote Fallback:**
```javascript
// src/services/marketData.js
const FALLBACK_PRICES = {
  SPY: 640, QQQ: 568, '^VIX': 29, HYG: 78.75,
  GLD: 416, TLT: 86, IWM: 195, SHY: 84,
};
```
- Used when Yahoo Finance API is unavailable
- Stale values, suitable for development/testing only

**Error Handling:**
- API endpoints catch exceptions and return 500 or 4xx status codes
- File operations fail gracefully with fallback empty arrays
- Missing portfolio/watchlist returns 404 Not Found

---

*Integration audit: 2026-04-14*
