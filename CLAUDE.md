<!-- GSD:project-start source:PROJECT.md -->
## Project

**APDS — Portfolio Defense System**

A live financial portfolio stress monitoring dashboard that fetches real market data (SPY, QQQ, VIX, HYG, GLD) and computes stress scores to help investors assess portfolio risk. Serves three investor personas (Retail $1M, JPM Wealth $850M, BlackRock Institutional $2.4B) with actionable defense reports across five views: Summary, Analysis, Action, Deploy, and Insights.

**Core Value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

### Constraints

- **Tech stack**: Node.js/Express with ES modules — existing architecture, no migration
- **Data source**: Yahoo Finance API — external dependency, rate limits apply
- **Frontend**: Pre-built SPA — backend changes only, no frontend modifications
- **Persistence**: JSON file storage — no database introduction in this milestone
<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->
## Technology Stack

## Languages
- JavaScript (ES6+ modules) - Backend server and business logic
- JavaScript (ES6+) - E2E tests and configuration
## Runtime
- Node.js (v18+) - Server runtime, specified in `package.json` engines field
- npm - Dependency management
- Lockfile: `package-lock.json` present (generated on 2025-04-06)
## Frameworks
- Express.js (v4.18.2) - HTTP server, routing, middleware (entry: `server.js`)
- CORS (v2.8.5) - Cross-origin request handling
- Playwright (v1.59.1) - End-to-end testing framework
- Node-fetch (v3.3.2) - HTTP client for external API calls
## Key Dependencies
- **yahoo-finance2** (v3.14.0) - Yahoo Finance market data API client
- **express** (v4.18.2) - Web framework for API and static file serving
- **cors** (v2.8.5) - CORS middleware for frontend requests
- **node-fetch** (v3.3.2) - HTTP client (backup quotes fetching, potential future integrations)
## Configuration
- `PORT` environment variable (defaults to 5000, read from `src/config/constants.js`)
- `.env` file support via `process.env.PORT`
- Runtime symbols and fallback prices hardcoded in `src/config/constants.js`
- No build step required (ES modules run natively with Node.js)
- Static assets served from `public/` directory via Express
- No bundler or transpiler configured
## Entry Points
- `server.js` - Main application entry point
- `src/routes/api.js` - Express Router handling all API endpoints
## Data Storage
- Local filesystem (JSON files in `data/` directory)
- Files: `portfolios.json`, `watchlists.json`
- Read/write via Node.js `fs/promises` module
- Implements fallback graceful degradation on file read errors
## Caching
- In-memory cache with TTL (1 minute = 60,000 ms)
- Cache variables: `cachedQuotes`, `cacheTimestamp` in `marketData.js`
- Configurable via `CACHE_TTL_MS` constant
- Automatic refresh on TTL expiration or `forceRefresh` flag
- Hardcoded fallback prices in `FALLBACK_PRICES` constant
- Used when Yahoo Finance API fails or during development
## Platform Requirements
- Node.js v18+ (engines field in `package.json`)
- npm (or compatible package manager)
- No additional system dependencies
- Node.js v18+ runtime
- Network access to Yahoo Finance API
- Writable filesystem for data storage (`data/` directory)
- TCP port 5000 (or configured PORT)
## Module System
- `"type": "module"` in `package.json`
- All imports use `import` syntax
- URL-based imports for `import.meta.url` support
- Path resolution: `path` and `fileURLToPath` utilities
## Scripts
- `npm start` - Start production server: `node server.js`
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

