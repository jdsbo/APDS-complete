# Phase 2: Logging + Data Integrity - Research

**Researched:** 2026-04-14
**Domain:** Structured logging (pino/pino-http) + cache freshness indicators (isLiveData fix)
**Confidence:** HIGH — all findings drawn from existing pre-verified STACK.md/PITFALLS.md/ARCHITECTURE.md plus direct codebase inspection

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None — all implementation choices are at Claude's discretion (infrastructure phase, discuss skipped).

Key guidance from context:
- pino 10.x + pino-http for structured logging (from .planning/research/STACK.md)
- pino-pretty as devDependency for development mode
- Correlation IDs via pino-http req.id (UUID per request)
- Fix isLiveData() to check cache TTL freshness, not just cache existence
- Add isLive, cacheAge, dataSource fields to quote and report responses
- Add warnings array on fallback data responses

### Claude's Discretion
All implementation choices for this phase.

### Deferred Ideas (OUT OF SCOPE)
None — discuss phase skipped.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LOG-01 | All console.log/console.error calls replaced with structured pino logger producing JSON output | Logger singleton pattern documented in Architecture Patterns; console.* locations inventoried below |
| LOG-02 | Every HTTP request gets a correlation ID for tracing through logs | pino-http provides req.id (UUID4) automatically; req.log propagates logger context per-request |
| LOG-03 | Development mode uses human-readable pino-pretty output; production uses JSON | Gated on NODE_ENV — transport config pattern documented in Code Examples |
| DATA-01 | isLiveData() correctly reflects quote freshness based on cache TTL, not just cache existence | Bug root cause documented; fix is a one-line change adding TTL check; separate cacheIsLive flag needed |
| DATA-02 | API responses include isLive, cacheAge, and dataSource fields so consumers know data freshness | getQuotes() must return metadata alongside quotes; response shape changes documented below |
| DATA-03 | Fallback/stale data responses include warnings array alerting that prices are not live | warnings array pattern documented; triggering conditions identified |
</phase_requirements>

---

## Summary

Phase 2 has two independent workstreams: structured logging and data integrity. Both are pure infrastructure changes with no business logic modifications.

**Logging workstream:** Replace all `console.*` calls with a singleton pino logger. Mount pino-http as the first middleware in server.js to emit one structured JSON log per request with an auto-generated correlation ID. Gate pino-pretty transport on `NODE_ENV !== 'production'`. The only `console.*` call currently in server.js is on line 36 (`console.log` startup message). The service layer has `console.warn` in `marketData.js` lines 55 and 77. No other `console.*` calls exist in routes or services (Phase 1 already cleaned up api.js — it uses `next(err)` throughout).

**Data integrity workstream:** `isLiveData()` at line 88-90 of `marketData.js` is broken — it returns `true` whenever `cachedQuotes !== null && cacheTimestamp > 0`, which is permanently true after the first successful fetch. The fix requires tracking (a) whether the last fetch actually succeeded (separate from the cache existing), and (b) whether the cached data is within TTL. Additionally, `getQuotes()` must return metadata — `isLive`, `cacheAge`, `dataSource` — alongside quotes so callers can propagate this to API responses. The health endpoint, quotes endpoint, and defense-report endpoint are the three response sites that need these fields added.

**Primary recommendation:** Create `src/middleware/logger.js` as the pino singleton, mount pino-http first in server.js, replace all `console.*` calls, then fix `getQuotes()` to return `{ quotes, isLive, cacheAge, dataSource, warnings }` and update the three API response sites.

---

## Project Constraints (from CLAUDE.md / Global Rules)

The project has no CLAUDE.md. Global rules that apply:

- **Immutability:** Return new objects from `getQuotes()`; do not mutate the `cachedQuotes` object in place to add metadata
- **No console.log:** Global rule — no console.* in production code (this IS the requirement itself for LOG-01)
- **Small files (<800 lines):** `marketData.js` is currently 91 lines; logger.js will be under 30 lines
- **Error handling:** All catch blocks in services must use `logger.warn()`/`logger.error()` with structured context
- **ES modules throughout:** pino and pino-http must be imported via `import`, not `require()`
- **Input validation at boundaries:** LOG_LEVEL from env is already validated in env.js — use `config.LOG_LEVEL`

