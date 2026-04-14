# Domain Pitfalls: Express.js Security Hardening

**Domain:** Financial API security hardening — existing Node.js/Express brownfield codebase
**Researched:** 2026-04-14
**Scope:** Adding security middleware, rate limiting, structured error handling, input validation, and E2E test coverage to APDS

---

## Critical Pitfalls

Mistakes that cause security breaches, production data loss, or require rewrites.

---

### Pitfall 1: Helmet CSP Silently Breaks the Existing SPA

**What goes wrong:**
`app.use(helmet())` with default settings activates a strict Content-Security-Policy that blocks inline scripts, inline styles, and scripts from any origin not in the allowlist. The APDS frontend is a pre-built vanilla JS SPA served from `public/` as static assets. Helmet's default CSP will block the app's own JavaScript from executing — the dashboard goes blank with no obvious server-side error.

**Why it happens:**
Helmet 4.0+ enables CSP by default. The default policy blocks `unsafe-inline`, which is required by many bundled SPAs. The failure is purely client-side (browser console only), not visible in server logs. Developers add Helmet, see the server start fine, and don't notice the frontend has broken until manual testing.

**Consequences:**
- All five dashboard views stop rendering (Summary, Analysis, Action, Deploy, Insights)
- Frontend is pre-built and cannot be modified per project constraints
- Debugging requires knowing to look in the browser console, not server logs

**Prevention:**
Inspect the built frontend assets in `public/` to inventory what the CSP must permit before enabling Helmet. Then configure CSP explicitly:
```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],   // adjust if inline scripts detected
      styleSrc: ["'self'", "'unsafe-inline'"],  // adjust per actual assets
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
    },
  },
}));
```
Test the full SPA in a browser immediately after adding Helmet, before any other changes.

**Detection (warning signs):**
- Dashboard loads but shows blank panels or JavaScript errors
- Browser console shows `Content-Security-Policy` violations
- Server logs show no errors while frontend appears broken

**Phase:** Security middleware phase — must be the very first thing tested after adding Helmet.

---

### Pitfall 2: Rate Limiter Blocks Yahoo Finance Polling Instead of Clients

**What goes wrong:**
Adding `express-rate-limit` globally (`app.use('/api/', limiter)`) with a per-IP key targets the wrong actor. If APDS is deployed behind a reverse proxy (nginx, load balancer), all traffic may arrive from a single upstream IP. The rate limiter then applies a shared quota across all users rather than per-client, and normal 60-second polling could consume the budget. Alternatively, the dashboard's own auto-refresh requests from `localhost` may trip the limiter.

**Why it happens:**
Two compounding issues:
1. `express-rate-limit` defaults to keying by `req.ip`, which returns the proxy IP when trust proxy is not configured.
2. A global limit set for "abuse prevention" (e.g., 100 req/15 min) is too low for a dashboard polling multiple endpoints every 60 seconds across multiple views.

**Consequences:**
- Dashboard returns 429 errors to the legitimate user
- Live quotes stop refreshing; fallback prices silently displayed
- Financial stress scores computed from stale data without user awareness

**Prevention:**
Set `app.set('trust proxy', 1)` only if behind a known proxy, and set to the specific number of proxy hops (not `true`, which allows spoofing). Design rate limits around actual usage patterns: a single-user dashboard polling 5 endpoints every 60 seconds = ~300 req/hour minimum baseline. Apply tighter limits only to write endpoints (portfolio CREATE/UPDATE) and the defense-report endpoint which calls Yahoo Finance:
```javascript
// Generous limit for read-only dashboard polling
const readLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500 });
// Tighter limit for market-data-triggering endpoints
const marketLimiter = rateLimit({ windowMs: 60 * 1000, max: 10 });

router.use('/quotes', marketLimiter);
router.use('/defense-report', marketLimiter);
router.use('/portfolios', readLimiter);
```

**Detection (warning signs):**
- Dashboard shows "429 Too Many Requests" in network tab
- `isLiveData()` returns `false` after adding rate limiting
- All requests appear to share a rate limit bucket

**Phase:** Security middleware phase — size limits against realistic polling behavior before shipping.

---

### Pitfall 3: IP Spoofing Bypass via `trust proxy: true`

**What goes wrong:**
Setting `app.set('trust proxy', true)` (boolean) to make rate limiting work behind a proxy allows any client to inject an arbitrary `X-Forwarded-For` header, completely bypassing per-IP rate limiting. An attacker can set `X-Forwarded-For: 1.1.1.1` on every request and never be rate-limited.