## Module System
- All JavaScript files use ES modules (`import`/`export`)
- `package.json` specifies `"type": "module"`
- File extensions: `.js` for source, `.mjs` for test files (Playwright)
- No CommonJS (`require`) anywhere in codebase
- Always use relative imports from module location
- Construct `__dirname` from `import.meta.url` for file path operations:
## Naming Patterns
- camelCase for all function names
- Descriptive verbs for action functions: `getQuotes()`, `buildReport()`, `computeStressScore()`
- Prefix factories/builders with `build`: `buildReport()`, `buildInsights()`, `buildQuoteFromYahoo()`
- Prefix getters with `get`: `getQuotes()`, `getPortfolios()`, `getPortfolio()`
- Prefix predicates with `is`/`has`: `isLiveData()`
- Prefix compute functions with `compute`: `computeStressScore()`, `computeRegime()`
- camelCase for all variables
- Const for immutable values: `const PORT = process.env.PORT || 5000`
- Let for reassignable (cache updates): `let cachedQuotes = null`
- Descriptive names reflecting purpose: `stressScore`, `hedgeRatio`, `portfolioDrawdown`
- Collection names plural: `quotes`, `holdings`, `tickers`
- camelCase for object properties
- Snake_case for environment variables: `CACHE_TTL_MS`, `FALLBACK_PRICES`
- UPPER_SNAKE_CASE for constants: `TRACKED_SYMBOLS`, `PORT`, `PERSONAS`
- lowercase kebab-case for feature directories: `src/`, `tests/`
- Grouped by feature: `src/services/`, `src/routes/`, `src/config/`
- lowercase camelCase: `marketData.js`, `portfolioStore.js`, `stressEngine.js`
- Descriptive of module purpose
## Code Style
- 2-space indentation (consistent throughout)
- No explicit linter/formatter config files found (not enforced)
- LF line endings (Unix style)
- Prefer async/await over raw Promises
- Try-catch for error handling in async functions
- All async API handlers wrapped in try-catch blocks
- Use spread operator for immutability: `[...all, portfolio]` instead of `all.push()`
- Immutable array slice pattern for updates: `[...all.slice(0, idx), newItem, ...all.slice(idx + 1)]`
- Use `find()`, `filter()`, `map()`, `reduce()` for transformations
- Use `?.` for safe property access: `raw?.symbol`, `quote?.price`
- Use `??` for nullish fallback: `price: raw.regularMarketPrice ?? 0`
- Prefer `??` over `||` for false-y value handling
## Error Handling
- Every async route handler wrapped in try-catch
- Explicit error logging with context: `console.error('Operation failed:', err)`
- HTTP status codes set based on error context:
- Error detection: Check error message string for context: `err.message.includes('not found')`
- Market data requests fall back to FALLBACK_PRICES on API failure
- JSON file reads return default empty array/object on failure
- Cache handling with graceful degradation
## Input Validation
- Validate request body immediately after extraction
- Check type before use: `typeof name !== 'string'`
- Check constraints: weight `0–1`, arrays non-empty
- Return 400 with error message for invalid input
- Trim strings: `name.trim()`
- Weights must sum to 1.0 (±0.01 tolerance): `Math.abs(totalWeight - 1.0) > 0.01`
- Holdings/symbols arrays must be non-empty
- Tickers must be strings
- Symbols are uppercased and deduplicated: `[...new Set(symbols.map(s => s.toUpperCase()))]`
## Immutability
- All collection updates return new arrays, never mutate existing
- Object updates use spread: `{ ...existing, field: newValue }`
- Portfolio/watchlist files always overwritten completely (no in-place updates)
## Logging
- Errors logged with `console.error()`: `console.error('Report build failed:', err)`
- Warnings logged with `console.warn()`: `console.warn('Yahoo Finance fetch failed, using fallbacks:', err.message)`
- No `console.log()` in production code (only server startup)
- Server startup message on listen: `console.log(\`APDS running on http://localhost:${PORT}\`)`
- Prefix with operation: `'Report build failed:'`, `'Quotes fetch failed:'`
- Include error object: Always pass `err` as second argument
- Include relevant details: `'Quote fetch failed for ${symbols.join(\', \')}'`
## Comments
- Use decorative ASCII dividers to organize large files
- Pattern: `// ─── Section Name ──────────────────────────────────────────`
- Found in: `src/routes/api.js`, `src/services/portfolioStore.js`, `tests/e2e.spec.mjs`
- Rare; code is self-documenting through naming
- Used mainly for complex calculations in `stressEngine.js`
- No JSDoc comments found
## Function Design
- `computeStressScore()`: 12 lines
- `getPortfolios()`: 2 lines
- `buildQuoteFromYahoo()`: 12 lines
- `getWatchlistWithQuotes()`: 13 lines
- Most functions take 1-3 parameters
- Object destructuring used for multiple parameters: `{ name, holdings }`
- Options objects use destructuring with defaults: `{ forceRefresh = false } = {}`
- Promise-based for async operations: `async function() { return data; }`
- Object returns for complex data structures
- Null for not-found queries (not undefined)
## Module Design
- Named exports for utilities and functions
- Default export for routers: `export default router;`
- Single responsibility: Each module handles one domain
- `src/config/constants.js`: Configuration values, persona definitions
- `src/routes/api.js`: HTTP endpoint handlers
- `src/services/marketData.js`: Yahoo Finance API integration
- `src/services/portfolioStore.js`: Portfolio and watchlist persistence (file-based)
- `src/services/reportBuilder.js`: Stress report orchestration
- `src/services/stressEngine.js`: Stress calculation logic
- `src/services/insights.js`: Static market insights data
## API Response Format
- Direct JSON object (no wrapper)
- HTTP status codes carry success/error semantics
- Error responses: `{ error: "message" }`
- Return object directly: `res.json(portfolio)`
- Return with metadata: `res.json({ quotes, live: isLiveData() })`
- Return array directly: `res.json(await getPortfolios())`
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