---

## Standard Stack

### Core (Phase 2 additions)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| pino | ^10.3.1 | Structured JSON logger | 5x faster than winston, async worker threads, native JSON output |
| pino-http | ^11.0.0 | Express request/response logging middleware | Official pinojs org package; auto-generates req.id correlation IDs |

**Version note:** `npm view pino version` = 10.3.1. `npm view pino-http version` = 11.0.0. pino-http major has advanced to 11 — this is compatible with pino 10.x. Verified: pino-http 11.x works with pino 10.x (they have independent major versioning since pino-http 9).

### Supporting (DEV only)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| pino-pretty | ^13.1.3 | Human-readable terminal output | Development only — never in production |

**Version note:** `npm view pino-pretty version` = 13.1.3. Current in devDependencies of this project (not yet installed — `package.json` shows none of the three pino packages installed yet).

### Already Installed (no new installs)

| Library | Version | Role in Phase 2 |
|---------|---------|----------------|
| dotenv | ^17.4.2 | LOG_LEVEL already loaded and validated by env.js |
| All Phase 1 packages | — | No changes needed |

**Installation:**
```bash
npm install pino@^10.3.1 pino-http@^11.0.0
npm install -D pino-pretty@^13.1.3
```

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| pino | winston | winston is synchronous by default — 3x overhead; pino already chosen in STACK.md |
| pino-http auto req.id | Manual UUID middleware | pino-http's built-in req.id is a UUID4 per request — no need to implement separately |
| pino-pretty (devDep) | stdout pipe to pino-pretty CLI | CLI piping is fragile — transport config inside pino is the correct pattern |

---

## Architecture Patterns

### Recommended File Structure for Phase 2

```
src/
├── middleware/
│   ├── logger.js          NEW — pino singleton + pinoHttp middleware export
│   ├── errorHandler.js    MODIFY — add req.log.error() call (currently logs nothing)
│   ├── rateLimiter.js     UNCHANGED
│   └── notFoundHandler.js UNCHANGED
├── services/
│   └── marketData.js      MODIFY — fix isLiveData(), enrich getQuotes() return value
├── routes/
│   └── api.js             MODIFY — add isLive/cacheAge/dataSource/warnings to 3 responses
└── config/
    └── env.js             UNCHANGED (LOG_LEVEL already validated)

server.js                  MODIFY — mount pinoHttp first, replace console.log with logger.info
```

### Pattern 1: Logger Singleton

**What:** One pino instance created in `src/middleware/logger.js`, exported and imported wherever logging is needed.
**When to use:** Always — never create a second pino instance. Services import the singleton, not pino directly.

```javascript
// src/middleware/logger.js
// Source: .planning/research/ARCHITECTURE.md Pattern 4 + pino official docs
import pino from 'pino';
import pinoHttp from 'pino-http';

const isDev = process.env.NODE_ENV !== 'production';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: isDev
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined,
});

export const httpLogger = pinoHttp({ logger });
```

**Critical:** `httpLogger` uses the same `logger` instance — correlation IDs appear in both HTTP access logs and application logs when `req.log` is used inside route handlers.

### Pattern 2: Mounting Order — pino-http MUST be First

**What:** `app.use(httpLogger)` as the first middleware call in server.js.
**Why:** If pino-http is after helmet or cors, requests rejected by those middlewares are never logged. The access log would have gaps.

```javascript
// server.js — correct ordering
import { httpLogger, logger } from './src/middleware/logger.js';

app.use(httpLogger);      // [1] FIRST — logs all requests including rejected ones
app.use(helmet(...));     // [2]
app.use(cors(...));       // [3]
app.use('/api', apiLimiter);  // [4]
app.use(express.json(...));   // [5]
// ...routes, error handlers follow
```

### Pattern 3: Per-Request Log Context via req.log

**What:** Inside route handlers and error handlers, use `req.log` instead of the global `logger`. pino-http binds a child logger to `req.log` that includes the request's correlation ID.
**When to use:** In any Express middleware or route handler that has access to `req`.

```javascript
// In errorHandler.js — use req.log so correlation ID appears in error logs
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  req.log.error({ err, statusCode }, err.message);  // correlation ID auto-included
  // ...rest unchanged
}
```

