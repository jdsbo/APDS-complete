# Phase 3: Validation + Observability - Research

**Researched:** 2026-04-14
**Domain:** Zod schema validation, Express health checks, Node.js graceful shutdown
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
All implementation choices are at Claude's discretion — pure infrastructure phase. Use ROADMAP phase goal, success criteria, and codebase conventions to guide decisions.

Key guidance from research:
- zod 3.24.x for schema validation (from .planning/research/STACK.md)
- Max 50 symbols per quotes request (VAL-01)
- Portfolio validation: name required, holdings non-empty, weights 0-1 (VAL-02)
- Watchlist validation: name required, symbols non-empty (VAL-03)
- Health check: component-level status for marketData, fileStorage, upstreamApi (OBS-01)
- Graceful shutdown: SIGTERM/SIGINT drain with 10s force-exit timeout (OBS-02)
- Phase 1 already has ValidationError class — Zod validation errors should throw ValidationError
- Phase 2 already has logger — use for shutdown logging

### Claude's Discretion
All implementation choices.

### Deferred Ideas (OUT OF SCOPE)
None — discuss phase skipped.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| VAL-01 | Quotes endpoint enforces max symbol count (50) to prevent unbounded Yahoo Finance fan-out | Zod `z.array().max(50)` on parsed query param; return 400 before any `getQuotesForSymbols()` call |
| VAL-02 | Portfolio creation/update validates name, holdings, and weight sum via Zod schemas | `portfolioCreateSchema` + `portfolioUpdateSchema`; weight sum check must remain in service layer; Zod handles shape + range, service layer handles business rule (sum = 1.0) |
| VAL-03 | Watchlist creation/update validates name and symbols array via Zod schemas | `watchlistCreateSchema` + `watchlistUpdateSchema`; symbol format validation with ticker regex |
| OBS-01 | Health check endpoint reports component-level status (market data freshness, file storage, Yahoo Finance reachability) and returns 503 on degradation | `getCacheMetadata()` already exists for marketData; add fs.access() probe for fileStorage; Yahoo Finance reachability via lightweight network check |
| OBS-02 | Server handles SIGTERM/SIGINT with graceful shutdown — drains in-flight requests before exit | `server.close()` callback pattern; 10s force-exit timeout; `server` variable must be captured from `app.listen()` return value |
</phase_requirements>

---

## Summary

Phase 3 adds Zod schema validation at the API boundary, upgrades the health check to report per-component status, and implements graceful shutdown. All three areas have clear patterns in the existing codebase and ecosystem with no ambiguous decisions.

The existing inline validation in `src/routes/api.js` works but is scattered and inconsistent — POST routes validate body fields but PUT routes have gaps (watchlist PUT has zero validation). Zod schemas declared in a new `src/schemas/` directory replace this with a uniform, testable validation layer. Zod parse errors map to the existing `ValidationError` class so the error handler chain is unchanged.

The health endpoint at `GET /api/health` currently returns a flat `{ ok: true, live, cacheAge, dataSource }`. The upgrade adds three named component checks (`marketData`, `fileStorage`, `upstreamApi`) and changes the HTTP status to 503 when any component is in error state. `getCacheMetadata()` from Phase 2 provides the marketData component data without triggering a fetch. File storage health is a lightweight `fs.access()` probe on the data directory. Yahoo Finance reachability is optional — it should be tested with a fast HEAD request against a known stable URL and time-bounded so a slow network does not make the health check itself slow. The graceful shutdown pattern requires capturing the `http.Server` reference returned by `app.listen()` — `server.js` currently discards this return value, which is the only structural change needed.

**Primary recommendation:** Add a `src/schemas/` directory with three schema files (quotes, portfolio, watchlist); replace inline validation in `api.js` with `schema.parse()` calls that throw `ValidationError` on failure; enhance `/api/health` to check three named components; capture server reference in `server.js` and add SIGTERM/SIGINT handlers that call `server.close()` with a 10-second force-exit fallback.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| zod | ^3.25.76 (v3 stable) | Schema-based request validation | Already decided in STACK.md; zero deps, ESM-native, structured parse errors |
| node:fs/promises | built-in | `fs.access()` for fileStorage health probe | No extra dep; already used in `portfolioStore.js` |
| node:http | built-in | Capture `http.Server` for graceful shutdown | `app.listen()` returns `http.Server`; `server.close()` is the drain API |

