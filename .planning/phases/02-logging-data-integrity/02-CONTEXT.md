# Phase 2: Logging + Data Integrity - Context

**Gathered:** 2026-04-17
**Status:** Ready for planning
**Mode:** Auto-generated (infrastructure phase — discuss skipped)

<domain>
## Phase Boundary

Replace all console.log/console.error with structured pino JSON logging with per-request correlation IDs. Fix the isLiveData() bug where fallback prices display as live market data. Add isLive, cacheAge, and dataSource fields to quote-dependent API responses. Add warnings array when fallback data is used.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
All implementation choices are at Claude's discretion — pure infrastructure phase. Use ROADMAP phase goal, success criteria, and codebase conventions to guide decisions.

Key guidance from research:
- pino 10.x + pino-http for structured logging (from .planning/research/STACK.md)
- pino-pretty as devDependency for development mode
- Correlation IDs via pino-http req.id (UUID per request)
- Fix isLiveData() to check cache TTL freshness, not just cache existence
- Add isLive, cacheAge, dataSource fields to quote and report responses
- Add warnings array on fallback data responses

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Logging & Data Integrity
- `.planning/research/STACK.md` — pino 10.x recommendation with versions
- `.planning/research/ARCHITECTURE.md` — Middleware ordering (pino-http first in stack)
- `.planning/research/PITFALLS.md` — Pitfall 6 (fallback as live data), Pitfall 14 (isLiveData always-true bug)
- `.planning/research/FEATURES.md` — Data freshness indicators specification

### Existing Codebase
- `.planning/codebase/CONCERNS.md` — isLiveData() bug documentation
- `.planning/codebase/ARCHITECTURE.md` — Current data flow and caching patterns
- `src/services/marketData.js` — Quote caching, isLiveData(), fallback logic
- `src/services/reportBuilder.js` — Report generation using quotes
- `src/services/stressEngine.js` — Stress score computation

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/config/env.js` — Phase 1 env validation, extend with LOG_LEVEL
- `src/config/constants.js` — CACHE_TTL_MS constant for cache freshness check

### Established Patterns
- ES modules throughout — pino must be imported via ESM
- Phase 1 middleware ordering in server.js — pino-http must be first
- AppError classes from Phase 1 — log errors with structured context

### Integration Points
- `server.js` — mount pino-http middleware as first middleware
- `src/services/marketData.js` — fix isLiveData(), add cache metadata
- `src/services/reportBuilder.js` — propagate freshness fields
- `src/routes/api.js` — include freshness fields in responses

</code_context>

<specifics>
## Specific Ideas

No specific requirements — infrastructure phase. Refer to ROADMAP phase description and success criteria.

</specifics>

<deferred>
## Deferred Ideas

None — discuss phase skipped.

</deferred>

---

*Phase: 02-logging-data-integrity*
*Context gathered: 2026-04-17*