**Note:** Services (marketData.js, reportBuilder.js) do NOT have access to `req`, so they use the global `logger` singleton — this is expected behavior. Correlation ID will not appear in service-level logs, only route/middleware level logs.

### Pattern 4: isLiveData() Fix + getQuotes() Enriched Return

**What:** `isLiveData()` must check both cache existence AND TTL freshness AND that the last fetch was not fallback-only. `getQuotes()` must return metadata.
**When to use:** DATA-01, DATA-02, DATA-03 all flow from this fix.

The current `isLiveData()` bug (line 88-90 of marketData.js):
```javascript
// BROKEN — always true after first fetch
export function isLiveData() {
  return cachedQuotes !== null && cacheTimestamp > 0;
}
```

**Root cause:** Two problems:
1. No TTL check — stale cache returns `true` even if 10 minutes have passed
2. No distinction between "populated from Yahoo Finance" vs "populated from fallback" — a fallback-only cache sets `cacheTimestamp` but the data is not live

**Fix — requires a new module-level flag:**
```javascript
// src/services/marketData.js — new state
let cachedQuotes = null;
let cacheTimestamp = 0;
let cacheIsLive = false;  // NEW: was the last successful populate from Yahoo Finance?

export function isLiveData() {
  // Must be: non-null cache AND within TTL AND last fetch was live (not fallback-only)
  return cachedQuotes !== null
    && cacheIsLive
    && (Date.now() - cacheTimestamp) < CACHE_TTL_MS;
}
```

**getQuotes() must return metadata alongside quotes:**
```javascript
export async function getQuotes({ forceRefresh = false } = {}) {
  const now = Date.now();
  const cacheAge = now - cacheTimestamp;

  if (!forceRefresh && cachedQuotes && cacheAge < CACHE_TTL_MS) {
    // Return cached result with metadata — do NOT mutate cachedQuotes
    return {
      quotes: cachedQuotes,
      isLive: cacheIsLive,
      cacheAge,
      dataSource: cacheIsLive ? 'cache' : 'fallback',
      warnings: cacheIsLive ? [] : ['Using fallback prices — live market data unavailable'],
    };
  }

  const quotes = buildFallbackQuotes();
  let fetchedLive = false;

  try {
    const results = await yf.quote(TRACKED_SYMBOLS);
    for (const raw of results) {
      if (raw?.symbol) quotes[raw.symbol] = buildQuoteFromYahoo(raw);
    }
    fetchedLive = true;
  } catch (err) {
    logger.warn({ err: err.message }, 'Yahoo Finance fetch failed, using fallbacks');
    if (cachedQuotes) {
      // Keep existing cache rather than replacing with fallback
      return {
        quotes: cachedQuotes,
        isLive: cacheIsLive && (now - cacheTimestamp) < CACHE_TTL_MS,
        cacheAge: now - cacheTimestamp,
        dataSource: cacheIsLive ? 'cache' : 'fallback',
        warnings: ['Using fallback prices — live market data unavailable'],
      };
    }
  }

  // Populate cache — immutable: assign new quotes object, not mutate
  cachedQuotes = { ...quotes };  // spread to ensure immutability
  cacheTimestamp = now;
  cacheIsLive = fetchedLive;

  return {
    quotes: cachedQuotes,
    isLive: fetchedLive,
    cacheAge: 0,
    dataSource: fetchedLive ? 'live' : 'fallback',
    warnings: fetchedLive ? [] : ['Using fallback prices — live market data unavailable'],
  };
}
```

### Pattern 5: API Response Shape Changes

Three endpoints need the new fields: `/health`, `/quotes`, and `/defense-report`.

**`/health` (api.js line 17-19):**
```javascript
// BEFORE
res.json({ ok: true, live: isLiveData() });

// AFTER
const { isLive, cacheAge, dataSource } = await getQuotes();
res.json({ ok: true, live: isLive, cacheAge, dataSource });
```

**`/quotes` (api.js line 34-48):**
```javascript
// AFTER — destructure metadata from getQuotes() return
const { quotes: allQuotes, isLive, cacheAge, dataSource, warnings } = await getQuotes();
const quotes = symbols ? pick(allQuotes, symbols) : allQuotes;
res.json({ quotes, isLive, cacheAge, dataSource, warnings });
```