**Why it happens:**
`trust proxy: true` causes Express to trust the leftmost entry in `X-Forwarded-For` unconditionally — including values the client injected. This is documented but easy to miss in tutorials that show `trust proxy: true` without the security caveat.

**Consequences:**
- Rate limiting provides no abuse protection
- Gives false confidence that the API is protected
- Financial portfolio endpoints are effectively unprotected

**Prevention:**
Use a specific proxy count or IP instead of `true`:
```javascript
// Behind exactly one proxy (e.g., nginx on same host)
app.set('trust proxy', 1);
// Or: trust only the loopback address
app.set('trust proxy', 'loopback');
```
Never use `app.set('trust proxy', true)` unless you fully control all proxy infrastructure.

**Detection (warning signs):**
- express-rate-limit logs a warning about trust proxy misconfiguration
- Any client can bypass rate limits by setting X-Forwarded-For header
- Rate limiting appears to work in testing but fails under load

**Phase:** Security middleware phase — verify proxy configuration matches actual deployment environment.

---

### Pitfall 4: Error Middleware Must Be Last — Ordering Breaks Silent Errors

**What goes wrong:**
Express error-handling middleware (four-argument form: `(err, req, res, next)`) must be registered AFTER all routes. If registered before routes, it is never invoked and errors fall through to Express's default handler, which exposes stack traces in the response body and logs nothing useful.

**Why it happens:**
When restructuring `server.js` to add security middleware, error middleware is sometimes added near the top alongside other `app.use()` calls. This is a silent failure — no startup error, but errors are never caught by your handler.

**Consequences:**
- Unhandled errors return Express's default HTML error page with full stack traces (information leakage)
- Custom error classes and structured error responses have no effect
- Financial data operations fail with opaque 500 responses that expose internals

**Prevention:**
The load order in `server.js` must be strictly:
```
1. Security middleware (helmet, cors, rate limiting)
2. Body parsers (express.json)
3. Static file serving
4. Routes (app.use('/api', apiRouter))
5. SPA fallback (app.get('*'))
6. Global error handler (app.use((err, req, res, next) => { ... }))  ← LAST
```
The global error handler cannot be in `api.js` — it must be in `server.js` after `app.use('/api', apiRouter)`.

**Detection (warning signs):**
- Throwing inside a route handler returns HTML with "Error: ..." and a stack trace
- Custom error class `statusCode` properties are ignored
- Server logs show no structured error entries

**Phase:** Error handling phase — verify middleware order in integration testing before proceeding.

---

### Pitfall 5: String-Matched Error Status Codes Break on Message Changes

**What goes wrong:**
The existing codebase uses `err.message.includes('not found')` to determine whether to return 404 vs 400/500. This pattern is in at least six route handlers in `api.js`. If any service layer changes an error message (e.g., "Portfolio not found" becomes "Portfolio with id X does not exist"), the route silently returns 400 instead of 404, causing API contract violations that are invisible in unit tests.

**Why it happens:**
This pattern accumulates incrementally — it works for one case, then gets copy-pasted. Each instance is a coupling between the route layer and the exact wording of service layer error messages.

**Consequences:**
- Error status codes become unreliable
- Playwright E2E tests that verify 404 behavior break when messages change
- Any refactoring of service error messages requires auditing all routes
- Pattern cannot be tested without mocking exact error strings

**Prevention:**
Replace string matching with custom error classes before adding new error paths. The existing convention analysis shows this pattern clearly — resolve it at the same time as adding structured error handling:
```javascript
// src/errors.js
export class NotFoundError extends Error {
  constructor(message) { super(message); this.statusCode = 404; this.code = 'NOT_FOUND'; }
}
export class ValidationError extends Error {
  constructor(message) { super(message); this.statusCode = 400; this.code = 'VALIDATION_ERROR'; }
}
```
Then in the global error handler:
```javascript
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message, code: err.code || 'INTERNAL_ERROR' });
});
```

**Detection (warning signs):**
- Any occurrence of `err.message.includes(...)` in route handlers
- 404 responses returning 400 when service messages change
- Error handling tests that must assert on exact string matches

**Phase:** Error handling phase — establish custom error classes before any service layer changes.

---

## Moderate Pitfalls

Mistakes that create maintenance burden, test fragility, or degrade user trust.

---

### Pitfall 6: Fallback Quotes Displayed as Live Data — Financial Safety Risk