### Version Note

`npm view zod version` returns `4.3.6` (latest tag). The latest zod v3 is `3.25.76`. STACK.md recommends `^3.24.x` — use `^3.24.0` in package.json which resolves to 3.25.76 (semver compatible). Do NOT install zod v4 — it has breaking API changes (`z.string()` min/max arguments changed; `safeParse` result shape differs) and is not yet the ecosystem default.

**Installation:**
```bash
npm install zod@^3.24.0
```

Verify installed version: `node -e "import('zod').then(m => console.log(m.z.string()._def.typeName))"`

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| zod | joi | joi has no TypeScript inference, heavier API; STACK.md already ruled it out |
| zod | express-validator | Chains inline in route handlers — scattered; zod schemas are centralized and isolated |
| fs.access() probe | Try real read | Read probe loads full file; access() only checks permissions — faster and adequate |
| server.close() | process.exit() immediate | `process.exit()` drops in-flight requests; `server.close()` drains them first |

---

## Architecture Patterns

### Recommended Project Structure Addition

```
src/
├── schemas/              # NEW: Zod schemas — one file per domain
│   ├── quotesSchema.js   # VAL-01: symbols query param schema
│   ├── portfolioSchema.js # VAL-02: create + update schemas
│   └── watchlistSchema.js # VAL-03: create + update schemas
├── routes/
│   └── api.js            # Replace inline validation with schema.parse()
└── services/
    └── marketData.js     # getCacheMetadata() already supplies health data
```

### Pattern 1: Zod Schema Declaration (ES Module, plain JS)

**What:** Declare schemas as named exports in a domain schema file. Parse in route handler; catch `ZodError` and re-throw as `ValidationError`.

**When to use:** Every route that receives user-controlled input (body or query params).

```javascript
// src/schemas/portfolioSchema.js
import { z } from 'zod';

const holdingSchema = z.object({
  ticker: z.string().min(1).max(10).toUpperCase(),
  weight: z.number().min(0).max(1),
});

export const portfolioCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  holdings: z.array(holdingSchema).min(1, 'Holdings must not be empty'),
});

export const portfolioUpdateSchema = z.object({
  name: z.string().min(1).trim().optional(),
  holdings: z.array(holdingSchema).min(1).optional(),
});
```

### Pattern 2: Route-Level Parse + ValidationError Bridge

**What:** Call `schema.parse()` inside the route handler's try/catch. On `ZodError`, throw `ValidationError` with field-level detail so the existing error handler chain works unchanged.

**When to use:** All routes using Zod schemas.

```javascript
// src/routes/api.js — portfolio POST example
import { ZodError } from 'zod';
import { portfolioCreateSchema } from '../schemas/portfolioSchema.js';

router.post('/portfolios', async (req, res, next) => {
  try {
    const parsed = portfolioCreateSchema.parse(req.body);
    const portfolio = await createPortfolio(parsed);
    res.status(201).json(portfolio);
  } catch (err) {
    if (err instanceof ZodError) {
      return next(new ValidationError(formatZodError(err)));
    }
    next(err);
  }
});
```

**Note on statusCode:** `ValidationError` extends `AppError` with `statusCode: 400`. The CONTEXT.md says "POST /api/portfolios with missing name returns 422 with field-level error details." The success criterion uses HTTP 422 — update `ValidationError` to use 422 or create a new subclass. Verify: 400 vs 422 is the difference between "malformed request" (400) and "semantically invalid" (422). For body validation failures, 422 is more precise. **Recommendation:** Keep `ValidationError` at 400 for backward compatibility with tests already using 400, OR update it to 422 — but pick one consistently. The existing `errorHandler.test.mjs` tests against 400. Change `ValidationError` statusCode to 422 and update the test, OR keep 400 and document that the success criterion is satisfied (field-level errors in body, not necessarily 422 specifically). **Decision required at plan time** — see Open Questions.

### Pattern 3: Zod Error Formatter

**What:** Convert Zod's `ZodError.issues` array into a readable string or structured object for the error response.

```javascript
// src/schemas/formatZodError.js
export function formatZodError(zodErr) {
  return zodErr.issues
    .map(issue => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
}
```

