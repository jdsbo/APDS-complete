# Phase 1: Foundation + Security - Context

**Gathered:** 2026-04-14
**Status:** Ready for planning
**Mode:** Auto-generated (--auto flag)

<domain>
## Phase Boundary

This phase establishes the error handling foundation and security middleware layer. It delivers: custom error classes replacing string-matched status codes, environment config validation at startup, helmet security headers, restricted CORS, and rate limiting. No service logic changes beyond adopting typed error throws.

</domain>

<decisions>
## Implementation Decisions

### Error Response Shape
- **D-01:** Error responses use consistent JSON shape: `{ status: number, message: string, code: string }` — never HTML stack traces
- **D-02:** AppError base class with subclasses: NotFoundError (404), ValidationError (400/422), UpstreamError (502)
- **D-03:** Stack traces stripped from responses when NODE_ENV is production; included in development for debugging
- **D-04:** Single global error handler middleware (4-arg signature) mounted as the LAST middleware in server.js

### Helmet CSP Strategy
- **D-05:** Start with `contentSecurityPolicy: false` in Helmet config — the pre-built SPA in `public/` may use inline scripts that default CSP blocks
- **D-06:** All other Helmet defaults enabled (X-Frame-Options, X-Content-Type-Options, HSTS, etc.)
- **D-07:** CSP tightening deferred to after SPA inspection confirms what directives are safe

### Rate Limit Sizing
- **D-08:** Global API rate limit: 500 requests per 15 minutes (sized for dashboard polling 5 endpoints every 60s)
- **D-09:** Quotes endpoint rate limit: 30 requests per minute (protects Yahoo Finance upstream)
- **D-10:** In-memory store (MemoryStore) — single-process single-user dashboard, no Redis needed
- **D-11:** Use `app.set('trust proxy', 1)` (hop count) NOT `true` (boolean) to prevent IP spoofing bypass

### CORS Origin Policy
- **D-12:** CORS origins from ALLOWED_ORIGINS environment variable, defaulting to `http://localhost:5000`
- **D-13:** Allow null origin for same-origin requests from the served SPA

### Environment Config
- **D-14:** Validate at startup: PORT (number, default 5000), ALLOWED_ORIGINS (comma-separated, default localhost), NODE_ENV (string, default development), LOG_LEVEL (string, default info)
- **D-15:** Fail fast with descriptive error message if validation fails — server must not bind to port with invalid config

### Claude's Discretion
- Error code naming convention (e.g., ERR_NOT_FOUND vs NOT_FOUND)
- Exact helmet option configuration beyond CSP
- Rate limit response headers (standard Retry-After is expected)
- JSON body size limit value (research suggests 10kb for express.json)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Security Middleware
- `.planning/research/STACK.md` — Recommended libraries with versions (helmet 8.x, express-rate-limit 8.x)
- `.planning/research/ARCHITECTURE.md` — Middleware ordering constraints (helmet → CORS → rate limit → body parser → routes → error handler)
- `.planning/research/PITFALLS.md` — 14 specific pitfalls including CSP/SPA breakage and trust proxy spoofing

### Existing Codebase
- `.planning/codebase/CONCERNS.md` — Documented security issues (open CORS, missing headers, no rate limiting)
- `.planning/codebase/ARCHITECTURE.md` — Current layered architecture and error handling patterns
- `.planning/codebase/CONVENTIONS.md` — Existing code style and patterns to follow

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/config/constants.js` — existing config module, extend with env validation
- `src/routes/api.js` — existing route handlers, refactor to throw typed errors instead of string-matching

### Established Patterns
- ES modules (`import`/`export`) throughout — all new modules must use ESM
- Async/await with try-catch at route level — maintain this pattern
- Functional style with immutable data updates — preserve in error handling

### Integration Points
- `server.js` — middleware stack assembly point; helmet, CORS, rate limiter mount here
- `src/routes/api.js` — 6 route handlers currently use `err.message.includes('not found')` pattern — must adopt AppError throws
- `public/` — pre-built SPA served as static; Helmet CSP must not break it

</code_context>

<specifics>
## Specific Ideas

No specific requirements — auto mode selected recommended defaults from research. All implementation choices follow standard Express security hardening patterns verified against official docs.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 01-foundation-security*
*Context gathered: 2026-04-14*
