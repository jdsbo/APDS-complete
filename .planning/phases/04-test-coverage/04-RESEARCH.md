# Phase 4: Test Coverage - Research

**Researched:** 2026-04-14
**Domain:** Node.js built-in test runner (unit/integration) + Playwright (E2E)
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None — all implementation choices are at Claude's discretion (pure infrastructure phase).

### Claude's Discretion
All decisions delegated to Claude. Key guidance from CONTEXT.md:
- Use `node:test` built-in runner for unit tests (avoids Jest ESM issues with `"type":"module"`)
- Use Playwright for E2E tests (already installed, config exists at playwright.config.mjs)
- Unit tests: `computeStressScore`, `computeRegime`, `buildSignals` with boundary inputs (VIX=0, VIX=80, missing symbols)
- Integration tests: real temp-directory JSON files, no network access
- E2E tests: mock Yahoo Finance via `page.route()` to avoid flaky CI tests
- E2E assertions: security headers present, rate limit headers on 429, `isLive` boolean, error JSON shape
- Existing tests to follow as patterns: `tests/e2e.spec.mjs`, `tests/schemas.test.mjs`

### Deferred Ideas (OUT OF SCOPE)
None — discuss phase skipped.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TEST-01 | Unit tests cover `computeStressScore`, `computeRegime`, `buildSignals` with boundary inputs | stressEngine.js fully read; all formulas documented; boundary math derived below |
| TEST-02 | Integration tests verify portfolio and watchlist CRUD against real temp-directory JSON files | portfolioStore.js fully read; DATA_DIR pattern identified; temp-dir isolation strategy documented |
| TEST-03 | E2E tests validate security headers, rate limit headers, `isLive` flag, and error response shape | server.js, rateLimiter.js, errorHandler.js all read; exact header names and response shapes documented |
</phase_requirements>

---

## Summary

Phase 4 adds three layers of automated test coverage to a complete Node.js/Express financial dashboard. All three target areas require different tooling and isolation strategies: pure-function unit tests for stress arithmetic, file-I/O integration tests for CRUD persistence, and full-server E2E tests for security/contract assertions.

The project already uses `node:test` (in `tests/schemas.test.mjs`) and Playwright (in `tests/e2e.spec.mjs`) — no new test infrastructure needs to be installed. Node.js is v22.22.2 (well above the v18 minimum). The package.json `"type":"module"` constraint is the central technical constraint: test files must use `.mjs` extension for `node:test` and `import` not `require` everywhere.

