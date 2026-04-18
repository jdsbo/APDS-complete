# Phase 4: Test Coverage - Context

**Gathered:** 2026-04-17
**Status:** Ready for planning
**Mode:** Auto-generated (infrastructure phase — discuss skipped)

<domain>
## Phase Boundary

Add unit tests for stress calculation core, integration tests for portfolio/watchlist CRUD against real temp-directory JSON files, and E2E tests validating security headers, rate limit responses, data freshness fields, and error response shape.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
All implementation choices are at Claude's discretion — pure infrastructure phase. Use ROADMAP phase goal, success criteria, and codebase conventions to guide decisions.

Key guidance from research:
- Node.js built-in `node:test` runner for unit tests (from .planning/research/STACK.md — avoids Jest ESM issues)
- Playwright for E2E tests (already installed, config exists)
- Unit tests: computeStressScore, computeRegime, buildSignals with boundary inputs (VIX=0, VIX=80, missing symbols)
- Integration tests: real temp-directory JSON files, no network access
- E2E tests: mock Yahoo Finance via page.route() to avoid flaky CI tests
- E2E assertions: security headers present, rate limit headers on 429, isLive boolean, error JSON shape
- Existing test files: tests/e2e.spec.mjs (Playwright), tests/schemas.test.mjs (Zod unit tests from Phase 3)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Testing Strategy
- `.planning/research/STACK.md` — node:test recommendation, Playwright patterns
- `.planning/research/PITFALLS.md` — Pitfall 9 (E2E tests depending on live Yahoo Finance)
- `.planning/research/FEATURES.md` — Test coverage requirements

### Files to Test
- `src/services/stressEngine.js` — computeStressScore, computeRegime, buildSignals
- `src/services/portfolioStore.js` — CRUD operations with JSON file I/O
- `src/routes/api.js` — API endpoints with security/validation/freshness
- `server.js` — Security headers, middleware stack

### Existing Tests
- `tests/e2e.spec.mjs` — Existing Playwright E2E tests
- `tests/schemas.test.mjs` — Zod schema unit tests (Phase 3)
- `playwright.config.mjs` — Playwright configuration

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `playwright.config.mjs` — already configured for http://localhost:5000
- `tests/schemas.test.mjs` — Phase 3 Zod tests using node:test (pattern to follow)

### Established Patterns
- ES modules throughout — test files must use .mjs extension for node:test
- Existing e2e.spec.mjs pattern for Playwright tests

### Integration Points
- `package.json` — add test script for node:test runner
- `tests/` — test file directory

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

*Phase: 04-test-coverage*
*Context gathered: 2026-04-17*
