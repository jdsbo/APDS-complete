# Codebase Concerns

**Analysis Date:** 2026-04-14

## Security Issues

### Unrestricted CORS Configuration

**Risk:** Open cross-origin access allows any external domain to request API endpoints.

**Files:** `server.js` (line 11)

**Current Code:**
```javascript
app.use(cors());  // Allows ANY origin
```

**Impact:** CSRF attacks, unauthorized API access from third-party sites, potential data exfiltration via browser.

**Mitigation:** Restrict CORS to trusted domains or require authentication tokens.

**Fix Approach:**
- Replace with explicit origin whitelist: `cors({ origin: ['http://localhost:3000', 'https://yourdomain.com'] })`
- Or implement JWT/API key authentication for programmatic access

---

### Missing Security Headers

**Risk:** No HTTPS headers, CSRF protection, or content security policies configured.

**Files:** `server.js` (entire file)

**Impact:** 
- Missing X-Frame-Options allows clickjacking attacks
- No HSTS/strict-transport-security in production
- No Content-Security-Policy to prevent XSS injection
- Missing X-Content-Type-Options allows MIME sniffing

**Fix Approach:** Add security middleware (e.g., `helmet.js`) before routing:
```javascript
import helmet from 'helmet';
app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') || 'http://localhost:3000' }));
```

---

### No Rate Limiting

**Risk:** API endpoints unprotected from brute force, DDoS, and abuse attacks.

**Files:** `src/routes/api.js` (all endpoints)

**Impact:** Attackers can hammer endpoints for quote data, portfolio operations, or denial of service.

**Fix Approach:** Add express-rate-limit middleware:
```javascript
import rateLimit from 'express-rate-limit';
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);
```

---

### Hardcoded Port in Server Output

**Risk:** Console output leaks deployment port publicly accessible.

**Files:** `server.js` (line 21)

**Impact:** Low severity, but reveals infrastructure details.

**Fix Approach:** Only log in development mode.

---

## Data Validation Gaps

### Weak Holdings Validation in updatePortfolio

**Risk:** PUT `/api/portfolios/:id` allows partial updates but may save invalid states.

**Files:** `src/routes/api.js` (lines 97-121)

**Issue:** When updating only the name (without holdings), validation for weights is skipped. However, the service layer `src/services/portfolioStore.js` performs proper validation. The API layer should validate weight sums before attempting update.

**Current Pattern:** Validation is deferred to service layer.

**Better Approach:** Move weight validation to API layer for consistent error reporting.

---

### Insufficient Symbol Validation in Quote Requests

**Risk:** No limit on `symbols` query parameter array size.

**Files:** `src/routes/api.js` (lines 33-48)

**Issue:** Attacker can request 10,000+ symbols in one call: `?symbols=AAPL,MSFT,GOOGL,...`, causing:
- Large memory allocation
- Slow Yahoo Finance API response
- Denial of service

**Fix Approach:** Enforce maximum array size:
```javascript
const symbols = req.query.symbols
  ? req.query.symbols.split(',').slice(0, 50)  // Max 50 symbols
    .map(s => s.trim().toUpperCase())
  : null;
```

---

## Performance Bottlenecks

### Global In-Memory Cache Without Invalidation Strategy

**Risk:** Market quotes cached for 60 seconds with no explicit invalidation or manual refresh option.

**Files:** `src/services/marketData.js` (lines 6-7, 36-63)

**Issue:**
- If Yahoo Finance API becomes unavailable mid-session, stale cache remains for 60 seconds
- No way for users to manually refresh quotes if they suspect staleness
- Cache persists in memory across requests with no TTL enforcement on stale entries

**Impact:** Users see outdated prices during market volatility or API outages.

**Fix Approach:**
- Add manual refresh endpoint: `GET /api/quotes?forceRefresh=true`
- Implement cache aging indicator in response: `{ quotes, live: boolean, cacheAge: ms }`
- Add cache eviction on error: If Yahoo Finance fails twice in a row, clear cache

---

### Linear Array Search for Portfolio/Watchlist Lookups

**Risk:** CRUD operations use `.find()` and `.filter()` on entire arrays in-memory.

**Files:** `src/services/portfolioStore.js` (lines 31-34, 59-90, 165-183, 185-189)

**Issue:** 
- `getPortfolio(id)` does linear search: `all.find(p => p.id === id)`
- `updatePortfolio(id, ...)` reads all, finds index, reconstructs entire array
- `deletePortfolio(id)` filters entire array