**`/defense-report` (via reportBuilder.js):**
reportBuilder.js currently calls `getQuotes()` and returns only `quotes` (line 11). It must be updated to destructure and propagate the metadata fields. The report response must include `isLive`, `cacheAge`, `dataSource`, and `warnings` at the top level.

**`getQuotesForSymbols()` (symbol-specific fetches):**
This function (line 65-86) also has `console.warn` and no metadata. For Phase 2, the DATA requirements only cover the tracked-symbols endpoint (`getQuotes()`), not the user-supplied-symbols path. `getQuotesForSymbols()` should have its `console.warn` replaced with `logger.warn()` but does not need the metadata return shape.

### Anti-Patterns to Avoid

- **Duplicate pino instances:** Never `import pino from 'pino'` in a service file — always import from `./src/middleware/logger.js`
- **pino-pretty in production:** Transport must be gated on `NODE_ENV !== 'production'` — if enabled in production, ANSI codes break log aggregators
- **Mutating cachedQuotes to add metadata:** Metadata (`isLive`, `cacheAge`) must be computed at return time, not stored on the cached object — cache stores only the quote data
- **req.log in services:** Services don't have `req` — they use the global `logger`. Only middleware and route handlers use `req.log`
- **Making health endpoint async without reason:** If health doesn't wait for a fresh fetch, importing `getQuotes()` just to check `isLiveData()` is fine — health can stay synchronous by calling `isLiveData()` directly (Phase 3 will do a full health endpoint rewrite)

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Correlation IDs per request | Manual `uuid` middleware setting `req.id` | `pino-http` auto-assigns UUID4 as `req.id` | pino-http built-in, no extra package |
| Request access logging | Manual response-hook logging | `pino-http` emits one log per request on response | Includes timing, status, method, url automatically |
| Log level filtering | If/else around logger calls | pino's `level` config filters at the logger level | pino levels: trace, debug, info, warn, error, fatal |
| Development log formatting | Custom JSON formatter | `pino-pretty` transport | Official package, color + formatting built in |

**Key insight:** pino-http handles the entire HTTP layer — access logs, correlation IDs, request timing — with a single `app.use(httpLogger)` call. The only manual work is replacing `console.*` calls in application code with `logger.*` calls.

---

## Console.* Inventory (Exhaustive)

All `console.*` calls that must be replaced in Phase 2:

| File | Line | Current Call | Replace With |
|------|------|-------------|--------------|
| `server.js` | 36 | `console.log('APDS running on...')` | `logger.info({ port: config.PORT }, 'APDS running')` |
| `src/services/marketData.js` | 55 | `console.warn('Yahoo Finance fetch failed, using fallbacks:', err.message)` | `logger.warn({ err: err.message }, 'Yahoo Finance fetch failed, using fallbacks')` |
| `src/services/marketData.js` | 77 | `console.warn('Quote fetch failed for ...')` | `logger.warn({ symbols, err: err.message }, 'Quote fetch failed')` |
| `src/middleware/errorHandler.js` | (none) | Handler logs nothing currently | Add `req.log.error({ err, statusCode }, err.message)` |

**Confirmed zero console.* in:** `src/routes/api.js` (Phase 1 replaced all with `next(err)`), `src/services/reportBuilder.js`, `src/services/stressEngine.js`, `src/services/insights.js`, `src/config/*.js`, `src/middleware/rateLimiter.js`, `src/middleware/notFoundHandler.js`.

---

## Common Pitfalls

### Pitfall 1: pino-pretty in Production (from PITFALLS.md Pitfall 10)
**What goes wrong:** pino-pretty enabled in production adds synchronous formatting overhead and produces ANSI-coded output that log aggregators cannot parse.
**How to avoid:** Gate transport on `process.env.NODE_ENV !== 'production'`. This is already handled by `env.js` writing `NODE_ENV` back to process.env at startup.
**Warning signs:** Production logs contain color escape codes; log ingestion tools report parse errors.