This keeps `ValidationError(message)` simple while preserving field-level context in the message string.

### Pattern 4: Quotes Symbols Query Param Schema

**What:** Parse comma-separated symbols query string into a validated array before any Yahoo Finance call.

```javascript
// src/schemas/quotesSchema.js
import { z } from 'zod';

const SYMBOL_PATTERN = /^[A-Z0-9.\-\^]{1,10}$/;

export const quotesQuerySchema = z.object({
  symbols: z
    .string()
    .transform(s => s.split(',').map(sym => sym.trim().toUpperCase()).filter(Boolean))
    .pipe(
      z.array(
        z.string().regex(SYMBOL_PATTERN, 'Invalid ticker symbol format')
      ).min(1).max(50, 'Maximum 50 symbols per request')
    )
    .optional(),
});
```

**Important:** `req.query.symbols` arrives as a string. Zod's `.transform()` + `.pipe()` handles the split-and-validate in one step. If `symbols` is absent, `optional()` makes it `undefined` — no change to existing behavior for the no-symbols path.

### Pattern 5: Component Health Check

**What:** The health endpoint checks three named components and returns 503 if any is in error state.

**Response shape:**
```json
{
  "ok": false,
  "status": "degraded",
  "components": {
    "marketData": { "status": "ok", "isLive": true, "cacheAge": 12000, "dataSource": "live" },
    "fileStorage": { "status": "ok" },
    "upstreamApi": { "status": "ok", "reachable": true, "latencyMs": 45 }
  }
}
```

**Status values:** `"ok"` | `"degraded"` | `"error"`. Overall `ok` field: `true` only when all components are `"ok"`. HTTP 200 when `ok: true`; HTTP 503 when `ok: false`.

**Implementation approach:**

```javascript
// src/routes/api.js — enhanced health endpoint
import { access } from 'fs/promises';
import { constants as fsConstants } from 'fs';

router.get('/health', async (_req, res) => {
  const checks = await Promise.allSettled([
    checkMarketData(),
    checkFileStorage(),
    checkUpstreamApi(),
  ]);

  const [marketData, fileStorage, upstreamApi] = checks.map(result =>
    result.status === 'fulfilled' ? result.value : { status: 'error', error: result.reason?.message }
  );

  const allOk = [marketData, fileStorage, upstreamApi].every(c => c.status === 'ok');

  res
    .status(allOk ? 200 : 503)
    .json({
      ok: allOk,
      status: allOk ? 'ok' : 'degraded',
      components: { marketData, fileStorage, upstreamApi },
    });
});
```

**Key detail:** `Promise.allSettled()` — NOT `Promise.all()`. One failing check must not crash the entire health endpoint. A health endpoint that returns 500 on internal error defeats its own purpose.

### Pattern 6: Graceful Shutdown

**What:** Capture the `http.Server` reference from `app.listen()`. On SIGTERM/SIGINT, call `server.close()` to stop accepting new connections, then exit after in-flight requests drain (force-exit after 10 seconds).

**Current gap in server.js:** `app.listen(config.PORT, () => ...)` — the return value is discarded. Fix:

```javascript
// server.js — capture server reference
const server = app.listen(config.PORT, () =>
  logger.info({ port: config.PORT }, 'APDS running')
);

function shutdown(signal) {
  logger.info({ signal }, 'Shutdown signal received — draining connections');
  server.close(err => {
    if (err) {
      logger.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
    logger.info('All connections drained — exiting cleanly');
    process.exit(0);
  });

  // Force-exit if drain takes longer than 10 seconds
  setTimeout(() => {
    logger.warn('Graceful shutdown timeout exceeded — forcing exit');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
```

**`setTimeout(...).unref()`:** The `.unref()` call is mandatory. Without it, the timeout holds the event loop open and Node.js will not exit even after all connections drain and `process.exit(0)` is called.

### Anti-Patterns to Avoid