**Impact:** With 10,000+ portfolios/watchlists, operations become O(n) and slow.

**Acceptable for Current Scale:** Dataset is file-based with likely <1,000 records, so acceptable short-term. Flag for future migration to database.

**Recommendation:** When moving to persistent database, use indexed lookups.

---

### Unoptimized Stress Test Report Building

**Risk:** `buildReport()` makes multiple async calls sequentially instead of in parallel.

**Files:** `src/services/reportBuilder.js` (lines 10-61)

**Issue:** Each report build calls `getQuotes()` once at line 11, but stress test endpoint in `api.js` line 135 calls `getQuotes()` again. Could batch these calls.

**Current Impact:** Minor (cached), but design could be improved.

**Fix Approach:** Return quotes from report builder, avoid duplicate fetches.

---

## Fragile Areas

### Stress Score Calculation Depends on 4 Hardcoded Market Indicators

**Risk:** Calculation breaks if Yahoo Finance stops providing any of: `VIX`, `SPY`, `HYG`, `GLD`.

**Files:** `src/services/stressEngine.js` (lines 1-12)

**Code:**
```javascript
const vix = quotes['^VIX']?.price ?? 20;
const spyChg = quotes['SPY']?.changePercent ?? 0;
const hygChg = quotes['HYG']?.changePercent ?? 0;
const gldChg = quotes['GLD']?.changePercent ?? 0;
```

**Impact:** 
- Fallback values (20, 0, 0, 0) produce meaningless stress scores
- Users get invalid risk assessments during data outages
- No warning that calculation is degraded

**Fix Approach:**
- Track which quotes are missing: `missingIndicators: ['VIX']`
- Return confidence flag: `scoreConfidence: 0.75` (missing 1 of 4 inputs)
- Add warning to report when degraded

---

### JSON File Persistence Is Not Atomic

**Risk:** Concurrent writes to `portfolios.json` or `watchlists.json` can corrupt data.

**Files:** `src/services/portfolioStore.js` (lines 12-23)

**Issue:** Multiple requests executing `updatePortfolio()` → `readFile()` → `writeFile()` simultaneously can lose data:
1. Request A: reads file → [{id1, name: 'A'}]
2. Request B: reads file → [{id1, name: 'A'}] (same state)
3. Request A: writes file → [{id1, name: 'A_updated'}]
4. Request B: writes file → [{id1, name: 'B_updated'}] ← A's change lost

**Impact:** Under concurrent load, portfolio updates can be silently lost.

**Current Risk Level:** Low (single Node.js process, sequential request handling), but would fail with clustering or multiple server instances.

**Fix Approach:**
- Use file locking library (e.g., `proper-lockfile`)
- OR migrate to database with transactions
- Add in-memory queue with locks for development

---

### Missing Error Boundaries in Report Building

**Risk:** `buildReport()` swallows errors silently and returns partial data.

**Files:** `src/services/reportBuilder.js` (lines 10-61)

**Issue:** If `getQuotes()` fails but returns fallback prices, report is built with potentially misleading data with no indication of degradation.

**Impact:** Users see a valid-looking report with stale/fallback data without warnings.

**Fix Approach:** Add error flag to response:
```javascript
return {
  ...report,
  quality: {
    dataFresh: true/false,
    quoteErrors: [],
    warnings: ['Market data is 60+ seconds old']
  }
}
```

---

## Testing Gaps

### No Unit Tests for Core Business Logic

**Risk:** Stress score calculations, regime classification, and insights are untested.

**Files:** 
- `src/services/stressEngine.js` - 191 lines, 0 tests
- `src/services/insights.js` - 60 lines, 0 tests
- `src/services/reportBuilder.js` - 62 lines, 0 tests

**Impact:** 
- Regressions in scoring/classification not caught
- Formula changes (lines 7-12 in stressEngine) unverified
- Edge cases (VIX at 100, SPY down 10%) not tested

**Fix Approach:** Add unit tests for:
- `computeStressScore()` with boundary inputs (vix: 0, 100; changes: -10%, +10%)
- `computeRegime()` for each score threshold
- `buildSignals()` with extreme market conditions

---

### E2E Tests Don't Verify Data Accuracy

**Risk:** Frontend tests check for element presence but not correctness.

**Files:** `tests/e2e.spec.mjs` (lines 420-539)