**What goes wrong:**
`getQuotes()` silently returns hardcoded fallback prices when Yahoo Finance fails, and the existing `isLiveData()` function returns `true` after the first successful fetch (even if subsequent fetches fail). The frontend receives `{ quotes: {...}, live: true }` with stale fallback data and displays it as current market data. A user makes portfolio risk decisions based on VIX=20 when the actual VIX might be 45.

**Why it happens:**
The current `getQuotes()` implementation populates fallbacks first, then overwrites with live data. On API failure, the fallback-filled object gets cached as if it were live data (lines 43-62 of `marketData.js`). `isLiveData()` only checks whether `cachedQuotes !== null`, not whether the cached data is live.

**Consequences:**
- Stress scores computed from VIX=20 (fallback) instead of actual VIX
- Regime classification ("CALM" vs "CRISIS") may be completely wrong
- User takes or avoids defensive action based on misleading signals

**Prevention:**
Add an explicit `isLive` flag to the quote cache and propagate it to the API response:
```javascript
let cacheIsLive = false;
// In getQuotes(): set cacheIsLive = true only after successful Yahoo fetch
// Return: { quotes, isLive: cacheIsLive }
```
The API response should expose this: `res.json({ quotes, live: cacheIsLive })`. The frontend (pre-built) already receives the `live` field — verify it displays a warning when `live: false`.

**Detection (warning signs):**
- Yahoo Finance fetch fails (check `console.warn`), but `live: true` in API response
- Stress score shows regime "CALM" during known market volatility
- `isLiveData()` returns `true` even after API errors

**Phase:** Input validation / data quality phase — critical for a financial monitoring tool.

---

### Pitfall 7: CORS Whitelist Misconfiguration Breaks Production vs Dev

**What goes wrong:**
Restricting CORS with a hardcoded origin like `cors({ origin: 'http://localhost:3000' })` works in development but blocks the frontend in production where the app runs on a different domain or port. Since the Express server serves the SPA itself (`public/`), the frontend and API share the same origin — making the CORS restriction unnecessary but also hiding the breakage.

**Why it happens:**
Developers restrict CORS thinking it protects the API, but when the Express server itself serves the frontend, all API calls are same-origin (no CORS involved). The CORS restriction only matters for external domains calling the API directly.

**Consequences:**
- Overly strict CORS blocks legitimate requests if app is ever deployed behind a reverse proxy with a different port
- Overly loose CORS (wildcard) provides no protection
- Incorrect mental model of what CORS actually protects

**Prevention:**
For this single-user local dashboard where Express serves both API and frontend, same-origin requests are the norm. Configure CORS to match actual deployment reality using environment variables:
```javascript
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : ['http://localhost:3000', 'http://localhost:5000'];

app.use(cors({
  origin: (origin, callback) => {
    // Allow same-origin (no origin header) and whitelisted origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS not allowed'));
    }
  },
}));
```
Allow `!origin` (null/undefined origin) to permit same-origin requests and server-to-server calls.

**Detection (warning signs):**
- Adding CORS origin restriction causes API calls to fail in browser
- Network tab shows CORS preflight errors
- API works with curl but not from browser

**Phase:** Security middleware phase — test in both development and production-like environments.

---

### Pitfall 8: Symbol Injection via Unbounded Query Parameter

**What goes wrong:**
`GET /api/quotes?symbols=AAPL,MSFT,GOOGL,...` accepts unlimited symbols. The existing code splits on comma with no length cap. An attacker (or misconfigured client) passes 10,000+ symbols, causing:
1. Large string allocation and parsing
2. Yahoo Finance API call with thousands of symbols (violates their unofficial rate limits and risks IP ban)
3. Slow response that blocks the Node.js event loop for other users

**Why it happens:**
CONCERNS.md already documents this on lines 98-111, but it's easy to defer because it requires an active attacker. Under normal use it never triggers.

**Consequences:**
- Yahoo Finance IP-level rate limit hit (all users lose live quotes)
- Denial of service via single crafted request
- Yahoo Finance account/IP ban that takes hours/days to lift

**Prevention:**
Cap symbols at the route boundary before any processing:
```javascript
const MAX_SYMBOLS = 50;
const symbols = req.query.symbols
  ? req.query.symbols.split(',').slice(0, MAX_SYMBOLS).map(s => s.trim().toUpperCase()).filter(Boolean)
  : null;
```
Also validate each symbol is a plausible ticker (alphanumeric, 1-10 chars):
```javascript
const SYMBOL_PATTERN = /^[A-Z0-9.\-\^]{1,10}$/;
const validSymbols = symbols.filter(s => SYMBOL_PATTERN.test(s));
```