The most important planning decision is test isolation for TEST-02: integration tests MUST redirect `portfolioStore.js` file I/O to a temp directory to avoid corrupting the production `data/` files. This is achieved via environment variable override of the data path rather than mocking `fs/promises`, which preserves the actual file I/O behaviour being tested. For TEST-03, the existing E2E tests hit live Yahoo Finance — the new security/contract E2E tests must use `request` context (Playwright's API testing mode, no browser) and intercept at the HTTP API level where needed.

**Primary recommendation:** Write two new test files — `tests/stress.test.mjs` (TEST-01, node:test), `tests/portfolioStore.test.mjs` (TEST-02, node:test) — and extend or add a focused `tests/security.spec.mjs` (TEST-03, Playwright request context). Add `test` and `test:unit` scripts to package.json.

---

## Standard Stack

### Core (no new installs required)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `node:test` | Built-in (Node 22) | Unit and integration test runner | Already used in schemas.test.mjs; zero config; ESM-native |
| `node:assert/strict` | Built-in | Assertion library | Already used in schemas.test.mjs; matches existing pattern |
| `node:fs/promises` (+ `os.tmpdir`) | Built-in | Temp-dir creation for integration tests | Provides `mkdtemp` for isolated test data dirs |
| `@playwright/test` | 1.59.1 (installed) | E2E and HTTP API testing | Already installed; config exists; request context covers REST assertions |

### No Additions Needed

All test tooling is already present. The only `package.json` change needed is adding test run scripts:

```json
"scripts": {
  "start": "node server.js",
  "test:unit": "node --test tests/stress.test.mjs tests/schemas.test.mjs tests/portfolioStore.test.mjs",
  "test:e2e": "npx playwright test",
  "test": "npm run test:unit && npm run test:e2e"
}
```

**Why not Jest:** The project uses `"type":"module"` — Jest requires `--experimental-vm-modules` flag and Babel transforms for ESM. Existing code already committed to `node:test`.

**Why not Vitest:** Adds a dependency. Node 22 built-in runner is sufficient for pure business logic and file I/O tests.

---

## Architecture Patterns

### Recommended File Structure

```
tests/
├── stress.test.mjs          # TEST-01: node:test unit tests for stressEngine.js
├── portfolioStore.test.mjs  # TEST-02: node:test integration tests (real temp-dir files)
├── schemas.test.mjs         # Phase 3 existing — do not modify
├── e2e.spec.mjs             # Existing E2E — do not modify
└── security.spec.mjs        # TEST-03: Playwright API tests for headers/rate-limits/contracts
```

---

### Pattern 1: node:test Unit Test File (stress.test.mjs)

**What:** Import pure functions from stressEngine.js, run synchronous assertions with `node:assert/strict`, group with `describe`/`it` for clear output.

**When to use:** Any pure function with deterministic inputs and outputs — computeStressScore, computeRegime, buildSignals all qualify.

**Example (matching schemas.test.mjs pattern in this codebase):**

```javascript
// tests/stress.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeStressScore, computeRegime, buildSignals } from '../src/services/stressEngine.js';

describe('computeStressScore', () => {
  it('returns 0 for VIX=12, all changes=0', () => {
    const score = computeStressScore({ '^VIX': { price: 12, changePercent: 0 }, SPY: { changePercent: 0 }, HYG: { changePercent: 0 }, GLD: { changePercent: 0 } });
    assert.equal(score, 0);
  });
});
```

**Run command:**

```bash
node --test tests/stress.test.mjs
```

---

### Pattern 2: Integration Test with Real Temp-Dir Files

**What:** Override the data directory for each test run using a temp dir, exercise the actual `fs/promises` read/write path, clean up after.

**Critical constraint:** `portfolioStore.js` hard-codes `DATA_DIR` at module load time:

```javascript
// src/services/portfolioStore.js (line 9)
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
```

This means the data path is **not configurable by default** — the integration tests cannot simply set an env var. Two viable approaches:

**Option A — Direct invocation with temp-dir copies:** Create temp files in `os.tmpdir()`, then use the actual store functions against the project `data/` directory in a test-specific sub-run. This means TEST-02 tests will read/write from the real `data/` dir, which could corrupt production data if run concurrently.

**Option B (RECOMMENDED) — Refactor DATA_DIR to be environment-configurable:** Add a one-line change to `portfolioStore.js` to read from `process.env.APDS_DATA_DIR` with fallback to the current default. Tests set `APDS_DATA_DIR` to an `os.tmpdir()` path. This is safe, clean, and standard practice.

```javascript
// portfolioStore.js — ONE-LINE CHANGE
const DATA_DIR = process.env.APDS_DATA_DIR
  ?? path.join(__dirname, '..', '..', 'data');
```

```javascript
// tests/portfolioStore.test.mjs
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let tmpDir;

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
});

after(async () => {
  delete process.env.APDS_DATA_DIR;
  await rm(tmpDir, { recursive: true, force: true });
});
```

**Important:** Because `DATA_DIR` is evaluated at module load in the current `portfolioStore.js`, the env var MUST be set BEFORE importing the module. In `node:test`, the `before()` hook runs before test bodies but the module import at the top of the file runs before hooks. The solution is to use **dynamic import** within the `before` hook or after setting the env var via a test helper:

```javascript
// Pattern: dynamic import after env setup
let createPortfolio, getPortfolio; // declared at file top

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
  // Dynamic import AFTER setting env var
  const store = await import('../src/services/portfolioStore.js');
  createPortfolio = store.createPortfolio;
  getPortfolio = store.getPortfolio;
  // ... etc
});
```

However, ES module import caching may still cause the module to be loaded at the cached path if imported elsewhere first. A cleaner alternative: ensure `portfolioStore.test.mjs` does NOT statically import the store at file top — only dynamic import inside `before`. This guarantees the env var is read at import time.

---

### Pattern 3: Playwright API Testing (security.spec.mjs)

**What:** Use Playwright's `request` fixture (not `page`) to make HTTP requests against the running server and assert on response headers and body shape. No browser required.

**When to use:** Testing HTTP-level concerns — security headers, rate limit headers, error JSON shape, `isLive` field.

**Key insight:** The existing E2E tests use `{ request }` fixture directly with `const BASE = 'http://localhost:5000'` — this same pattern works for security assertions without mocking Yahoo Finance, because the new tests assert on response *structure* (headers, status codes, JSON keys) not on *values* (live prices).

```javascript
// tests/security.spec.mjs
import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

test.describe('Security Headers', () => {
  test('GET /api/health includes X-Content-Type-Options', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
  });
});
```

**No mocking needed for security tests:** Security header tests don't need Yahoo Finance at all — any endpoint response includes the headers. Rate limit tests can use the `/api/health` endpoint to trigger 429 without touching Yahoo Finance.

---

### Pattern 4: Triggering Rate Limit 429 in Tests

**Challenge:** The `apiLimiter` is set to 500 req / 15 min — triggering it legitimately in tests is impractical.

**Solution A — Test the quotes-specific limiter (30 req/60s):** Make 31 rapid requests to `/api/quotes` in the test. This is feasible in a test (31 HTTP calls with Playwright request context takes ~1-2 seconds).

**Solution B — Inspect `standardHeaders: 'draft-8'` presence without triggering limit:** The rate limiter always sends `RateLimit` headers (draft-8 format) on every response when using `standardHeaders: 'draft-8'`. The test can verify these headers exist and have correct structure on a non-throttled response, then assert the 429 body shape separately.

The `draft-8` format sends:
```
RateLimit: limit=500, remaining=499, reset=900
RateLimit-Policy: 500;w=900
```

**Recommended for TEST-03:** Assert that `RateLimit` header is present on a normal response (verifies the middleware is installed), then make 31 rapid requests to `/api/quotes` to obtain a real 429 and assert the response body shape matches `{ status: 429, message: '...', code: 'RATE_LIMITED' }`.

---

### Anti-Patterns to Avoid

- **Static import of portfolioStore.js at file top in integration tests:** Module caches the DATA_DIR at load time — must use dynamic import inside `before()` after setting `APDS_DATA_DIR`.
- **Using `page.route()` for API-only tests:** Not needed for security/header assertions — Playwright's `request` fixture is lighter and doesn't require a browser launch.
- **Testing Yahoo Finance live data in new E2E tests:** Existing tests already cover live-data behaviour (and are marked as known flaky). New tests assert on structure only.
- **Mutating the `data/` directory in integration tests:** Always use temp dirs — production JSON files should never be touched by test runs.
- **Running `node:test` with glob paths via shell:** On some systems, `node --test tests/*.mjs` glob expansion is shell-dependent. Pass files explicitly or use `--test-reporter` with explicit file list.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Temp directory lifecycle | Custom path tracking | `os.tmpdir()` + `fs.mkdtemp()` + `fs.rm(..., recursive)` | Built-in; handles OS temp cleanup |
| HTTP response assertions in tests | Custom fetch wrapper | Playwright `request` fixture | Already configured to hit localhost:5000 |
| Test runner | Custom runner loop | `node --test` with `describe`/`it` | Built-in; matches existing pattern |
| Assertion library | Custom `assertEqual` | `node:assert/strict` | Built-in; already in schemas.test.mjs |

**Key insight:** All needed tooling is built-in or already installed. Zero new `npm install` commands needed for test files.

---

## TEST-01: stressEngine.js — Complete Boundary Analysis

### computeStressScore(quotes) — Formula Breakdown

```
vixScore  = min(50, max(0, ((vix - 12) / 28) * 50))   // 0 at VIX=12, 50 at VIX=40+
spyScore  = min(25, max(0, -spyChg * 5))               // 0 at SPY flat/positive, 25 at SPY -5%+
credScore = min(15, max(0, -hygChg * 8))               // 0 at HYG flat/positive, 15 at HYG -1.875%+
gldScore  = min(10, max(0, gldChg * 2))                // 0 at GLD flat/negative, 10 at GLD +5%+
total     = round(min(100, sum))
```

**Boundary cases for TEST-01:**

| Scenario | VIX | SPY% | HYG% | GLD% | Expected Score |
|----------|-----|------|------|------|----------------|
| All defaults (missing keys) | 20 (default) | 0 | 0 | 0 | 14 (vixScore=(20-12)/28*50=14.28→round=14) |
| Minimum stress: VIX=12, all flat | 12 | 0 | 0 | 0 | 0 |
| VIX below lower bound | 0 | 0 | 0 | 0 | 0 (vixScore clamped to 0 at VIX<12) |
| VIX at upper bound | 80 | 0 | 0 | 0 | 50 (vixScore clamped at 50) |
| Maximum stress scenario | 80 | -5 | -1.875 | 5 | 100 (50+25+15+10=100) |
| Partial quotes (only VIX present) | 30 | 0 (default) | 0 (default) | 0 (default) | 25 (vixScore=(30-12)/28*50=32.14→clamped=32, rounded=32) |
| Empty quotes object `{}` | 20 (default) | 0 | 0 | 0 | 14 |
| Positive SPY, negative GLD | 20 | 2 | 1 | -2 | 14 (spyScore=0, credScore=0, gldScore=0) |

Note: VIX=0 uses default=20 (optional chaining `quotes['^VIX']?.price ?? 20`), not 0. To test VIX=0 explicitly, pass `{ '^VIX': { price: 0 } }`.

**VIX=0 explicit:** `vixScore = max(0, (0-12)/28*50) = max(0, -21.4) = 0` → score = 0.

### computeRegime(score) — Boundary Cases

| Score | Expected Regime |
|-------|----------------|
| 0 | 'Trending Calm' (< 20) |
| 19 | 'Trending Calm' |
| 20 | 'Late Compression' (>= 20, < 40) |
| 39 | 'Late Compression' |
| 40 | 'Active Deterioration' (>= 40, < 60) |
| 59 | 'Active Deterioration' |
| 60 | 'Dislocation' (>= 60, < 80) |
| 79 | 'Dislocation' |
| 80 | 'Crisis' (>= 80) |
| 100 | 'Crisis' |

### buildSignals(quotes) — Contract Tests

The return value is an array of 5 signal objects. Tests should verify:
1. Array length === 5
2. Each signal has: `name`, `shortName`, `score` (0-100), `change`, `description`, `subSignals` (array, length 4)
3. Names in order: `['Volatility Surface', 'Macro Flow', 'Credit & Funding', 'Market Microstructure', 'Positioning & Behavior']`
4. shortNames in order: `['Vol', 'Macro', 'Credit', 'Micro', 'Position']`
5. All `score` values are integers in [0, 100]
6. Missing-symbol fallback: `buildSignals({})` produces valid structure (uses defaults VIX=20, others=0)

---

## TEST-02: portfolioStore.js — CRUD Behaviour to Test

### Functions to Cover

| Function | What to Test |
|----------|-------------|
| `createPortfolio` | Creates and persists; returns object with id, createdAt, updatedAt; rejects weights != 1.0 (±0.01 tolerance) |
| `getPortfolio` | Returns portfolio by id; returns `null` for unknown id |
| `getPortfolios` | Returns array; returns `[]` when file doesn't exist |
| `updatePortfolio` | Updates name and/or holdings; throws NotFoundError for unknown id; recalculates updatedAt; rejects bad weights |
| `deletePortfolio` | Removes from array; throws NotFoundError for unknown id |
| `createWatchlist` | Creates and persists; deduplicates and uppercases symbols |
| `getWatchlist` | Returns watchlist by id; returns `null` for unknown id |
| `updateWatchlist` | Updates name and/or symbols; throws NotFoundError for unknown id |
| `deleteWatchlist` | Removes from array; throws NotFoundError for unknown id |

### Error Classes to Verify

Import from `src/errors/AppError.js`:
- `NotFoundError`: `err.statusCode === 404`, `err.isOperational === true`
- `ValidationError`: `err.statusCode === 422` (per Phase 3 decision: ValidationError uses 422)

### Test Isolation Requirements

- Each test must start with empty temp-dir files (no `portfolios.json` yet → `loadJson` returns `[]`)
- `before` hook: create temp dir, set `APDS_DATA_DIR`, dynamic-import store
- `after` hook: `rm(tmpDir, { recursive: true })`, unset `APDS_DATA_DIR`
- No network calls: `portfolioStore.js` only imports `marketData.js` for `getQuotesForSymbols` (used in `stressTestPortfolio` — do not test that function in TEST-02 as it requires network)

---

## TEST-03: E2E Security/Contract Assertions

### Security Headers Present (SEC-01)

Helmet is configured with `contentSecurityPolicy: false` (server.js line 22). The headers that ARE active:

```
x-content-type-options: nosniff              ← helmet default
x-frame-options: SAMEORIGIN                  ← helmet default
x-xss-protection: 0                          ← helmet default (disables old browser XSS filter)
cross-origin-opener-policy: same-origin      ← helmet default
cross-origin-resource-policy: same-origin    ← helmet default
origin-agent-cluster: ?1                     ← helmet default
referrer-policy: no-referrer                 ← helmet default
x-dns-prefetch-control: off                  ← helmet default
x-download-options: noopen                   ← helmet default
x-permitted-cross-domain-policies: none      ← helmet default
```

Note: `strict-transport-security` (HSTS) is included by helmet default but only meaningful over HTTPS. It will appear in responses.

**Test strategy:** Assert `x-content-type-options: nosniff` and `x-frame-options: SAMEORIGIN` (the two most universally present and important). These are sufficient to verify helmet is installed and active.

### Rate Limit Headers (SEC-03) — draft-8 format

With `standardHeaders: 'draft-8'` and `legacyHeaders: false`, the response includes:

```
RateLimit: limit=30, remaining=29, reset=60   ← quotes-specific limiter
RateLimit-Policy: 30;w=60
```

**Test for 429 body shape:** Make 31 rapid requests to `/api/quotes` (the 30 req/min limiter). The 31st returns:
```json
{ "status": 429, "message": "Quote requests throttled — try again shortly.", "code": "RATE_LIMITED" }
```

Assert: `res.status() === 429`, `body.code === 'RATE_LIMITED'`, `body.message` is a string.

### isLive Boolean (DATA-01, DATA-02)

The `/api/quotes` response always includes `isLive` as a boolean and `dataSource` as a string:

```json
{ "quotes": {...}, "isLive": true, "cacheAge": 0, "dataSource": "live", "warnings": [] }
```

**Test:** Call `/api/quotes` → assert `typeof body.isLive === 'boolean'` and `['live','cache','fallback','none'].includes(body.dataSource)`.

### Error JSON Shape (ERR-02)

The error handler at `src/middleware/errorHandler.js` produces:
```json
{ "status": 422, "message": "...", "code": "VALIDATION_FAILED" }
```

**Test:** POST `/api/portfolios` with missing `name` field → 422 response with `{ status: number, message: string, code: string }` shape.

Note: Validation errors are 422 (per Phase 3 decision), not 400. The existing E2E tests in `e2e.spec.mjs` (line 278) assert `status().toBe(400)` for bad weights — but that may be checking the service-layer ValidationError from `portfolioStore.js` which throws at weight validation, after schema validation. The Zod schema itself returns 422 via `parseOrThrow`. Do not modify existing tests — new tests should assert on the Zod-triggered 422 path.

---

## Common Pitfalls

### Pitfall 1: Module Caching Defeats DATA_DIR Override

**What goes wrong:** Setting `process.env.APDS_DATA_DIR` in a `before()` hook but importing `portfolioStore.js` with a static `import` at the top of the test file. Node.js evaluates static imports before any code in the module body, including hooks. The `DATA_DIR` constant is set to the production path before `APDS_DATA_DIR` is written.

**How to avoid:** Use dynamic import `await import('../src/services/portfolioStore.js')` inside the `before()` hook, AFTER setting the env var. Never use a static `import` for the module under test in integration test files.

**Warning signs:** Tests write files to `data/portfolios.json` instead of the temp dir; actual production data gets polluted.

### Pitfall 2: E2E Security Tests Require a Running Server

**What goes wrong:** Playwright's `request` fixture hits `http://localhost:5000`. If the server is not running, all E2E tests fail with connection refused, not with a meaningful assertion failure.

**How to avoid:** The test runner must start the server before the E2E suite. Either:
- Run `npm start` in background before `npx playwright test`
- Add a `webServer` block to `playwright.config.mjs`:
  ```javascript
  webServer: { command: 'node server.js', url: 'http://localhost:5000', reuseExistingServer: true }
  ```
The `reuseExistingServer: true` option allows tests to use an already-running server (development convenience).

**Warning signs:** All E2E tests fail with `ECONNREFUSED 127.0.0.1:5000`.

### Pitfall 3: Rate Limit State Persists Across Test Runs

**What goes wrong:** If the 31-request 429 test runs and the window is still open (60 seconds), subsequent `/api/quotes` calls in other tests will also be rate-limited. Test order matters.

**How to avoid:** Run the 429 trigger test LAST in the security spec, or use a separate Playwright project/context with `fullyParallel: false` (already set in playwright.config.mjs). Alternatively, test the `RateLimit` header presence on a normal request without actually exhausting the quota — only verify the 429 body shape separately.

### Pitfall 4: ValidationError Status Code is 422, Not 400

**What goes wrong:** New E2E tests asserting `status().toBe(400)` for validation failures will fail because Phase 3 established that `ValidationError` returns 422 (per the accumulated decisions in STATE.md: "ValidationError uses HTTP 422 (Unprocessable Entity) not 400").

**How to avoid:** All new tests that assert on Zod schema validation failures must use `expect(res.status()).toBe(422)`. Note the existing e2e.spec.mjs test at line 278 asserts 400 — that test may pass because it goes through the service-layer weight validation in `portfolioStore.js` which also throws `ValidationError` (422), or it may already be wrong. Do not modify existing tests; just ensure new tests use 422.

### Pitfall 5: buildSignals score Can Exceed 100 for Sub-signals

**What goes wrong:** The `subSignals` values in `buildSignals` are NOT capped at 100 for all sub-signals (e.g., `value: Math.round(vix * 1.2)` at VIX=80 gives 96, but other combos can be higher). Tests asserting `score <= 100` on sub-signals without reviewing each formula will produce false test failures.

**How to avoid:** Only assert the top-level `score` of each signal domain is in [0, 100] (they use `Math.min(100, ...)` clamping). Do not assert that individual `subSignals[n].value` is capped at 100 unless the formula explicitly clamps it.

---

## Code Examples

### Complete stressEngine Unit Test Skeleton

```javascript
// tests/stress.test.mjs
// Source: stressEngine.js direct code analysis + formula derivation
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStressScore,
  computeRegime,
  buildSignals,
} from '../src/services/stressEngine.js';

// Helpers
const flat = (vix) => ({ '^VIX': { price: vix, changePercent: 0 }, SPY: { changePercent: 0 }, HYG: { changePercent: 0 }, GLD: { changePercent: 0 } });

describe('computeStressScore', () => {
  it('scores 0 when VIX=12 and all changes are 0', () => {
    assert.equal(computeStressScore(flat(12)), 0);
  });

  it('clamps VIX score to 0 when VIX below 12', () => {
    assert.equal(computeStressScore(flat(0)), 0);
  });

  it('clamps total to 100 at maximum stress', () => {
    assert.equal(computeStressScore({ '^VIX': { price: 80, changePercent: 0 }, SPY: { changePercent: -5 }, HYG: { changePercent: -2 }, GLD: { changePercent: 5 } }), 100);
  });

  it('uses VIX=20 default when ^VIX is missing', () => {
    // (20-12)/28*50 = 14.28 → round = 14
    assert.equal(computeStressScore({}), 14);
  });
});

describe('computeRegime', () => {
  const cases = [
    [0,  'Trending Calm'],
    [19, 'Trending Calm'],
    [20, 'Late Compression'],
    [39, 'Late Compression'],
    [40, 'Active Deterioration'],
    [59, 'Active Deterioration'],
    [60, 'Dislocation'],
    [79, 'Dislocation'],
    [80, 'Crisis'],
    [100, 'Crisis'],
  ];
  for (const [score, expected] of cases) {
    it(`score ${score} → '${expected}'`, () => {
      assert.equal(computeRegime(score), expected);
    });
  }
});

describe('buildSignals', () => {
  it('returns 5 signal domains', () => {
    assert.equal(buildSignals({}).length, 5);
  });

  it('each domain has score in [0, 100]', () => {
    for (const sig of buildSignals(flat(30))) {
      assert.ok(sig.score >= 0 && sig.score <= 100, `${sig.name} score out of range: ${sig.score}`);
    }
  });

  it('shortNames are in correct order', () => {
    const names = buildSignals({}).map(s => s.shortName);
    assert.deepEqual(names, ['Vol', 'Macro', 'Credit', 'Micro', 'Position']);
  });

  it('each domain has 4 subSignals', () => {
    for (const sig of buildSignals({})) {
      assert.equal(sig.subSignals.length, 4, `${sig.name} expected 4 subSignals`);
    }
  });
});
```

### portfolioStore Integration Test Skeleton

```javascript
// tests/portfolioStore.test.mjs
// Source: portfolioStore.js code analysis + node:test docs
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let tmpDir;
let createPortfolio, getPortfolio, getPortfolios, updatePortfolio, deletePortfolio;
let createWatchlist, getWatchlist, updateWatchlist, deleteWatchlist;

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
  const store = await import('../src/services/portfolioStore.js');
  createPortfolio  = store.createPortfolio;
  getPortfolio     = store.getPortfolio;
  getPortfolios    = store.getPortfolios;
  updatePortfolio  = store.updatePortfolio;
  deletePortfolio  = store.deletePortfolio;
  createWatchlist  = store.createWatchlist;
  getWatchlist     = store.getWatchlist;
  updateWatchlist  = store.updateWatchlist;
  deleteWatchlist  = store.deleteWatchlist;
});

after(async () => {
  delete process.env.APDS_DATA_DIR;
  await rm(tmpDir, { recursive: true, force: true });
});

describe('Portfolio CRUD', () => {
  const validPortfolio = {
    name: 'Test Portfolio',
    holdings: [{ ticker: 'SPY', weight: 1.0, drawdownBeta: 1.0 }],
  };

  it('creates a portfolio and persists it', async () => {
    const p = await createPortfolio(validPortfolio);
    assert.ok(p.id.startsWith('pf_'));
    assert.equal(p.name, 'Test Portfolio');
    assert.ok(p.createdAt);
    assert.ok(p.updatedAt);
  });

  it('getPortfolio returns null for unknown id', async () => {
    const result = await getPortfolio('nonexistent');
    assert.equal(result, null);
  });

  it('rejects holdings weights != 1.0', async () => {
    await assert.rejects(
      () => createPortfolio({ name: 'Bad', holdings: [{ ticker: 'SPY', weight: 0.5 }] }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });
});
```

### Security E2E Test Skeleton

```javascript
// tests/security.spec.mjs
// Source: server.js + rateLimiter.js + errorHandler.js code analysis
import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

test.describe('Security Headers (SEC-01)', () => {
  test('x-content-type-options is nosniff', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
  });

  test('x-frame-options is SAMEORIGIN', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
  });
});

test.describe('Rate Limit Headers (SEC-03)', () => {
  test('RateLimit header present on normal request', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    // draft-8: header is 'ratelimit' (lowercase in Playwright headers map)
    expect(res.headers()).toHaveProperty('ratelimit');
  });

  test('429 response has correct JSON shape', async ({ request }) => {
    // Exhaust the quotes limiter (30 req/min)
    for (let i = 0; i < 30; i++) {
      await request.get(`${BASE}/api/quotes`);
    }
    const res = await request.get(`${BASE}/api/quotes`);
    expect(res.status()).toBe(429);
    const body = await res.json();
    expect(body).toHaveProperty('status', 429);
    expect(body).toHaveProperty('code', 'RATE_LIMITED');
    expect(typeof body.message).toBe('string');
  });
});

test.describe('Data Freshness (DATA-02)', () => {
  test('/api/quotes includes isLive boolean', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes`);
    const body = await res.json();
    expect(typeof body.isLive).toBe('boolean');
  });

  test('/api/quotes includes valid dataSource', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes`);
    const body = await res.json();
    expect(['live', 'cache', 'fallback', 'none']).toContain(body.dataSource);
  });
});

test.describe('Error Response Shape (ERR-02)', () => {
  test('validation error returns 422 with status/message/code', async ({ request }) => {
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: { holdings: [{ ticker: 'SPY', weight: 1.0 }] },  // missing name
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(typeof body.status).toBe('number');
    expect(typeof body.message).toBe('string');
    expect(typeof body.code).toBe('string');
  });

  test('404 returns status/message/code shape', async ({ request }) => {
    const res = await request.get(`${BASE}/api/portfolios/nonexistent-id`);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body).toHaveProperty('status', 404);
    expect(body).toHaveProperty('message');
    expect(body).toHaveProperty('code');
  });
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Jest for ESM Node.js | `node:test` built-in | Node.js 18 (2022) | No Babel/transform config needed |
| `X-RateLimit-Remaining` header | `RateLimit` (draft-8) via `standardHeaders: 'draft-8'` | express-rate-limit v7+ | Playwright test must look for `ratelimit` key, not `x-ratelimit-remaining` |
| Manual assertion loops | `node:test` describe/it blocks | Node.js 20 TAP support improved | Full TAP output, parallel test workers available in v22 |

**Note on Node.js v22 test runner:** The project runs Node 22.22.2. Node 22's `node:test` supports `--test-reporter tap` and `--test-concurrency` but these are optional. The existing `schemas.test.mjs` uses the simpler imperative pattern (manual async runner + console.log). New tests should use the `describe`/`it` API from `node:test` for better output and TAP compatibility — but either approach works.

---

## Open Questions

1. **Module caching for portfolioStore.js integration tests**
   - What we know: `DATA_DIR` is computed at module load time using a `const` bound to `path.join(__dirname, ...)` with env var override after the planned one-line change
   - What's unclear: Whether ES module import caching in Node 22 will return the already-loaded module (with old DATA_DIR) when portfolioStore.js is dynamically imported in `before()`, if it was also transitively imported by other test files or by a helper
   - Recommendation: Keep `portfolioStore.test.mjs` as a completely standalone file with NO static imports of any src/ modules. Only dynamic import inside `before()`. Run it as a separate `node --test` invocation to guarantee a fresh module registry.

2. **Rate limit 429 test ordering contamination**
   - What we know: `quotesLimiter` uses in-memory `MemoryStore` — state persists for the 60-second window across requests within the same process
   - What's unclear: Whether Playwright's `request` context shares state with the server's rate limiter across test describe blocks run in the same session
   - Recommendation: Place the 429 exhaustion test last within the security spec, and use `test.afterAll` to document that subsequent runs within the same 60s window may fail. Alternatively, reduce the test to just 5 requests (test that the header format is correct) and mock the 429 response separately.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | node:test runner | Yes | v22.22.2 | — |
| `@playwright/test` | TEST-03 E2E | Yes (devDependency) | 1.59.1 | — |
| `node:test` | TEST-01, TEST-02 | Yes (built-in) | Node 22 built-in | — |
| `node:assert/strict` | TEST-01, TEST-02 | Yes (built-in) | Node 22 built-in | — |
| `node:fs/promises` + `os.tmpdir` | TEST-02 temp dirs | Yes (built-in) | Node 22 built-in | — |
| Running server on :5000 | TEST-03 Playwright | Must be started manually | — | Add `webServer` to playwright.config.mjs |

**Missing dependencies with no fallback:** None — all tooling present.

**Missing dependencies with fallback:** The running server for E2E tests — solved by either running `npm start` before `npx playwright test`, or adding `webServer` config to playwright.config.mjs.

---

## Project Constraints (from CLAUDE.md)

Extracted from CLAUDE.md and global coding rules — planner must verify compliance:

| Constraint | Impact on Phase 4 |
|------------|-------------------|
| `"type": "module"` — no CommonJS anywhere | Test files MUST use `.mjs` extension; use `import`/`export` only; no `require()` |
| ES module path resolution via `import.meta.url` | Use `path.dirname(fileURLToPath(import.meta.url))` if test files need `__dirname` |
| Immutability — no mutation of existing objects | Not directly applicable to test code, but test assertions should not mutate objects under test |
| Error handling at every level | Test files should have try/catch around assertions where `assert.rejects` is insufficient |
| No `console.log` in production code | Test files may use `console.log` for pass/fail output (as `schemas.test.mjs` does) |
| 2-space indentation, LF line endings | Apply to all new test files |
| Async/await preferred over raw Promises | Use `await assert.rejects(...)` not `.then()/.catch()` chains |
| ASCII section dividers in large files | Use `// ─── Section Name ────` dividers in test files for visual grouping |
| Tech stack: Node.js/Express, no migration | No new test frameworks — built-in + Playwright only |
| Frontend: pre-built SPA, no modifications | Playwright tests must not modify frontend behaviour |

---

## Sources

### Primary (HIGH confidence)
- Direct code reading: `src/services/stressEngine.js` — formula analysis, boundary derivation
- Direct code reading: `src/services/portfolioStore.js` — CRUD functions, DATA_DIR pattern
- Direct code reading: `src/middleware/rateLimiter.js` — exact limits, standardHeaders setting
- Direct code reading: `src/middleware/errorHandler.js` — exact error response shape
- Direct code reading: `server.js` — helmet config, middleware order
- Direct code reading: `tests/schemas.test.mjs` — established node:test pattern in this project
- Direct code reading: `tests/e2e.spec.mjs` — established Playwright request pattern

### Secondary (MEDIUM confidence)
- Node.js 22 `node:test` docs: `describe`, `it`, `before`, `after` hooks supported
- Playwright docs: `request` fixture for API testing without browser
- `express-rate-limit` README: `standardHeaders: 'draft-8'` sends `RateLimit` header (not `X-RateLimit-*`)

### Tertiary (LOW confidence — verify if implementation hits issues)
- ES module caching behaviour with dynamic imports in Node 22 — not independently verified; recommendation is based on standard Node.js module system behaviour

---

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH — all tooling verified via direct file reads and installed packages
- Architecture: HIGH — stressEngine formulas derived from direct code reading, not assumptions
- Pitfalls: HIGH — boundary math verified against actual formula, module caching risk is well-known Node pattern
- E2E header names: MEDIUM — helmet default headers listed but Playwright header key casing (lowercase) requires verification at implementation time

**Research date:** 2026-04-14
**Valid until:** 2026-05-14 (stable domain; only risk is express-rate-limit draft-8 header name casing)