- **`Promise.all()` in health checks:** One failing check rejects the whole Promise — the health endpoint itself returns 500. Use `Promise.allSettled()`.
- **`server.close()` without a force-exit fallback:** If a WebSocket or keep-alive connection never terminates, the process hangs forever. Always pair with a 10s timeout.
- **Zod `schema.safeParse()` and checking `.success` manually in every route:** Duplicates logic. Use `schema.parse()` and let the existing try/catch forward to the error handler.
- **Storing Zod schemas as inline `z.object({...})` in route files:** Coupling schema to route makes schemas untestable in isolation. Declare in `src/schemas/` files.
- **`setTimeout` for graceful shutdown without `.unref()`:** Timer keeps event loop alive after `process.exit(0)` — process appears to hang for 10s on clean shutdown.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Body shape validation | Manual `if (!name \|\| typeof name !== 'string')` chains | `zod.parse()` | Existing inline validation has 8+ places with inconsistent field names in errors; Zod produces structured field paths automatically |
| Symbol character validation | Custom regex loop | `z.string().regex(SYMBOL_PATTERN)` inside `z.array()` | Zod pipes transform + validate in one expression; manual version requires separate loops |
| Parallel health check error isolation | `try/catch` around each check | `Promise.allSettled()` | `allSettled` handles rejection isolation by design; hand-rolled try/catch in parallel async code is error-prone |
| Zod error formatting | `JSON.stringify(err.issues)` | Simple `formatZodError` helper mapping `issue.path + issue.message` | Zod's raw `issues` array is verbose and not user-facing; a 5-line formatter is all that's needed |

**Key insight:** The existing inline validation in `api.js` already handles most cases correctly — the migration to Zod is about uniformity and filling gaps (watchlist PUT, symbol format validation), not fixing broken behavior.

---

## Common Pitfalls

### Pitfall 1: Symbol Injection via Unbounded Query Param (Pitfall 8 from PITFALLS.md)

**What goes wrong:** `GET /api/quotes?symbols=AAPL,...` with 10,000+ symbols triggers a mass Yahoo Finance call, risks IP ban, and blocks the event loop.
**Why it happens:** Current code does `req.query.symbols.split(',')` with no length cap.
**How to avoid:** Apply `quotesQuerySchema.parse(req.query)` before calling `getQuotesForSymbols()`. Return 400 if count exceeds 50.
**Warning signs:** Request log shows very long `symbols` query string; Yahoo Finance returning 429s.

### Pitfall 2: ValidationError Status Code 400 vs 422 Mismatch

**What goes wrong:** The phase success criterion says "POST /api/portfolios with missing name returns 422 with field-level error details." The existing `ValidationError` class uses `statusCode: 400`. Tests in `errorHandler.test.mjs` assert on 400.
**Why it happens:** 400 vs 422 is a style choice: 400 = malformed request, 422 = semantically invalid but well-formed. Both are acceptable; the existing test suite uses 400.
**How to avoid:** Make a deliberate choice at plan time (see Open Questions). If updating to 422, update `errorHandler.test.mjs` assertion simultaneously.
**Warning signs:** Health check E2E test expecting 422 while handler returns 400.

### Pitfall 3: `Promise.all()` in Health Check Crashes the Endpoint

**What goes wrong:** Using `Promise.all([checkMarketData(), checkFileStorage(), checkUpstreamApi()])` — if `checkUpstreamApi()` rejects, the whole health check returns 500, making it useless during partial degradation.
**Why it happens:** `Promise.all()` is the default parallel-async pattern; `Promise.allSettled()` is less commonly known.
**How to avoid:** Always `Promise.allSettled()` for health checks where individual component failure is the expected input.
**Warning signs:** Health endpoint returns 500 instead of 503 when Yahoo Finance is unreachable.

### Pitfall 4: Missing `.unref()` on Shutdown Timeout

**What goes wrong:** `setTimeout(() => process.exit(1), 10_000)` without `.unref()` — even after `server.close()` resolves successfully and `process.exit(0)` runs, Node.js keeps the process alive for the full 10-second timeout.
**Why it happens:** Node.js event loop stays alive as long as any timer is pending. `.unref()` removes the timer from the event loop's reference count.
**How to avoid:** Always `setTimeout(...).unref()` on force-exit timers.
**Warning signs:** Clean shutdown logs show "exiting cleanly" but process takes 10 seconds to actually exit.

### Pitfall 5: Watchlist PUT Has Zero Validation (Pitfall 13 from PITFALLS.md)