**Detection (warning signs):**
- Yahoo Finance returning 429 errors after API requests
- Large `symbols` query strings in access logs
- Response times spiking on `/api/quotes` endpoint

**Phase:** Input validation phase.

---

### Pitfall 9: E2E Tests Depend on Live Yahoo Finance API

**What goes wrong:**
The existing Playwright tests (`tests/e2e.spec.mjs`) check whether prices differ from fallback values to assert liveness. If Yahoo Finance is rate-limited, unavailable, or returns different data during CI, tests fail intermittently. Adding more E2E tests against live financial data creates a flaky test suite that cannot be run reliably in CI.

**Why it happens:**
Testing against a live external API is tempting because it validates the full stack. But Yahoo Finance's unofficial API has undocumented rate limits, sometimes returns empty responses, and is subject to format changes that break the library.

**Consequences:**
- Tests that pass locally fail in CI due to network differences
- Security hardening changes cannot be verified by CI (tests are too flaky to trust)
- Rate limit violations during testing consume the production IP's quota

**Prevention:**
Use Playwright's `route.fulfill()` to mock Yahoo Finance API calls at the network level for E2E tests:
```javascript
await page.route('**/api/quotes**', route => route.fulfill({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ quotes: MOCK_QUOTES, live: true }),
}));
```
Keep a small set of "smoke tests" that actually hit the live API but mark them with a tag to exclude from CI:
```javascript
test.skip(!!process.env.CI, 'Skipped in CI — requires live Yahoo Finance');
```

**Detection (warning signs):**
- Test failures that correlate with time of day (market hours vs after-hours)
- Different test results on first vs second run
- 429 errors in Yahoo Finance requests during test runs

**Phase:** E2E testing phase — establish mocking strategy before writing new tests.

---

### Pitfall 10: pino-pretty in Production Destroys Performance Advantage

**What goes wrong:**
After migrating from `console.log` to `pino`, developers add `pino-pretty` to make logs readable in development. If `pino-pretty` is left enabled in production (e.g., piped via `pino-pretty` in the `start` script), it adds significant synchronous overhead that eliminates Pino's 5x performance advantage over Winston. In a financial API that may log every quote fetch, this causes measurable latency.

**Why it happens:**
`pino-pretty` is added during development and the same configuration ships to production. The `package.json` start script may include a pipe to `pino-pretty` that wasn't intended for production.

**Consequences:**
- Pino performs similarly to or worse than `console.log` under load
- Structured JSON is formatted away — machine-readable logs become human-formatted strings
- Log aggregation tools (ELK, Datadog) cannot parse pretty-printed output

**Prevention:**
Gate pretty-printing on `NODE_ENV`:
```javascript
import pino from 'pino';
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV !== 'production'
    ? { target: 'pino-pretty' }
    : undefined,
});
```
Ensure `package.json` start script uses `node server.js` without a `pino-pretty` pipe.

**Detection (warning signs):**
- Production logs contain ANSI color codes or human-formatted timestamps
- Log aggregation tool shows "unable to parse JSON" errors
- High CPU usage correlating with logging activity

**Phase:** Structured logging phase.

---

## Minor Pitfalls

Mistakes that create technical debt or cause subtle test failures.

---

### Pitfall 11: Global Error Handler Leaking Stack Traces in Production

**What goes wrong:**
When adding a global error handler, developers often include `err.stack` in the response for debugging convenience. This leaks internal file paths, module names, and implementation details to anyone who triggers an error.

**Prevention:**
Send full error details only in development:
```javascript
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  const body = { error: err.message, code: err.code || 'INTERNAL_ERROR' };
  if (process.env.NODE_ENV !== 'production') {
    body.stack = err.stack;
  }
  logger.error({ err, status, path: req.path }, 'request error');
  res.status(status).json(body);
});
```

**Phase:** Error handling phase.

---

### Pitfall 12: `express.json()` Without Size Limit Enables Body Bombing

**What goes wrong:**
`express.json()` without a `limit` option defaults to 100kb. A request with a 100kb JSON body containing a deeply nested portfolio structure causes excessive parsing time and memory allocation. The portfolio update endpoint (`PUT /api/portfolios/:id`) is the most exposed.

**Prevention:**
Set an explicit limit appropriate to the actual payload size:
```javascript
app.use(express.json({ limit: '10kb' }));
```
A portfolio with 50 holdings at ~100 bytes each is well under 10kb. Reject anything larger.

