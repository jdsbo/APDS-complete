# Coding Conventions

**Analysis Date:** 2026-04-14

## Module System

**ES Modules:**
- All JavaScript files use ES modules (`import`/`export`)
- `package.json` specifies `"type": "module"`
- File extensions: `.js` for source, `.mjs` for test files (Playwright)
- No CommonJS (`require`) anywhere in codebase

**Import Organization:**

1. **Framework/External packages** (first)
   - `import express from 'express'`
   - `import YahooFinance from 'yahoo-finance2'`

2. **Node built-ins** (second)
   - `import { readFile, writeFile } from 'fs/promises'`
   - `import path from 'path'`
   - `import { fileURLToPath } from 'url'`

3. **Local application modules** (third)
   - `import apiRouter from './src/routes/api.js'`
   - `import { getQuotes } from '../services/marketData.js'`

4. **Constants/config** (last)
   - `import { PORT } from './src/config/constants.js'`

**Path handling:**
- Always use relative imports from module location
- Construct `__dirname` from `import.meta.url` for file path operations:
  ```javascript
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  ```

## Naming Patterns

**Functions:**
- camelCase for all function names
- Descriptive verbs for action functions: `getQuotes()`, `buildReport()`, `computeStressScore()`
- Prefix factories/builders with `build`: `buildReport()`, `buildInsights()`, `buildQuoteFromYahoo()`
- Prefix getters with `get`: `getQuotes()`, `getPortfolios()`, `getPortfolio()`
- Prefix predicates with `is`/`has`: `isLiveData()`
- Prefix compute functions with `compute`: `computeStressScore()`, `computeRegime()`

**Variables:**
- camelCase for all variables
- Const for immutable values: `const PORT = process.env.PORT || 5000`
- Let for reassignable (cache updates): `let cachedQuotes = null`
- Descriptive names reflecting purpose: `stressScore`, `hedgeRatio`, `portfolioDrawdown`
- Collection names plural: `quotes`, `holdings`, `tickers`

**Objects/Data structures:**
- camelCase for object properties
- Snake_case for environment variables: `CACHE_TTL_MS`, `FALLBACK_PRICES`
- UPPER_SNAKE_CASE for constants: `TRACKED_SYMBOLS`, `PORT`, `PERSONAS`

**Directories:**
- lowercase kebab-case for feature directories: `src/`, `tests/`
- Grouped by feature: `src/services/`, `src/routes/`, `src/config/`

**Files:**
- lowercase camelCase: `marketData.js`, `portfolioStore.js`, `stressEngine.js`
- Descriptive of module purpose

## Code Style

**Formatting:**
- 2-space indentation (consistent throughout)
- No explicit linter/formatter config files found (not enforced)
- LF line endings (Unix style)

**Async/Await:**
- Prefer async/await over raw Promises
- Try-catch for error handling in async functions
- All async API handlers wrapped in try-catch blocks

Example from `src/routes/api.js`:
```javascript
router.get('/quotes', async (req, res) => {
  try {
    const symbols = req.query.symbols
      ? req.query.symbols.split(',').map(s => s.trim().toUpperCase())
      : null;
    const quotes = symbols
      ? await getQuotesForSymbols(symbols)
      : await getQuotes();
    res.json({ quotes, live: isLiveData() });
  } catch (err) {
    console.error('Quotes fetch failed:', err);
    res.status(500).json({ error: err.message });
  }
});
```

**Array/Object Operations:**
- Use spread operator for immutability: `[...all, portfolio]` instead of `all.push()`
- Immutable array slice pattern for updates: `[...all.slice(0, idx), newItem, ...all.slice(idx + 1)]`
- Use `find()`, `filter()`, `map()`, `reduce()` for transformations

Example from `src/services/portfolioStore.js`:
```javascript
const updated = [
  ...all.slice(0, idx),
  {
    ...all[idx],
    ...(name !== undefined ? { name } : {}),
    ...(holdings !== undefined ? { holdings } : {}),
    updatedAt: new Date().toISOString(),
  },
  ...all.slice(idx + 1),
];
```

**Optional Chaining & Nullish Coalescing:**
- Use `?.` for safe property access: `raw?.symbol`, `quote?.price`
- Use `??` for nullish fallback: `price: raw.regularMarketPrice ?? 0`
- Prefer `??` over `||` for false-y value handling

Example from `src/services/marketData.js`:
```javascript
return {
  symbol: raw.symbol,
  price: raw.regularMarketPrice ?? 0,
  change: raw.regularMarketChange ?? 0,
  changePercent: raw.regularMarketChangePercent ?? 0,
};
```

## Error Handling

