# Architecture

**Analysis Date:** 2026-04-14

## Pattern Overview

**Overall:** Layered MVC-style with separated concerns (API routes, business logic services, data persistence)

**Key Characteristics:**
- Express.js REST API serving a pre-built SPA frontend
- Three distinct layers: routes, services, data access
- Functional programming style with async/await and immutable data updates
- Modular service architecture with clear dependencies
- JSON file-based persistence for portfolio and watchlist data

## Layers

**API Layer (Routes):**
- Purpose: Handle HTTP requests, validate input, orchestrate services, return JSON responses
- Location: `src/routes/api.js`
- Contains: REST endpoints for health checks, defense reports, market data, portfolios, and watchlists
- Depends on: Service layer (reportBuilder, marketData, portfolioStore)
- Used by: Express server at `server.js`

**Business Logic Layer (Services):**
- Purpose: Implement domain logic for stress calculations, market data fetching, portfolio management, and report generation
- Location: `src/services/`
- Contains: Five specialized services handling distinct concerns
- Depends on: Market data service, configuration constants
- Used by: Routes layer

**Data Access Layer (Persistence):**
- Purpose: Load and save portfolio/watchlist JSON files, provide repository interface
- Location: `src/services/portfolioStore.js` (combined with business logic)
- Contains: CRUD operations for portfolios and watchlists
- Depends on: fs/promises for file I/O
- Used by: Routes via service layer

**Configuration Layer:**
- Purpose: Centralize constants, personas, preset holdings, tracked symbols
- Location: `src/config/constants.js`
- Contains: PORT, TRACKED_SYMBOLS, FALLBACK_PRICES, PERSONAS, PRESET_HOLDINGS, cache TTL
- Used by: Market data service, report builder, API routes

**Frontend Layer:**
- Purpose: User interface served as static assets
- Location: `public/` (pre-built vanilla JS application)
- Contains: Single-page application compiled to `assets/index-D8xg3hvy.js`
- Built with: Perplexity Computer / vanilla JavaScript
- Served by: Express static middleware

## Data Flow

**Report Generation Flow:**

1. Client requests `/api/defense-report?persona=retail` 
2. Routes handler calls `buildReport(personaId)` from reportBuilder service
3. reportBuilder fetches quotes via `getQuotes()` from marketData service
4. marketData either returns cached quotes (< 60s) or fetches fresh data from Yahoo Finance API
5. reportBuilder computes stress score via `computeStressScore(quotes)` from stressEngine
6. stressEngine calculates scalar 0-100 based on VIX, SPY, HYG, GLD price changes
7. reportBuilder builds comprehensive report object with persona, holdings, signals, recovery estimates
8. Routes returns report as JSON to frontend

**Portfolio Stress Test Flow:**

1. Client requests `/api/portfolios/:id/stress-test`
2. Routes fetches current market quotes via `getQuotes()`
3. Routes calls `stressTestPortfolio(id, quotes)` from portfolioStore
4. portfolioStore loads portfolio JSON, calculates stress score
5. For each holding, enriches with market data and estimated drawdown
6. Calculates portfolio-level drawdown, hedge ratio, risk rating
7. Returns enriched portfolio with stress metrics

**Portfolio CRUD Flow:**

1. Client requests POST/PUT/GET/DELETE `/api/portfolios*`
2. Routes validates input (name, holdings array, weights sum to 1.0)
3. Routes calls portfolioStore CRUD functions
4. portfolioStore loads all portfolios from `data/portfolios.json`
5. Performs immutable update (spread array to create new array)
6. Saves updated array back to JSON file
7. Returns updated/deleted portfolio or error

**State Management:**

- **Market quotes:** Cached in-memory with 60-second TTL in marketData service
- **Portfolios/Watchlists:** Persisted to JSON files in `data/` directory
- **Fallback data:** FALLBACK_PRICES used if Yahoo Finance API unavailable
- **No database:** All state in JSON files and in-memory caches

## Key Abstractions

**Market Quote Envelope:**
- Purpose: Standardize market data from Yahoo Finance API
- Examples: `src/services/marketData.js` (buildQuoteFromYahoo)
- Pattern: Extract raw API response into consistent shape with: symbol, price, change, changePercent, prevClose, dayHigh, dayLow, volume, marketCap, shortName

**Stress Score Calculation:**
- Purpose: Reduce market state to single 0-100 scalar representing portfolio stress
- Examples: `src/services/stressEngine.js` (computeStressScore)
- Pattern: Weighted sum of VIX level, SPY change, credit spread (HYG), gold move, capped at 100

**Stress Score Interpretation:**
- Purpose: Transform numeric stress score into actionable signals
- Examples: computeRegime, computeActionTier, computeSentiment, computeVelocity, buildSignals
- Pattern: Threshold-based classification of score into regime names, action tiers, sentiment labels

**Portfolio Enrichment:**
- Purpose: Add market data and stress-derived metrics to portfolio holdings
- Examples: `src/services/portfolioStore.js` (stressTestPortfolio)
- Pattern: Fetch quotes for each holding, calculate beta-adjusted drawdown, accumulate to portfolio level

**Persona:**
- Purpose: Define investor type profiles with capital, risk tolerance, deployment strategy
- Examples: retail ($1M, moderate), blackrock ($2.4B AUM, conservative), jpm ($850M AUM, moderate)
- Pattern: Objects in PERSONAS constant with id, name, investorType, capital, riskTolerance, deployConfig

## Entry Points

**HTTP Entry Point:**
- Location: `server.js`
- Triggers: `npm start` or `node server.js`
- Responsibilities: Initialize Express app, mount CORS and JSON middleware, mount API router, serve static frontend, listen on PORT

**API Entry Point:**
- Location: `src/routes/api.js`
- Triggers: HTTP requests to `/api/*` paths
- Responsibilities: Route requests to appropriate handlers, validate input, call services, return JSON responses

**Report Generation Entry Point:**
- Location: `src/services/reportBuilder.js` (buildReport function)
- Triggers: GET `/api/defense-report?persona=retail|blackrock|jpm`
- Responsibilities: Fetch market data, compute stress metrics, build comprehensive report object

## Error Handling

**Strategy:** Try-catch at route layer with error message passed back to client

**Patterns:**
- Routes wrap service calls in try-catch blocks
- On error, log to console and return HTTP error response (400, 404, 500)
- portfolioStore throws descriptive errors for not found (404), validation (400)
- Routes detect error type from message string (e.g., "not found") to set appropriate HTTP status
- Market data service logs failures to console, falls back to cached or default prices
- No throwing from service layer for expected failures — use fallbacks or null returns

## Cross-Cutting Concerns

**Logging:** Console.log used throughout for errors and warnings (development-focused, not production-ready)

**Validation:** Input validation at route layer before calling services
- Portfolio creation: name required (non-empty string), holdings required (non-empty array), weights sum to 1.0
- Watchlist creation: name required (non-empty string), symbols required (non-empty array)
- Portfolio update: optional name/holdings fields, same validation if provided

**Authentication:** Not implemented (publicly accessible API)

**Data Transformation:** Each service responsible for converting between API responses and internal formats
- marketData transforms Yahoo Finance API response to quote envelope
- reportBuilder transforms service outputs to report structure
- portfolioStore persists/deserializes portfolio JSON

---

*Architecture analysis: 2026-04-14*