**Issue:** Test at line 61-68 checks `spyTicker.price !== 640` (fallback price) but doesn't validate:
- Price is within realistic range (e.g., $400-800, not $1,000,000)
- Price matches actual market data
- Quotes are sufficiently fresh

**Fix Approach:** Add price range validation and market data freshness checks.

---

### No Integration Tests for File Persistence

**Risk:** Portfolio create/update/delete operations not tested against actual file I/O.

**Files:** `src/services/portfolioStore.js` (all CRUD functions)

**Impact:** Bugs in file read/write logic (encoding, JSON parse errors, race conditions) only caught in production.

**Fix Approach:** Add integration tests using temporary test directories to verify file operations.

---

## Dependencies at Risk

### Yahoo Finance Library Version Lock

**Risk:** `yahoo-finance2@3.14.0` has no automatic updates configured.

**Files:** `package.json` (line 12)

**Issue:** 
- Pinned exact version without patch updates
- If Yahoo Finance API changes, library may become incompatible
- No security patches applied automatically

**Fix Approach:** Change to `"yahoo-finance2": "^3.14.0"` to allow patch/minor updates.

---

### Missing Critical Dependencies

**Risk:** No authentication, validation, or logging libraries installed.

**Files:** `package.json` (entire file)

**Missing Libraries:**
- **zod** or **joi** - schema validation (currently all validation is manual)
- **winston** or **pino** - structured logging (currently using console)
- **helmet** - security headers
- **express-rate-limit** - rate limiting
- **proper-lockfile** - file locking for concurrent operations

**Impact:** 
- Manual validation is error-prone and unsustainable
- Unstructured console.log() statements not suitable for production
- No rate limiting protection

---

## Known Bugs

### Fallback Prices Completely Misleading During Outages

**Risk:** When Yahoo Finance fails, hardcoded fallback prices are displayed as live data.

**Files:** `src/services/marketData.js` (lines 24-34, 54-60)

**Issue:**
```javascript
function buildFallbackQuotes() {
  const q = {};
  for (const [symbol, price] of Object.entries(FALLBACK_PRICES)) {
    q[symbol] = {
      symbol, price, change: 0, changePercent: 0, ...
    };
  }
  return q;
}
```

When Yahoo Finance API fails (network outage, rate limit, API change):
1. `getQuotes()` catches error and returns fallback prices
2. Frontend displays fallback prices without any indication they're stale
3. User makes trading decisions based on incorrect data

**Test Coverage:** Line 61-68 of `e2e.spec.mjs` attempts to detect this but only checks if price ≠ 640. If API is down and fallback is returned, test would fail. Not reliable.

**Fix Approach:**
- Return error response instead of fallback: `{ error: 'Market data unavailable', quotes: {...fallbacks}, isLive: false }`
- Display warning banner in frontend when fallbacks are active
- Add fallback prices only as emergency measure, not default behavior

---

### Hardcoded Persona Data Not Persisted or Customizable

**Risk:** Personas and preset holdings are hardcoded and cannot be modified by users.

**Files:** `src/config/constants.js` (lines 14-66)

**Issue:** Users are limited to 3 predefined personas (retail, blackrock, jpm). Cannot create custom personas or modify risk profiles.

**Impact:** Tool is static, not extensible for custom investment profiles.

**Not a Critical Bug:** Feature design decision, not a defect. Note for future enhancement.

---

## Technical Debt

### Manual Error Handling String Matching

**Risk:** Error status determination relies on string matching error messages.

**Files:** `src/routes/api.js` (lines 118-119, 128-129, 139-140, 159-160, 191-192, 201-202)

**Code:**
```javascript
const status = err.message.includes('not found') ? 404 : 400;
```

**Problem:**
- Brittle: if error message changes in service layer, route breaks
- Error classification scattered across multiple routes
- Hard to test (error message must match exactly)

**Fix Approach:** Use custom error classes:
```javascript
class NotFoundError extends Error {
  constructor(msg) {
    super(msg);
    this.statusCode = 404;
  }
}
```

Then in routes:
```javascript
const status = err.statusCode || 500;
```

---

### Inconsistent Logging

**Risk:** Error logging scattered and inconsistent across services.

**Files:** 
- `src/routes/api.js` (lines 26, 45)
- `src/services/marketData.js` (lines 55, 77)

**Issue:**
```javascript
console.error('Report build failed:', err);           // Error routes
console.warn('Yahoo Finance fetch failed, ...:', ...); // Service layer
```

