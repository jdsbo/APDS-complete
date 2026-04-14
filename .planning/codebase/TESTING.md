# Testing Patterns

**Analysis Date:** 2026-04-14

## Test Framework

**Runner:**
- Playwright (`@playwright/test` v1.59.1)
- Config: `playwright.config.mjs`
- Test directory: `tests/`
- Single file: `tests/e2e.spec.mjs`

**Assertion Library:**
- Playwright Test assertions: `expect()`
- Built-in expectations: `.toBe()`, `.toHaveProperty()`, `.toContain()`, `.toHaveLength()`

**Run Commands:**
```bash
npm test                 # Would need "test" script (not configured)
npx playwright test     # Run Playwright tests
npx playwright test --debug  # Debug mode
npx playwright test --headed  # Headed browser
```

## Test File Organization

**Location:**
- E2E tests co-located in `tests/` directory (separate from source)
- Single test file: `tests/e2e.spec.mjs` (580 lines)

**Naming:**
- Test file extension: `.mjs` (ES module)
- Named pattern: `*.spec.mjs` (Playwright convention)

**Structure:**
```
tests/
└── e2e.spec.mjs       # All E2E tests (580 lines)
```

## Test Structure

**Suite Organization:**

Test cases grouped by `test.describe()` blocks representing logical domains:

```javascript
test.describe('API: Health', () => {
  test('GET /api/health returns ok with live status', async ({ request }) => {
    // test body
  });
});

test.describe('API: Defense Report', () => {
  test('returns valid report with all required fields', async ({ request }) => {
    // test body
  });
  
  test('stress score is 0–100 with trend data', async ({ request }) => {
    // test body
  });
});
```

**Test Suites (11 describe blocks):**
1. `API: Health` (1 test)
2. `API: Defense Report` (16 tests)
3. `API: Quotes` (3 tests)
4. `API: Portfolios` (10 tests)
5. `API: Watchlists` (8 tests)
6. `Frontend: Dashboard Rendering` (9 tests)
7. `Frontend: Navigation` (2 tests)
8. `Frontend: Responsive` (3 tests)

**Total: 52 tests covering API and frontend**

## Test Structure Pattern

**API test structure (async request-response):**
```javascript
test('description', async ({ request }) => {
  // 1. Request (GET, POST, PUT, DELETE)
  const res = await request.get(`${BASE}/api/endpoint`);
  
  // 2. Assertions on response metadata
  expect(res.ok()).toBe(true);
  expect(res.status()).toBe(200);
  
  // 3. Parse response body
  const body = await res.json();
  
  // 4. Assertions on body content
  expect(body).toHaveProperty('fieldName');
  expect(body.fieldName).toBe(expectedValue);
});
```

**Frontend test structure (page interaction):**
```javascript
test('description', async ({ page }) => {
  // 1. Navigate to page
  await page.goto(BASE, { waitUntil: 'networkidle' });
  
  // 2. Wait for content to load
  await page.waitForTimeout(2000);
  
  // 3. Capture/inspect page state
  const text = await page.textContent('body');
  
  // 4. Assert page content
  expect(text).toContain('ExpectedText');
});
```

**Setup and teardown:**
- Helper variables at file scope: `let testPortfolioId = null`
- Tests populate during creation: `testPortfolioId = body.id`
- No explicit teardown (cleanup tests are isolated)

Example:
```javascript
let testPortfolioId = null;

test('POST /api/portfolios creates a portfolio', async ({ request }) => {
  const res = await request.post(`${BASE}/api/portfolios`, { data: {...} });
  const body = await res.json();
  testPortfolioId = body.id;  // Store for cleanup tests
});

test('DELETE /api/portfolios/:id deletes a portfolio', async ({ request }) => {
  // Use testPortfolioId if needed
});
```

## Test Fixtures

**Test data:**
- Created ad-hoc within test: `{ name: 'E2E Test Portfolio', holdings: [...] }`
- Static fallback data in `src/config/constants.js` for API responses
- Hardcoded test values checked against: `expect(spyTicker.price).not.toBe(640)` (fallback price)

**No factory pattern:** Tests create data directly in request bodies

Example of inline test data:
```javascript
const res = await request.post(`${BASE}/api/portfolios`, {
  data: {
    name: 'E2E Test Portfolio',
    holdings: [
      { ticker: 'AAPL', weight: 0.4, name: 'Apple Inc', drawdownBeta: 1.2 },
      { ticker: 'MSFT', weight: 0.3, name: 'Microsoft', drawdownBeta: 1.1 },
      { ticker: 'CASH', weight: 0.3, name: 'Cash', drawdownBeta: 0.0 },
    ],
  },
});
```

## Playwright Configuration

**File:** `playwright.config.mjs`

**Key settings:**
```javascript
export default defineConfig({
  testDir: './tests',
  timeout: 30000,           // 30 second test timeout
  expect: { timeout: 10000 },  // 10 second assertion timeout
  fullyParallel: false,     // Run tests serially
  retries: 0,              // No retries
  reporter: 'list',        // Console list reporter
  use: {
    baseURL: 'http://localhost:5000',
    trace: 'on-first-retry',  // Collect traces on failure
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
});
```

**Execution:**
- Single project (chromium browser only)
- Serial execution (fullyParallel: false) ensures test isolation
- Traces captured on first retry (helps debug failures)