**Pattern:**
- Every async route handler wrapped in try-catch
- Explicit error logging with context: `console.error('Operation failed:', err)`
- HTTP status codes set based on error context:
  - 400: Bad request (validation failure)
  - 404: Not found (resource doesn't exist)
  - 500: Server error (unexpected failure)
- Error detection: Check error message string for context: `err.message.includes('not found')`

**Validation errors detected by message:**
```javascript
const status = err.message.includes('not found') ? 404 : 400;
res.status(status).json({ error: err.message });
```

**Fallback behavior:**
- Market data requests fall back to FALLBACK_PRICES on API failure
- JSON file reads return default empty array/object on failure
- Cache handling with graceful degradation

Example from `src/services/marketData.js`:
```javascript
async function loadJson(filePath, fallback) {
  try {
    const raw = await readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
```

## Input Validation

**Location:** All validation at API boundary in `src/routes/api.js`

**Pattern:**
- Validate request body immediately after extraction
- Check type before use: `typeof name !== 'string'`
- Check constraints: weight `0–1`, arrays non-empty
- Return 400 with error message for invalid input
- Trim strings: `name.trim()`

Example:
```javascript
if (!name || typeof name !== 'string' || name.trim().length === 0) {
  return res.status(400).json({ error: 'Name is required' });
}
if (typeof h.weight !== 'number' || h.weight < 0 || h.weight > 1) {
  return res.status(400).json({ error: `Invalid weight for ${h.ticker}: must be 0–1` });
}
```

**Portfolio/Watchlist validation:**
- Weights must sum to 1.0 (±0.01 tolerance): `Math.abs(totalWeight - 1.0) > 0.01`
- Holdings/symbols arrays must be non-empty
- Tickers must be strings
- Symbols are uppercased and deduplicated: `[...new Set(symbols.map(s => s.toUpperCase()))]`

## Immutability

**Strict immutable patterns:**
- All collection updates return new arrays, never mutate existing
- Object updates use spread: `{ ...existing, field: newValue }`
- Portfolio/watchlist files always overwritten completely (no in-place updates)

Examples of immutable patterns in `src/services/portfolioStore.js`:
```javascript
// Portfolio creation
const updated = [...all, portfolio];  // New array
await saveJson(PORTFOLIOS_FILE, updated);

// Portfolio update
const updated = [
  ...all.slice(0, idx),
  { ...all[idx], updatedAt: new Date().toISOString() },
  ...all.slice(idx + 1),
];

// Portfolio deletion
const filtered = all.filter(p => p.id !== id);
```

## Logging

**Framework:** `console.log()`, `console.error()`, `console.warn()`

**Patterns:**
- Errors logged with `console.error()`: `console.error('Report build failed:', err)`
- Warnings logged with `console.warn()`: `console.warn('Yahoo Finance fetch failed, using fallbacks:', err.message)`
- No `console.log()` in production code (only server startup)
- Server startup message on listen: `console.log(\`APDS running on http://localhost:${PORT}\`)`

**Context in logs:**
- Prefix with operation: `'Report build failed:'`, `'Quotes fetch failed:'`
- Include error object: Always pass `err` as second argument
- Include relevant details: `'Quote fetch failed for ${symbols.join(\', \')}'`

## Comments

**Sectional dividers:**
- Use decorative ASCII dividers to organize large files
- Pattern: `// ─── Section Name ──────────────────────────────────────────`
- Found in: `src/routes/api.js`, `src/services/portfolioStore.js`, `tests/e2e.spec.mjs`

Example from `src/routes/api.js`:
```javascript
// ─── Health ──────────────────────────────────────────────────────────────────

router.get('/health', (_req, res) => {
  res.json({ ok: true, live: isLiveData() });
});

// ─── Defense Report ──────────────────────────────────────────────────────────
```

**Inline comments:**
- Rare; code is self-documenting through naming
- Used mainly for complex calculations in `stressEngine.js`
- No JSDoc comments found

## Function Design

**Size guideline:** Functions are small, rarely exceeding 50 lines

Examples:
- `computeStressScore()`: 12 lines
- `getPortfolios()`: 2 lines
- `buildQuoteFromYahoo()`: 12 lines
- `getWatchlistWithQuotes()`: 13 lines

**Parameters:**
- Most functions take 1-3 parameters
- Object destructuring used for multiple parameters: `{ name, holdings }`
- Options objects use destructuring with defaults: `{ forceRefresh = false } = {}`

**Return values:**
- Promise-based for async operations: `async function() { return data; }`
- Object returns for complex data structures
- Null for not-found queries (not undefined)

Example from `src/services/portfolioStore.js`:
```javascript
export async function getPortfolio(id) {
  const all = await getPortfolios();
  return all.find(p => p.id === id) ?? null;
}
```

## Module Design

**Exports:**
- Named exports for utilities and functions
- Default export for routers: `export default router;`
- Single responsibility: Each module handles one domain

**Files and responsibilities:**
- `src/config/constants.js`: Configuration values, persona definitions
- `src/routes/api.js`: HTTP endpoint handlers
- `src/services/marketData.js`: Yahoo Finance API integration
- `src/services/portfolioStore.js`: Portfolio and watchlist persistence (file-based)
- `src/services/reportBuilder.js`: Stress report orchestration
- `src/services/stressEngine.js`: Stress calculation logic
- `src/services/insights.js`: Static market insights data

**No barrel files:** Each service is imported directly by path

## API Response Format

**Response envelope:**
- Direct JSON object (no wrapper)
- HTTP status codes carry success/error semantics
- Error responses: `{ error: "message" }`

Example success:
```javascript
res.json({ quotes, live: isLiveData() });
```

Example error:
```javascript
res.status(400).json({ error: 'Name is required' });
```

**Single-resource responses:**
- Return object directly: `res.json(portfolio)`
- Return with metadata: `res.json({ quotes, live: isLiveData() })`

**Collection responses:**
- Return array directly: `res.json(await getPortfolios())`

---

*Convention analysis: 2026-04-14*