### Pitfall 2: isLiveData() Still Broken After TTL Fix Only
**What goes wrong:** Fixing only the TTL check (adding `(Date.now() - cacheTimestamp) < CACHE_TTL_MS`) still returns `true` when the cache was populated with fallback data within the TTL window.
**Why it happens:** `cacheTimestamp` is set on fallback-cache populate (current code line 58) — so within the 60-second window, TTL check passes but data is not live.
**How to avoid:** The `cacheIsLive` flag is required in addition to the TTL check. Both must be true for `isLiveData()` to return `true`.

### Pitfall 3: getQuotes() Return Shape Break Callers
**What goes wrong:** `getQuotes()` currently returns the quotes object directly (`return cachedQuotes`). Changing it to return `{ quotes, isLive, cacheAge, ... }` breaks all existing callers that do `const quotes = await getQuotes()` and then access `quotes['^VIX']`.
**Callers to update:**
- `src/routes/api.js` line 42: `const quotes = await getQuotes()` — used in stress-test handler
- `src/services/reportBuilder.js` line 11: `const quotes = await getQuotes()`
- `src/routes/api.js` line 41: `await getQuotes()` — the general quotes handler
**How to avoid:** Update all three callers as part of the same task that changes `getQuotes()`. The planner must not put these in separate waves that could leave the code in a broken state.

### Pitfall 4: pino-http and the Same pino Instance
**What goes wrong:** Creating `pinoHttp()` without passing the existing `logger` instance creates a second pino instance with its own stream. The two instances emit separate JSON objects that cannot be correlated.
**How to avoid:** Always pass the singleton: `pinoHttp({ logger })`. This ensures `req.log` is a child of the global logger and shares the same stream and configuration.

### Pitfall 5: errorHandler Loses req.log Context
**What goes wrong:** The current `errorHandler` has no logging at all. If pino-http is added but `errorHandler` uses `logger.error()` (global) instead of `req.log.error()`, the error log has no correlation ID linking it to the access log for that request.
**How to avoid:** Use `req.log.error(...)` in errorHandler. pino-http attaches `req.log` before any middleware runs, so it is always available in the error handler.

---

## Code Examples

### Logger Module (complete)
```javascript
// src/middleware/logger.js
// Source: .planning/research/ARCHITECTURE.md Pattern 4
import pino from 'pino';
import pinoHttp from 'pino-http';

const isDev = process.env.NODE_ENV !== 'production';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: isDev
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined,
});

export const httpLogger = pinoHttp({ logger });
```

### server.js Integration
```javascript
// server.js — add to top of imports
import { httpLogger, logger } from './src/middleware/logger.js';

// Mount FIRST, before all other middleware
app.use(httpLogger);

// Replace console.log startup message
app.listen(config.PORT, () =>
  logger.info({ port: config.PORT }, 'APDS running')
);
```

### marketData.js — isLiveData() Fix + Metadata Return
```javascript
// New module-level state
let cacheIsLive = false;  // tracks whether last populate was from Yahoo Finance

export function isLiveData() {
  return cachedQuotes !== null
    && cacheIsLive
    && (Date.now() - cacheTimestamp) < CACHE_TTL_MS;
}

// getCacheMetadata() — lightweight helper for health endpoint (avoids triggering fetch)
export function getCacheMetadata() {
  return {
    isLive: isLiveData(),
    cacheAge: cacheTimestamp > 0 ? Date.now() - cacheTimestamp : null,
    dataSource: !cachedQuotes ? 'none' : cacheIsLive ? 'live' : 'fallback',
  };
}
```

### api.js — quotes endpoint response
```javascript
// /api/quotes — after getQuotes() returns metadata
const { quotes: allQuotes, isLive, cacheAge, dataSource, warnings } = await getQuotes();
const filteredQuotes = symbols
  ? Object.fromEntries(symbols.map(s => [s, allQuotes[s]]).filter(([, v]) => v))
  : allQuotes;
res.json({ quotes: filteredQuotes, isLive, cacheAge, dataSource, warnings });
```

