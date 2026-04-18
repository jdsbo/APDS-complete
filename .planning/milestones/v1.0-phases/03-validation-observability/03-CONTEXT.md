# Phase 3: Validation + Observability - Context

**Gathered:** 2026-04-17
**Status:** Ready for planning
**Mode:** Auto-generated (infrastructure phase — discuss skipped)

<domain>
## Phase Boundary

Add Zod schema-based input validation on API endpoints (quotes symbol cap, portfolio body, watchlist body). Enhance health check with component-level status reporting. Implement graceful shutdown on SIGTERM/SIGINT.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Validation & Observability
- `.planning/research/STACK.md` — zod 3.24.x recommendation
- `.planning/research/FEATURES.md` — Health check and graceful shutdown specs
- `.planning/research/PITFALLS.md` — Pitfall 8 (symbol injection), Pitfall 12 (body bombing)

### Existing Codebase
- `src/errors/AppError.js` — ValidationError class (Phase 1)
- `src/middleware/errorHandler.js` — Global error handler (Phase 1)
- `src/middleware/logger.js` — Logger singleton (Phase 2)
- `src/services/marketData.js` — getCacheMetadata() for health check (Phase 2)
- `src/routes/api.js` — Current inline validation to replace with Zod
- `server.js` — Where graceful shutdown wires in

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ValidationError` from Phase 1 — Zod parse errors should throw this
- `logger` from Phase 2 — use for shutdown and health check logging
- `getCacheMetadata()` from Phase 2 — feeds marketData health component

### Established Patterns
- ES modules throughout
- Phase 1 middleware ordering in server.js
- AppError-based error handling with global error handler

### Integration Points
- `src/routes/api.js` — replace inline validation with Zod schemas
- `server.js` — add SIGTERM/SIGINT handlers, refactor to capture server reference
- `src/routes/api.js` health endpoint — enhance with component-level checks

</code_context>

<specifics>
## Specific Ideas

No specific requirements — infrastructure phase.

</specifics>

<deferred>
## Deferred Ideas

None — discuss phase skipped.

</deferred>

---

*Phase: 03-validation-observability*
*Context gathered: 2026-04-17*