**Phase:** Security middleware phase.

---

### Pitfall 13: Watchlist PUT Endpoint Has No Input Validation

**What goes wrong:**
`PUT /api/watchlists/:id` in `api.js` lines 182-194 passes `name` and `symbols` directly to `updateWatchlist()` with no validation in the route handler. The service layer validates but error messages from the service return as 400 (or 404 via string match) without the consistent error structure that other endpoints provide.

**Prevention:**
Apply the same validation pattern used in `POST /api/watchlists` to the PUT handler. Validate `name` type and `symbols` array before calling the service.

**Phase:** Input validation phase.

---

### Pitfall 14: `isLiveData()` Is Misleading — Returns True After First Success Forever

**What goes wrong:**
`isLiveData()` at line 88-90 of `marketData.js` returns `true` if `cachedQuotes !== null && cacheTimestamp > 0`. After the first successful quote fetch, this returns `true` even if the 60-second TTL has expired and Yahoo Finance has been failing for 10 minutes. The health endpoint exposes this as `live: isLiveData()` without any staleness check.

**Prevention:**
Fix `isLiveData()` to account for TTL:
```javascript
export function isLiveData() {
  return cachedQuotes !== null && (Date.now() - cacheTimestamp) < CACHE_TTL_MS;
}
```
And separately track whether the last fetch attempt succeeded to distinguish "fresh live" from "stale but cached."

**Phase:** Input validation / data quality phase — directly impacts the correctness of all dashboard views.

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| Adding Helmet | CSP silently breaks SPA (Pitfall 1) | Inspect `public/` assets first; configure CSP directives explicitly; smoke-test browser immediately |
| Rate limiting | Limiter fires on own polling (Pitfall 2) | Size limits against realistic dashboard request budget; test with normal usage pattern |
| Rate limiting behind proxy | IP spoofing bypass (Pitfall 3) | Never use `trust proxy: true`; use hop count or specific IP |
| Error handling refactor | Middleware ordering silently fails (Pitfall 4) | Enforce strict load order; integration test that custom error class status codes propagate |
| Service layer error messages | String-matched status codes break (Pitfall 5) | Establish custom error classes before touching service layer |
| Data freshness indicators | Fallback displayed as live (Pitfall 6 + 14) | Fix `isLiveData()` and add `isLive` flag to cache before other changes |
| CORS restriction | Breaks same-origin SPA requests (Pitfall 7) | Allow null origin; use env var for origin list |
| Quote endpoint hardening | Symbol injection via query (Pitfall 8) | Cap and validate before any Yahoo Finance call |
| Writing E2E tests | Tests depend on live Yahoo Finance (Pitfall 9) | Establish mocked routes first; real API only for tagged smoke tests |
| Structured logging | pino-pretty in production (Pitfall 10) | Gate transport on `NODE_ENV` |
| Global error handler | Stack trace leakage (Pitfall 11) | Conditionally include stack on `NODE_ENV !== 'production'` |
| Body parsing | No size limit on JSON body (Pitfall 12) | Set `limit: '10kb'` on `express.json()` |

---

## Sources

- [Express.js Security Best Practices (official)](https://expressjs.com/en/advanced/best-practice-security.html) — HIGH confidence
- [express-rate-limit: Troubleshooting Proxy Issues](https://github.com/express-rate-limit/express-rate-limit/wiki/Troubleshooting-Proxy-Issues) — HIGH confidence
- [helmetjs/helmet GitHub: CSP issues #249, #274, #305](https://github.com/helmetjs/helmet) — HIGH confidence
- [Express Error Handling Guide (official)](https://expressjs.com/en/guide/error-handling.html) — HIGH confidence
- [Pino vs Winston: Node.js Production Logging](https://dev.to/wallacefreitas/pino-vs-winston-choosing-the-right-logger-for-your-nodejs-application-369n) — MEDIUM confidence
- [Playwright Best Practices: Flaky Tests](https://betterstack.com/community/guides/testing/playwright-best-practices/) — MEDIUM confidence
- [Yahoo Finance rate limiting issues (github.com/ranaroussi/yfinance)](https://github.com/ranaroussi/yfinance/issues/2422) — MEDIUM confidence (Python library but same underlying API behavior applies to yahoo-finance2)
- APDS CONCERNS.md codebase analysis — HIGH confidence (direct code inspection)

---

*Pitfalls research: 2026-04-14*