**What goes wrong:** `PUT /api/watchlists/:id` currently passes `name` and `symbols` directly to `updateWatchlist()` with no route-level validation. Zod migration must cover this endpoint too — it's easy to miss since POST already has validation.
**Why it happens:** PUT handler was added without mirroring POST's validation pattern.
**How to avoid:** Apply `watchlistUpdateSchema.parse(req.body)` in the PUT handler as part of this phase.
**Warning signs:** Watchlist update with invalid symbols array succeeds silently.

### Pitfall 6: Yahoo Finance Reachability Check Too Slow

**What goes wrong:** Health check probes Yahoo Finance with a real quote fetch — takes 200-2000ms. Health endpoint used by load balancers must respond in < 200ms.
**Why it happens:** Using `getQuotes()` or `yf.quote()` directly for the upstream check.
**How to avoid:** Use a lightweight HEAD request to a stable Yahoo Finance URL (e.g., `https://finance.yahoo.com`) with a 2-second timeout via `AbortController`. If timeout exceeded, mark status as `"degraded"` not `"error"`.
**Warning signs:** Health endpoint takes > 500ms to respond; load balancer considers server unhealthy.

---

## Code Examples

### Zod v3 ESM Import

```javascript
// Source: npm registry — zod 3.25.76 is latest v3, installed via ^3.24.0
import { z, ZodError } from 'zod';
```

### Quotes Schema with Transform + Pipe

```javascript
// src/schemas/quotesSchema.js
import { z } from 'zod';

const SYMBOL_PATTERN = /^[A-Z0-9.\-\^]{1,10}$/;

export const quotesQuerySchema = z.object({
  symbols: z
    .string()
    .transform(s => s.split(',').map(sym => sym.trim().toUpperCase()).filter(Boolean))
    .pipe(
      z.array(z.string().regex(SYMBOL_PATTERN, 'Invalid symbol format'))
        .min(1)
        .max(50, 'Maximum 50 symbols per request')
    )
    .optional(),
});
```

### Portfolio Create Schema

```javascript
// src/schemas/portfolioSchema.js
import { z } from 'zod';

const holdingSchema = z.object({
  ticker: z.string().min(1).max(10),
  weight: z.number().min(0).max(1),
  drawdownBeta: z.number().optional(),
  hedgeEfficiency: z.number().min(0).max(1).optional(),
  name: z.string().optional(),
});

export const portfolioCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  holdings: z.array(holdingSchema).min(1, 'Holdings must not be empty'),
});

export const portfolioUpdateSchema = portfolioCreateSchema.partial();
```

**Note:** Weight sum check (must equal 1.0 ± 0.01) is a business rule already in `createPortfolio()` and `updatePortfolio()` service functions. Do NOT duplicate it in Zod schema — Zod handles field shape/range, service handles cross-field invariants.

### Watchlist Schema

```javascript
// src/schemas/watchlistSchema.js
import { z } from 'zod';

const SYMBOL_PATTERN = /^[A-Z0-9.\-\^]{1,10}$/;
const symbolSchema = z.string().regex(SYMBOL_PATTERN, 'Invalid symbol format').toUpperCase();

export const watchlistCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  symbols: z.array(symbolSchema).min(1, 'Symbols must not be empty'),
});

export const watchlistUpdateSchema = watchlistCreateSchema.partial();
```

### ZodError to ValidationError Bridge

```javascript
// In any route handler
import { ZodError } from 'zod';
import { ValidationError } from '../errors/AppError.js';

function parseOrThrow(schema, data) {
  try {
    return schema.parse(data);
  } catch (err) {
    if (err instanceof ZodError) {
      const msg = err.issues.map(i => `${i.path.join('.') || 'value'}: ${i.message}`).join('; ');
      throw new ValidationError(msg);
    }
    throw err;
  }
}
```

### File Storage Health Check

```javascript
import { access } from 'fs/promises';
import { constants as fsConstants } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

async function checkFileStorage() {
  try {
    await access(DATA_DIR, fsConstants.R_OK | fsConstants.W_OK);
    return { status: 'ok' };
  } catch {
    return { status: 'error', error: 'Data directory not accessible' };
  }
}
```

### Upstream API Health Check (time-bounded)