## Test Coverage

**Coverage Type:** E2E tests only (no unit or integration test framework configured)

**What's tested:**

**API Endpoints (38 tests):**
- Health check: 1 test
- Defense report: 16 tests (data shape, persona selection, signals, analogs)
- Quotes: 3 tests (tracking, specific symbols, data fields)
- Portfolios: 10 tests (CRUD, validation, stress testing)
- Watchlists: 8 tests (CRUD, deduplication, live quotes)

**Frontend (14 tests):**
- Dashboard rendering: 9 tests (page load, content, sections, navigation)
- Navigation: 2 tests (sidebar interaction, catch-all routing)
- Responsive: 3 tests (mobile, tablet, desktop viewports)

**What's NOT tested:**
- Unit tests for service functions (no Jest/Vitest config)
- Integration tests for service layer
- Error scenarios beyond HTTP status codes
- Data persistence correctness
- Market data calculation accuracy
- Cache behavior and TTL

## Common Test Patterns

**Property existence testing:**
```javascript
expect(body).toHaveProperty('timestamp');
expect(body).toHaveProperty('persona');
expect(body).toHaveProperty('stressScore');
```

**Array length validation:**
```javascript
expect(body.holdings).toHaveLength(3);
expect(body.signals).toHaveLength(5);
```

**Enum value validation:**
```javascript
const validRegimes = ['Trending Calm', 'Late Compression', 'Active Deterioration', 'Dislocation', 'Crisis'];
expect(validRegimes).toContain(body.regime);
```

**Range validation:**
```javascript
expect(body.stressScore.score).toBeGreaterThanOrEqual(0);
expect(body.stressScore.score).toBeLessThanOrEqual(100);
```

**Collection membership:**
```javascript
const tickers = body.holdings.map(h => h.ticker);
expect(tickers).toContain('SPY');
expect(tickers).toContain('TLT');
```

**Sorted order validation:**
```javascript
for (let i = 1; i < body.historicalAnalogs.length; i++) {
  expect(body.historicalAnalogs[i - 1].similarity)
    .toBeGreaterThanOrEqual(body.historicalAnalogs[i].similarity);
}
```

**Error response validation:**
```javascript
const res = await request.post(`${BASE}/api/portfolios`, {
  data: { holdings: [{ ticker: 'SPY', weight: 0.5 }] }
});
expect(res.status()).toBe(400);
```

**Page content testing:**
```javascript
const text = await page.textContent('body');
expect(text).toContain('APDS');
expect(text).toContain('SPY');
```

**Error tracking (page errors):**
```javascript
const errors = [];
page.on('pageerror', err => errors.push(err.message));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
expect(errors).toHaveLength(0);
```

**Console error tracking (frontend):**
```javascript
const consoleErrors = [];
page.on('console', msg => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
await page.goto(BASE, { waitUntil: 'networkidle' });
expect(consoleErrors).toHaveLength(0);
```

## Async Testing

**Pattern:**
All tests are `async` with Playwright fixtures injected:
- `{ request }` - HTTP request object for API testing
- `{ page }` - Browser page object for frontend testing
- `{ browser }` - Browser instance for custom contexts

```javascript
test('example', async ({ request }) => {
  const res = await request.get(url);
  // assertions
});

test('example', async ({ page }) => {
  await page.goto(url);
  // assertions
});
```

**Wait patterns:**
```javascript
// Network wait
await page.goto(BASE, { waitUntil: 'networkidle' });

// Explicit wait
await page.waitForTimeout(3000);

// Locator wait
await expect(page.locator('#root')).not.toBeEmpty();
```

## Error Testing

**API error responses:**
```javascript
test('POST rejects portfolio without name', async ({ request }) => {
  const res = await request.post(`${BASE}/api/portfolios`, {
    data: { holdings: [{ ticker: 'SPY', weight: 1.0 }] },
  });
  expect(res.status()).toBe(400);
});
```

**Frontend error handling:**
```javascript
const errors = [];
page.on('pageerror', err => errors.push(err.message));
// ... perform actions ...
expect(errors).toHaveLength(0);
```

**404 resource not found:**
```javascript
const getRes = await request.get(`${BASE}/api/portfolios/${created.id}`);
expect(getRes.status()).toBe(404);
```

## Missing Coverage

**Significant gaps:**
- No unit tests for service functions (calculations, transformations)
- No integration tests between services
- No stress engine calculation validation
- No portfolio persistence/file I/O testing
- No market data cache behavior testing
- No error recovery testing
- No concurrent request testing
- No payload size/performance testing

**Recommended additions:**
- Unit tests for `computeStressScore()`, `buildTopFactors()`, other calculations
- File I/O tests for portfolio save/load
- Cache TTL and refresh behavior tests
- Market data fallback scenarios
- Portfolio weight validation edge cases

## Test Execution Requirements

**Prerequisites:**
- Node.js runtime (uses ES modules)
- Server running on `http://localhost:5000`
- Network access for Yahoo Finance API (or fallback prices used)

**Commands (inferred from config):**
```bash
npx playwright test              # Run all tests
npx playwright test --debug      # Interactive debug mode
npx playwright test --headed     # Show browser
npx playwright test --project chromium  # Run chromium only
```

**No pre-test setup scripts configured** - Tests assume server is already running

---

*Testing analysis: 2026-04-14*