## Pattern Overview
- Express.js REST API serving a pre-built SPA frontend
- Three distinct layers: routes, services, data access
- Functional programming style with async/await and immutable data updates
- Modular service architecture with clear dependencies
- JSON file-based persistence for portfolio and watchlist data
## Layers
- Purpose: Handle HTTP requests, validate input, orchestrate services, return JSON responses
- Location: `src/routes/api.js`
- Contains: REST endpoints for health checks, defense reports, market data, portfolios, and watchlists
- Depends on: Service layer (reportBuilder, marketData, portfolioStore)
- Used by: Express server at `server.js`
- Purpose: Implement domain logic for stress calculations, market data fetching, portfolio management, and report generation
- Location: `src/services/`
- Contains: Five specialized services handling distinct concerns
- Depends on: Market data service, configuration constants
- Used by: Routes layer
- Purpose: Load and save portfolio/watchlist JSON files, provide repository interface
- Location: `src/services/portfolioStore.js` (combined with business logic)
- Contains: CRUD operations for portfolios and watchlists
- Depends on: fs/promises for file I/O
- Used by: Routes via service layer
- Purpose: Centralize constants, personas, preset holdings, tracked symbols
- Location: `src/config/constants.js`
- Contains: PORT, TRACKED_SYMBOLS, FALLBACK_PRICES, PERSONAS, PRESET_HOLDINGS, cache TTL
- Used by: Market data service, report builder, API routes
- Purpose: User interface served as static assets
- Location: `public/` (pre-built vanilla JS application)
- Contains: Single-page application compiled to `assets/index-D8xg3hvy.js`
- Built with: Perplexity Computer / vanilla JavaScript
- Served by: Express static middleware
## Data Flow
- **Market quotes:** Cached in-memory with 60-second TTL in marketData service
- **Portfolios/Watchlists:** Persisted to JSON files in `data/` directory
- **Fallback data:** FALLBACK_PRICES used if Yahoo Finance API unavailable
- **No database:** All state in JSON files and in-memory caches
## Key Abstractions
- Purpose: Standardize market data from Yahoo Finance API
- Examples: `src/services/marketData.js` (buildQuoteFromYahoo)
- Pattern: Extract raw API response into consistent shape with: symbol, price, change, changePercent, prevClose, dayHigh, dayLow, volume, marketCap, shortName
- Purpose: Reduce market state to single 0-100 scalar representing portfolio stress
- Examples: `src/services/stressEngine.js` (computeStressScore)
- Pattern: Weighted sum of VIX level, SPY change, credit spread (HYG), gold move, capped at 100
- Purpose: Transform numeric stress score into actionable signals
- Examples: computeRegime, computeActionTier, computeSentiment, computeVelocity, buildSignals
- Pattern: Threshold-based classification of score into regime names, action tiers, sentiment labels
- Purpose: Add market data and stress-derived metrics to portfolio holdings
- Examples: `src/services/portfolioStore.js` (stressTestPortfolio)
- Pattern: Fetch quotes for each holding, calculate beta-adjusted drawdown, accumulate to portfolio level
- Purpose: Define investor type profiles with capital, risk tolerance, deployment strategy
- Examples: retail ($1M, moderate), blackrock ($2.4B AUM, conservative), jpm ($850M AUM, moderate)
- Pattern: Objects in PERSONAS constant with id, name, investorType, capital, riskTolerance, deployConfig
## Entry Points
- Location: `server.js`
- Triggers: `npm start` or `node server.js`
- Responsibilities: Initialize Express app, mount CORS and JSON middleware, mount API router, serve static frontend, listen on PORT
- Location: `src/routes/api.js`
- Triggers: HTTP requests to `/api/*` paths
- Responsibilities: Route requests to appropriate handlers, validate input, call services, return JSON responses
- Location: `src/services/reportBuilder.js` (buildReport function)
- Triggers: GET `/api/defense-report?persona=retail|blackrock|jpm`
- Responsibilities: Fetch market data, compute stress metrics, build comprehensive report object
## Error Handling
- Routes wrap service calls in try-catch blocks
- On error, log to console and return HTTP error response (400, 404, 500)
- portfolioStore throws descriptive errors for not found (404), validation (400)
- Routes detect error type from message string (e.g., "not found") to set appropriate HTTP status
- Market data service logs failures to console, falls back to cached or default prices
- No throwing from service layer for expected failures — use fallbacks or null returns
## Cross-Cutting Concerns
- Portfolio creation: name required (non-empty string), holdings required (non-empty array), weights sum to 1.0
- Watchlist creation: name required (non-empty string), symbols required (non-empty array)
- Portfolio update: optional name/holdings fields, same validation if provided
- marketData transforms Yahoo Finance API response to quote envelope
- reportBuilder transforms service outputs to report structure
- portfolioStore persists/deserializes portfolio JSON
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
