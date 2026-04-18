# Phase 6: Routes + Preset Protection - Context

**Gathered:** 2026-04-18
**Status:** Ready for planning

<domain>
## Phase Boundary

All persona CRUD operations are available via REST endpoints, and preset personas are immutable — any write attempt returns a clear 403 error. Delivers: (1) five new REST endpoints for persona CRUD, (2) combined `GET /api/personas` list that merges presets + custom in a single response, (3) preset-immutability 403 guards on PUT/DELETE, (4) defense-report route wiring that calls `resolvePersona` for custom persona IDs. No changes to frontend, middleware, or persona business logic — routes are the final thin wiring layer that makes Phase 5's data layer reachable via HTTP.

</domain>

<decisions>
## Implementation Decisions

### Combined Personas List Shape (`GET /api/personas`)
- Response: single array of persona objects, each tagged with `isPreset: boolean`
- Preset objects include full existing shape (id, name, subtitle, investorType, capital, capitalLabel, riskTolerance, description, deployConfig) + `isPreset: true`
- Custom objects include full stored shape + `isPreset: false`
- Order: presets first (Object.values(PERSONAS) natural order: retail, blackrock, jpm), then custom sorted by `createdAt` ascending
- Merging lives in route handler inline — `Object.values(PERSONAS).map(p => ({...p, isPreset: true}))` concat with `(await personaStore.getPersonas()).map(p => ({...p, isPreset: false}))`

### Preset-Immutability Guard
- Error code: `PRESET_IMMUTABLE`
- HTTP status: `403 Forbidden`
- Guard placement: first line of PUT `/personas/:id` and DELETE `/personas/:id` handlers, BEFORE parseOrThrow and BEFORE any call to personaStore
- New error class: `ForbiddenError extends AppError` with `statusCode: 403, code: 'PRESET_IMMUTABLE'` — added to `src/errors/AppError.js` following existing hierarchy (AppError, NotFoundError, ValidationError, UpstreamError, ForbiddenError)
- Guard check: `if (Object.keys(PERSONAS).includes(req.params.id)) throw new ForbiddenError('Preset personas cannot be modified')`

### Defense-Report Route Wiring
- Call order in route handler: `const persona = await resolvePersona(req.query.persona ?? 'retail'); const report = await buildReport(req.query.persona ?? 'retail', persona); res.json(report);`
- `NotFoundError` from resolver propagates via `next(err)` → errorHandler → 404 response with `NOT_FOUND` code
- Default behavior: when no persona query, default to `'retail'` (backward compat — existing behavior)
- No `personaIdSchema` validation at route boundary — resolver's NotFoundError is the single source of truth for unknown IDs

### Route Response Contracts
- POST `/personas` → `201 Created` with the full persona body (matches portfolio pattern)
- PUT `/personas/:id` → `200 OK` with the updated persona object
- DELETE `/personas/:id` → `204 No Content` (empty body) — matches ROADMAP success criterion #3
- GET `/personas` → `200 OK` with combined array
- GET `/personas/:id` → `200 OK` with single persona (preset or custom, via resolvePersona); `404` via NotFoundError if unknown
- Request body validation: `parseOrThrow(personaCreateSchema, req.body)` on POST, `parseOrThrow(personaUpdateSchema, req.body)` on PUT (schemas already built in Phase 5)

### Claude's Discretion
- Exact section placement in api.js — likely after watchlists, before `export default router`
- Exact error messages (reasonable, non-leaky phrasing)
- Whether to add new E2E tests for persona endpoints (strongly recommended — follow security.spec.mjs pattern)
- Whether to add a `ForbiddenError` handler case in errorHandler.js (may already handle via statusCode — verify)
- Whether `GET /api/personas/:id` is needed for Phase 6 ROADMAP success criteria (not explicitly required, but consistent with REST conventions — include)

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/routes/api.js` (line 154 POST /portfolios, line 164 PUT /portfolios/:id, line 174 DELETE /portfolios/:id) — direct pattern to replicate for persona CRUD
- `parseOrThrow(schema, data)` helper (api.js line 22) — use for both personaCreateSchema and personaUpdateSchema
- `src/schemas/personaSchema.js` (built in Phase 5) — `personaCreateSchema`, `personaUpdateSchema` ready to import
- `src/services/personaStore.js` (built in Phase 5) — `getPersonas`, `getPersona`, `createPersona`, `updatePersona`, `deletePersona` ready to import
- `src/services/personaResolver.js` (built in Phase 5) — `resolvePersona(id)` ready to import for defense-report route
- `src/errors/AppError.js` — existing `AppError`, `NotFoundError`, `ValidationError`, `UpstreamError`; will add `ForbiddenError`
- `src/config/constants.js` — `PERSONAS` object whose keys are the preset IDs to guard

### Established Patterns
- ES modules, named exports, `.js` extension in imports
- All route handlers wrapped in `try { ... } catch (err) { next(err) }`
- Error status code inferred from `err.statusCode` in errorHandler — no string-match detection (Phase 1 decision)
- Section dividers: `// ─── Section Name ──────────────────────────────────────────`
- Immutable request data — never mutate `req.body`, `req.params`, `req.query`
- 2-space indent, no linter enforced
- Integration-style tests in `tests/*.spec.mjs` (Playwright) for HTTP-level E2E

### Integration Points
- `src/routes/api.js` — the single file that gains 5+ new route handlers (GET list, GET by id, POST, PUT, DELETE) + the defense-report handler modified
- `src/errors/AppError.js` — adds `ForbiddenError` class
- `server.js`, middleware, logger — NO changes
- Frontend — NO changes (pre-built SPA, per PROJECT.md constraint)

</code_context>

<specifics>
- Follow TDD: write failing E2E/integration tests FIRST, then implement route handlers
- Use Playwright for HTTP-level tests (tests/personas.spec.mjs) — follows security.spec.mjs pattern
- Add unit tests for ForbiddenError class (tests/errors.test.mjs or extend existing)

</specifics>

<deferred>
## Deferred Ideas

- Authentication/authorization on persona endpoints (out of scope — PROJECT.md: single-user local dashboard)
- Custom persona holdings (v2+ — PROJECT.md out of scope)
- Persona import/export (v2+)
- Rate limiting specifically for persona endpoints (inherits global rate limiter; no per-endpoint tuning needed)
- Persona versioning / audit log (not required)
- Caching persona list (negligible data size, file read is fast)
- CORS changes (existing CORS policy covers persona endpoints)

</deferred>