```javascript
async function checkUpstreamApi() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    const start = Date.now();
    const res = await fetch('https://finance.yahoo.com', {
      method: 'HEAD',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return { status: res.ok ? 'ok' : 'degraded', latencyMs: Date.now() - start };
  } catch {
    clearTimeout(timeout);
    return { status: 'degraded', reachable: false };
  }
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Inline `if (!name \|\| typeof name !== 'string')` | Zod schema `z.string().min(1)` | This phase | Centralized, testable, consistent field paths in errors |
| `app.listen(...)` return discarded | `const server = app.listen(...)` | This phase | Enables `server.close()` for graceful drain |
| Flat `{ ok: true, live, cacheAge }` health response | Component-level `{ ok, status, components: { marketData, fileStorage, upstreamApi } }` | This phase | Load balancers can differentiate degraded vs fully down |

**Deprecated/outdated in THIS codebase:**
- Inline manual body validation in POST `/portfolios` and POST `/watchlists` — replaced by Zod schemas
- PUT `/watchlists/:id` zero validation — filled by Zod schema in this phase

---

## Open Questions

1. **HTTP 422 vs 400 for validation errors**
   - What we know: Current `ValidationError` uses 400. Phase success criterion says "422 with field-level error details." `errorHandler.test.mjs` asserts on 400.
   - What's unclear: Whether "422" in the success criterion is a hard requirement or an example. Both are semantically correct for different error categories (400 = malformed; 422 = well-formed but semantically invalid body).
   - Recommendation: Update `ValidationError` to use 422 and update `errorHandler.test.mjs` to match. This makes the test suite and the success criterion consistent. Flag in the plan as a two-file change (AppError.js + errorHandler.test.mjs).

2. **upstreamApi health check: degraded vs error distinction**
   - What we know: Network unreachability is transient; a HEAD request to Yahoo Finance may fail due to firewall, rate limit, or DNS in some environments.
   - What's unclear: Should unreachable upstream mark health as `"error"` (return 503) or `"degraded"` (still 503 but different label)?
   - Recommendation: Use `"degraded"` for upstream API issues. The dashboard can still serve cached data when Yahoo Finance is unreachable — it is not a total service failure. Mark `"error"` only for `fileStorage` failures (the app cannot function without file I/O).

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | All features | Yes | v22.22.2 | — |
| zod | VAL-01, VAL-02, VAL-03 | No (not in package.json) | Not installed | None — must install |
| node:fs/promises | OBS-01 fileStorage check | Yes | built-in (Node 18+) | — |
| node:http | OBS-02 graceful shutdown | Yes | built-in | — |
| fetch (global) | OBS-01 upstreamApi check | Yes | built-in (Node 18+) | — |

**Missing dependencies with no fallback:**
- `zod` — must install: `npm install zod@^3.24.0`

**Missing dependencies with fallback:**
- None.

---

## Sources

### Primary (HIGH confidence)
- npm registry `npm view zod@3 dist-tags` — confirmed zod v3 latest is 3.25.76, v4 is 4.3.6
- `npm view zod version` — latest tag is 4.3.6, not v3
- `node --version` on target machine — v22.22.2 (global fetch built-in)
- `.planning/research/STACK.md` — zod 3.24.x recommendation with rationale
- `src/routes/api.js` (direct inspection) — existing validation patterns, watchlist PUT gap confirmed
- `src/errors/AppError.js` (direct inspection) — ValidationError class at 400
- `src/services/marketData.js` (direct inspection) — `getCacheMetadata()` confirmed available
- `server.js` (direct inspection) — `app.listen()` return value confirmed discarded

### Secondary (MEDIUM confidence)
- `.planning/research/PITFALLS.md` — Pitfall 8 (symbol injection), Pitfall 13 (watchlist PUT gap), confirmed by code inspection
- `.planning/research/FEATURES.md` — health check component spec, graceful shutdown spec

### Tertiary (LOW confidence)
- None — all key claims are verified against direct code inspection or the npm registry.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — zod v3 confirmed on npm registry; built-ins confirmed available on v22
- Architecture patterns: HIGH — verified against existing code structure and Zod v3 official API
- Pitfalls: HIGH — Pitfalls 8 and 13 verified by direct inspection of `api.js`; async patterns verified against Node.js docs

**Research date:** 2026-04-14
**Valid until:** 2026-07-14 (zod v3 stable; Node.js built-in APIs stable)