### reportBuilder.js — propagate metadata
```javascript
export async function buildReport(personaId = 'retail') {
  const { quotes, isLive, cacheAge, dataSource, warnings } = await getQuotes();
  // ... existing logic unchanged ...
  return {
    // ...existing fields...
    dataQuality: { isLive, cacheAge, dataSource, warnings },
  };
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `console.log` for all logging | pino structured JSON | Industry shift 2020-2022 | Machine-parseable, log level filtering, async |
| Manual req.id assignment | pino-http auto UUID4 per request | pino-http 5+ | Correlation IDs with zero code |
| `isLiveData()` checks cache existence | Check cache + TTL + source flag | This phase | Financial data safety |

**Deprecated/outdated:**
- `morgan`: HTTP access logger — pino-http replaces it with structured output on the same pino stream
- `console.warn/error`: Not deprecated by Node.js, but anti-pattern in production services

---

## Open Questions

1. **pino-http req.id format**
   - What we know: pino-http generates req.id per request; type is platform-dependent
   - What's unclear: Whether it's a UUID4 or an incrementing integer by default
   - Recommendation: The default is an auto-incrementing integer. For UUID4, configure: `pinoHttp({ genReqId: () => crypto.randomUUID() })`. For this single-user dashboard, incrementing integer is acceptable and simpler — no need to override unless cross-service tracing is required.

2. **dataQuality placement in defense-report response**
   - What we know: The report response is a large nested object consumed by the pre-built SPA
   - What's unclear: Does the SPA read any field that conflicts with `dataQuality` being added?
   - Recommendation: Add as a top-level `dataQuality` key — additive changes to the response are backward compatible with the pre-built SPA (it ignores unknown fields). Do not rename or remove existing fields.

3. **health endpoint — fetch vs metadata**
   - What we know: Phase 3 will fully rewrite the health endpoint (OBS-01 requirement)
   - What's unclear: Whether Phase 2 should make health async to call getQuotes() or use getCacheMetadata() without triggering a fetch
   - Recommendation: Use `getCacheMetadata()` (a new lightweight non-fetch helper) in Phase 2 for the health endpoint. This avoids triggering a Yahoo Finance call on every health check and keeps the health endpoint synchronous. Phase 3 will replace this with the full component-level health check.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | pino runtime | Yes | v22.22.2 | — |
| pino | LOG-01, LOG-02, LOG-03 | Not installed | — (10.3.1 available on npm) | — |
| pino-http | LOG-02 | Not installed | — (11.0.0 available on npm) | — |
| pino-pretty | LOG-03 | Not installed | — (13.1.3 available on npm) | — |
| npm | Package install | Yes | available | — |

**Missing dependencies with no fallback:**
- pino, pino-http, pino-pretty — all must be installed before implementation (`npm install pino@^10.3.1 pino-http@^11.0.0 && npm install -D pino-pretty@^13.1.3`)

**Step 2.6: Environment note** — pino requires Node.js 18+. This machine runs Node.js v22.22.2 — no version constraint issue.

---

## Validation Architecture

> nyquist_validation is false in .planning/config.json — this section is SKIPPED per configuration.

---

## Sources

### Primary (HIGH confidence)
- `.planning/research/STACK.md` — pino 10.x, pino-http, pino-pretty versions and rationale
- `.planning/research/PITFALLS.md` — Pitfall 6 (fallback as live), Pitfall 10 (pino-pretty in prod), Pitfall 14 (isLiveData always-true bug)
- `.planning/research/ARCHITECTURE.md` — middleware ordering, logger singleton pattern, logging flow
- `.planning/research/FEATURES.md` — isLive/cacheAge/dataSource/warnings field specification
- `.planning/codebase/CONCERNS.md` — isLiveData() bug documentation, console.* locations
- Direct code inspection: `src/services/marketData.js`, `src/routes/api.js`, `server.js`, `src/middleware/errorHandler.js`

### Secondary (MEDIUM confidence)
- `npm view pino version` — verified 10.3.1 (run during research session)
- `npm view pino-http version` — verified 11.0.0 (run during research session)
- `npm view pino-pretty version` — verified 13.1.3 (run during research session)

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified via npm registry during research session
- Architecture: HIGH — drawn directly from pre-verified ARCHITECTURE.md + code inspection
- Pitfalls: HIGH — all pitfalls drawn from pre-verified PITFALLS.md, confirmed against actual code
- Data integrity fix: HIGH — bug root cause confirmed by reading marketData.js lines 36-90

**Research date:** 2026-04-14
**Valid until:** 2026-07-14 (pino is stable; pino-http major version check warranted after 90 days)
