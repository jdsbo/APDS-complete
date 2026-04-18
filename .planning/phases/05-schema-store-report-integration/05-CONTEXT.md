# Phase 5: Schema + Store + Report Integration - Context

**Gathered:** 2026-04-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Custom personas can be created and stored with full validation, and the defense report engine can generate a complete report for any custom persona ID. Delivers three artifacts: (1) Zod schema for persona create/update, (2) JSON-backed `personaStore.js` with cp_ prefix enforcement, preset-ID collision guard, and auto-derived deployConfig, (3) `resolvePersona(id)` utility that unifies preset + custom lookup, and (4) `buildReport()` extended via optional `overridePersona` argument so custom IDs generate full reports. Routes are explicitly out of scope (deferred to Phase 6).

</domain>

<decisions>
## Implementation Decisions

### Persona Schema Fields & Validation
- Required fields on create: `name`, `capital`, `riskTolerance`, `investorType` — description is optional
- `riskTolerance` enum: `conservative | moderate | aggressive` — aligns with the three deployConfig templates
- `capital` constraints: `z.number().positive().finite().max(1e12)` — guards against NaN/Infinity/absurd values
- `name` constraints: `z.string().trim().min(1).max(100)` — matches portfolioSchema pattern
- Update schema: `personaCreateSchema.partial()` — single source of truth like portfolioUpdateSchema

### DeployConfig Templates (auto-derived from riskTolerance)
- `conservative` template: `{ immediateDefensivePct: 30, initialEquityPct: 25, broadeningPct: 25, reservePct: 20, bondTarget: 33, goldTarget: 10, equityTarget: 40, cashTarget: 12, intlTarget: 5 }` — tracks BlackRock
- `moderate` template: `{ immediateDefensivePct: 25, initialEquityPct: 25, broadeningPct: 30, reservePct: 20, bondTarget: 20, goldTarget: 10, equityTarget: 50, cashTarget: 10, intlTarget: 10 }` — blends Retail/JPM
- `aggressive` template: `{ immediateDefensivePct: 15, initialEquityPct: 35, broadeningPct: 35, reservePct: 15, bondTarget: 10, goldTarget: 5, equityTarget: 65, cashTarget: 10, intlTarget: 10 }` — equity-heavy
- Template placement: inline `DEPLOY_TEMPLATES` constant in `personaStore.js` — single source of truth where derivation happens

### Store Behavior
- ID generation: `` `cp_${crypto.randomUUID()}` `` — collision-safe, avoids timestamp-race flakiness
- Name uniqueness: enforced case-insensitively at the store layer — throws `ValidationError` on duplicate
- Delete of non-existent ID: throws `NotFoundError` (matches portfolioStore pattern)
- Preset-ID collision guard: inside `personaStore.createPersona()` — rejects any ID matching `Object.keys(PERSONAS)` BEFORE any file write, throws `ValidationError` with `PRESET_ID_COLLISION` context

### Report Integration & Resolver
- `resolvePersona` lives in new file `src/services/personaResolver.js` — clean layer between store + report
- Lookup order: preset (`PERSONAS[id]`) first → custom (`personaStore.getPersona`) → `NotFoundError`
- Unknown persona ID: throws `NotFoundError` with message `Persona ${id} not found` — no silent fallback to retail (fixes existing bug)
- `buildReport` signature: adds optional `overridePersona` second argument; when provided, used directly; otherwise falls back to `PERSONAS[personaId]` for backward compat
- Holdings resolution for custom personas: uses `PRESET_HOLDINGS.retail` as placeholder — custom holdings are out of scope per PROJECT.md

### Claude's Discretion
- Exact Zod error messages for each field
- Whether to export template constants for reuse in Phase 6 (likely yes)
- Whether to add `capitalLabel` auto-formatting ($1M, $2.5M) to the store — FEATURES.md suggests it, but it's optional polish
- Exact file layout within `personaStore.js` (helpers above exports, etc.)
- Whether to seed an empty `data/personas.json` file or rely on the loadJson fallback

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/schemas/portfolioSchema.js` — direct pattern to copy: Zod `z.object().partial()` for update schema, inline field validation messages
- `src/services/portfolioStore.js` — direct pattern: `readFile`/`writeFile` from fs/promises, `loadJson` fallback to empty array, `saveJson` JSON.stringify with 2-space indent, immutable array slice for updates
- `src/errors/AppError.js` — `NotFoundError` (404), `ValidationError` (422) already in place
- `src/config/constants.js` — `PERSONAS` constant (preset definitions) imported directly from reportBuilder; not modified in this phase
- `APDS_DATA_DIR` env var pattern (from Phase 4) — test-friendly, already wired in portfolioStore

### Established Patterns
- ES modules throughout, `"type": "module"` in package.json, relative imports with `.js` extension
- Immutable updates: `[...all.slice(0, idx), {...all[idx], ...changes}, ...all.slice(idx+1)]`
- 2-space indentation, no linter enforced
- `??` for nullish fallback, `?.` for safe property access
- Section comment dividers: `// ─── Section Name ──────────────────────────────────────────`
- Error throwing from service layer (caught by errorHandler in routes)

### Integration Points
- `src/services/reportBuilder.js` line 27 — `persona: PERSONAS[personaId] ?? PERSONAS.retail` — this is the buggy fallback that must be replaced (target of Pitfall 2 and Pitfall 6)
- `src/services/reportBuilder.js` line 59 — `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` — acceptable fallback for custom personas per PROJECT.md (out of scope)
- No changes required to `server.js`, middleware, or logger
- `src/routes/api.js` is NOT modified in this phase (deferred to Phase 6)

</code_context>

<specifics>
## Specific Ideas

- Test-first methodology per project convention — write failing Zod schema tests before schema code
- Use `crypto.randomUUID()` (built-in Node.js) for persona IDs — no new dependencies
- Add new tests to `tests/unit/` directory following Phase 4 conventions

</specifics>

<deferred>
## Deferred Ideas

- REST route wiring for persona CRUD (Phase 6)
- Preset-ID 403 guard in PUT/DELETE handlers (Phase 6)
- Combined `GET /api/personas` returning presets + custom (Phase 6)
- Custom holdings per persona (v2+ — PROJECT.md out of scope)
- Persona import/export (v2+)
- Authentication on persona endpoints (out of scope — single-user dashboard)

</deferred>