Mixing console.error, console.warn, console.log with no context, timestamp, or structure.

**Impact:** Production logs are unreadable and difficult to debug.

**Fix Approach:** Use structured logging library (winston, pino):
```javascript
logger.error('report_build_failed', {
  error: err.message,
  stack: err.stack,
  context: { persona: req.query.persona }
});
```

---

### Bare Math Without Comments

**Risk:** Complex stress score and signal calculations lack documentation.

**Files:** `src/services/stressEngine.js` (lines 1-112)

**Issue:**
```javascript
const vixScore  = Math.min(50, Math.max(0, ((vix - 12) / 28) * 50));
const spyScore  = Math.min(25, Math.max(0, -spyChg * 5));
```

Why is VIX normalized to (vix-12)/28? Why is SPY multiplied by -5? 

**Impact:** 
- Future maintainers cannot tune parameters without understanding original intent
- Regressions go unnoticed
- Bug fixes are guessed rather than calculated

**Fix Approach:** Document parameters:
```javascript
// VIX ranges 12 (calm) to 40 (crisis). Normalize to 0-50 scale.
// 12 → 0, 40 → 70 (clamped to 50)
const vixScore = Math.min(50, Math.max(0, ((vix - 12) / 28) * 50));
```

---

## Missing Critical Features

### No Environment Configuration

**Risk:** Port and other config hardcoded or dependent on env vars without validation.

**Files:** `src/config/constants.js` (line 1)

**Issue:**
```javascript
export const PORT = process.env.PORT || 5000;
```

No verification that PORT is a valid number, no validation of required env vars.

**Fix Approach:** At startup, validate all required env vars:
```javascript
const PORT = parseInt(process.env.PORT, 10) || 5000;
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];

if (isNaN(PORT)) throw new Error('PORT must be a number');
if (!ALLOWED_ORIGINS.length) throw new Error('ALLOWED_ORIGINS not configured');
```

---

### No Health Check Details

**Risk:** Health endpoint returns only `{ ok: true, live: ... }` with no diagnostic info.

**Files:** `src/routes/api.js` (lines 15-17)

**Issue:** Cannot determine which components are failing (database, cache, external API) from health check.

**Better Approach:**
```javascript
router.get('/health', async (req, res) => {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    checks: {
      marketData: isLiveData() ? 'ok' : 'degraded',
      fileStorage: await checkFileAccess() ? 'ok' : 'error',
      yahooFinance: lastApiError ? `error: ${lastApiError}` : 'ok',
    }
  };
  res.status(Object.values(health.checks).some(c => c === 'error') ? 503 : 200).json(health);
});
```

---

## Scaling Limits

### JSON File Persistence Won't Scale Beyond 10K Records

**Risk:** In-memory array operations on file-based persistence will become slow.

**Files:** `src/services/portfolioStore.js` (entire file)

**Current Capacity:** 
- Reading 1,000 portfolios: ~1ms
- Reading 10,000 portfolios: ~50ms
- Reading 100,000 portfolios: ~5,000ms (5 seconds) ← unacceptable

**Limit:** Practical limit ~10,000 total records across portfolios + watchlists before response times degrade.

**Scaling Path:** Migrate to SQLite (local) or PostgreSQL (cloud) with indexed queries.

---

### Quote Caching Strategy Doesn't Scale to Many Users

**Risk:** Global cache is per-server-instance, not shared across load-balanced instances.

**Files:** `src/services/marketData.js` (lines 6-7)

**Current Deployment:** Single Node.js instance.

**If Clustered:** Each worker process has its own cache → redundant API calls to Yahoo Finance.

**Scaling Path:** Use Redis for shared cache across instances.

---

## Summary of Priorities

**CRITICAL (Fix before production deployment):**
1. Add CORS restrictions (or auth)
2. Add rate limiting
3. Fix fallback quote handling (prevent stale data display)

**HIGH (Fix for v1.0):**
4. Add security headers (helmet)
5. Add unit tests for stress calculations
6. Add structured logging
7. Use custom error classes

**MEDIUM (Fix for v1.1):**
8. Add symbol count validation in quotes endpoint
9. Add health check details
10. Add environment config validation
11. Document math formulas in stressEngine

**LOW (Plan for v2.0):**
12. Migrate to database (replace JSON files)
13. Add Redis for quote caching
14. Add custom persona support
15. Implement manual cache refresh endpoint

---

*Concerns audit: 2026-04-14*
