# Project Research Summary

**Project:** APDS — Portfolio Defense System
**Milestone:** v1.1 Custom Personas
**Domain:** Brownfield Express API — custom entity CRUD alongside hardcoded presets
**Researched:** 2026-04-14
**Confidence:** HIGH

## Executive Summary

v1.1 Custom Personas is a well-scoped brownfield addition to an existing, production-quality Express API. The feature adds user-created investor personas that complement (but never replace) three hardcoded preset personas (`retail`, `jpm`, `blackrock`). All required technology is already installed — no new dependencies are needed. The implementation pattern is established by `portfolioStore.js`, `portfolioSchema.js`, and the existing route conventions in `api.js`; every new file has a direct model to follow. The estimated scope is Low-Medium, with the only non-trivial work being an async extension to `buildReport()` in `reportBuilder.js`.

The critical architectural decision is where persona resolution lives. Currently `buildReport()` resolves personas exclusively from the in-memory `PERSONAS` constant. The correct approach is to extract a `resolvePersona(id)` function that checks the preset constant first (zero I/O for the common path) and falls back to `personaStore.getPersona(id)` for custom IDs. This keeps `buildReport()` ignorant of the two-source problem and prevents a class of subtle bugs where the fallback to `PERSONAS.retail` masks genuine 404s. This resolver must be written before the route extension is wired.

The highest-risk pitfall is silent preset shadowing: if a custom persona ID collides with a preset key (`retail`, `jpm`, `blackrock`), the preset wins silently and the custom persona becomes permanently unreachable without manual file editing. Enforcing a `cp_` prefix on all custom persona IDs, validated at the store layer, eliminates this risk entirely. A secondary risk is missing `deployConfig` on custom personas producing `NaN%` in the Deploy view — mitigated by auto-deriving `deployConfig` from `riskTolerance` at creation time using three pre-baked templates.

## Key Findings

### Recommended Stack

No new dependencies are required. The existing stack — Express 4, Zod, `fs/promises`, pino, helmet/cors/rate-limit — covers all capability needed. The pattern to follow for each new file is already in the codebase and verified correct.

**Core technologies:**
- **Zod `^3.25.76`**: Input validation — `personaSchema.js` models directly on `portfolioSchema.js`
- **`fs/promises` (built-in)**: JSON persistence — `personaStore.js` models directly on `portfolioStore.js`
- **Express Router**: Routes — 5 new REST endpoints follow the portfolio route pattern at `api.js` lines 136-191
- **`crypto.randomUUID()`** (built-in): ID generation — preferred over the `Date.now() + Math.random()` pattern to avoid test-time collisions

### Expected Features

**Must have (table stakes):**
- Create custom persona with name, capital, riskTolerance — core MVP requirement
- Persist custom personas to `data/personas.json` — PROJECT.md constraint
- List all custom personas (GET /api/personas) — required for frontend persona selector
- Get single custom persona by ID with 404 on miss — required for report generation
- Edit custom persona fields (PUT /api/personas/:id) — PROJECT.md explicit requirement
- Delete custom persona (DELETE /api/personas/:id) — PROJECT.md explicit requirement
- Defense report generation for custom persona IDs — PROJECT.md target feature
- Preset personas remain uneditable — PROJECT.md hard requirement (403 on write to preset IDs)
- Zod validation on all endpoints — established codebase pattern

**Should have (differentiators):**
- Auto-derive `deployConfig` from `riskTolerance` — users cannot be expected to fill in 9 allocation percentages; three pre-baked templates (conservative/moderate/aggressive) remove all friction
- `capitalLabel` auto-formatting — display "$5M" rather than "5000000"; pure formatting, no user input required
- `investorType` field (retail/institutional, default retail) — affects report text; already part of the persona shape
- Optional `description` field (max 500 chars) — lets users document the investment thesis
- GET /api/personas/presets endpoint — returns preset stubs marked `isPreset: true` for the frontend selector

**Defer (v2+):**
- Custom `deployConfig` as user input — 9 allocation percentages are incomprehensible; derive from riskTolerance
- Custom holdings for custom personas — requires stock lookup, weight validation, drawdown modeling
- Import/export personas (JSON/CSV) — no stated requirement
- Persona cloning/copying — no stated requirement
- Persona ordering/sorting — clients can sort client-side

### Architecture Approach

The existing three-layer architecture (routes → services → JSON files) is extended, not changed. Two new files are created (`personaSchema.js`, `personaStore.js`), two files are modified (`reportBuilder.js` with a 2-3 line change, `api.js` with additive route additions). The middleware stack in `server.js` is untouched. Preset personas remain frozen in `constants.js` forever; the new JSON file only stores user-created personas. The two sources are kept permanently separate — no seeding of presets into the JSON file.

**Major components:**
1. **`src/schemas/personaSchema.js`** — Zod create/update schemas; enforces enum riskTolerance, positive capital, optional deployConfig; models on `portfolioSchema.js`
2. **`src/services/personaStore.js`** — CRUD + JSON persistence for custom personas; enforces `cp_` prefix, preset-key rejection, name uniqueness; models on `portfolioStore.js`
3. **`resolvePersona(id)` function** — unified persona lookup: preset constant → custom store → NotFoundError; called from the defense-report route handler, not embedded in `buildReport()`
4. **`src/services/reportBuilder.js` (modified)** — accepts optional `overridePersona` second argument; existing preset call sites require zero changes
5. **`src/routes/api.js` (modified)** — 5 new persona CRUD routes + defense-report handler extended with custom persona resolution

### Critical Pitfalls

1. **Silent preset shadowing via ID collision** — Custom persona with ID `retail` is saved successfully but the report always returns the preset. Prevention: enforce `cp_` prefix in `personaStore.createPersona()`, reject any ID that matches `Object.keys(PERSONAS)` with a 403 before any file write.

2. **Dual-source resolution inside `buildReport`** — Naively patching the existing `PERSONAS[id] ?? PERSONAS.retail` line to add an async custom lookup buries resolution logic in the wrong layer. Prevention: extract `resolvePersona(id)` before touching `buildReport`; `buildReport` calls only the resolver.

3. **Missing `deployConfig` produces silent NaN in Deploy view** — If `deployConfig` is optional at the schema level and not defaulted, `buildReport` receives undefined fields and renders `NaN%`. Prevention: auto-derive `deployConfig` from `riskTolerance` at creation time; store the fully-populated object; never store a partial deployConfig.

4. **Preset mutation via seeding** — If `personaStore.js` initialises `personas.json` with preset data for convenience, those records become editable. Prevention: never seed presets into the JSON file; the two sources stay permanently separate; PUT/DELETE on preset IDs gets a 403 before any file I/O.

5. **Stale-return anti-pattern copied from portfolioStore** — `portfolioStore.updatePortfolio` returns `updated[idx]` which works coincidentally but breaks if the array is reordered. Prevention: in `personaStore.updatePersona`, construct the updated object explicitly and return it directly (`return updatedPersona`), not by indexing the post-write array.

## Implications for Roadmap

Based on research, the dependency chain is clear and the build order is fixed. Each layer must be testable before wiring into the next.

### Phase 1: Schema and Store Foundation

**Rationale:** All subsequent work depends on a correct persona store. The schema defines the contract; the store enforces business rules. Neither depends on any other new file. Both can be fully unit-tested in isolation before anything is wired to HTTP.

**Delivers:** `personaSchema.js` (Zod create + update schemas), `personaStore.js` (full CRUD with `cp_` prefix, preset-key rejection, name uniqueness, deployConfig template derivation, crypto.randomUUID IDs, correct immutable update return), `data/personas.json` initialisation.

**Addresses features:** All table-stakes CRUD features, preset immutability, auto-derived deployConfig, capitalLabel formatting, investorType default.

**Avoids pitfalls:** ID collision (Pitfall 1), preset mutation via seeding (Pitfall 4), stale-return bug (Pitfall 5), missing deployConfig (Pitfall 3), free-string riskTolerance (Pitfall 10).

### Phase 2: Resolver and Report Integration

**Rationale:** The `resolvePersona(id)` function and the `buildReport` extension are the only structurally non-trivial pieces. They must come after the store (Phase 1) because they depend on `personaStore.getPersona()`. They must come before the routes (Phase 3) because the defense-report route calls both.

**Delivers:** `resolvePersona(id)` utility (preset-first, then custom store, then NotFoundError — no retail fallback), modified `buildReport(personaId, overridePersona = null)` with the optional second argument pattern.

**Addresses features:** Defense report generation for custom persona IDs.

**Avoids pitfalls:** Dual-source resolution inside buildReport (Pitfall 2), retail fallback masking 404s (Pitfall 6).

### Phase 3: Route Wiring and Preset Protection

**Rationale:** Routes are purely additive and depend on Phase 1 (store) and Phase 2 (resolver). The preset protection guard at the route layer is the final enforcement point. Once routes are wired, the full feature is testable end-to-end.

**Delivers:** 5 new REST endpoints (GET /api/personas, POST /api/personas, GET /api/personas/:id, PUT /api/personas/:id, DELETE /api/personas/:id), GET /api/personas/presets, updated defense-report route handler calling `resolvePersona` before `buildReport`, 403 guard on write operations targeting preset IDs.

**Addresses features:** All REST CRUD endpoints, preset read-only protection, defense report for custom personas.

**Avoids pitfalls:** Preset mutation via PUT/DELETE (Pitfall 3), retail fallback masking 404s (Pitfall 6).

### Phase Ordering Rationale

- Schema and store must precede routes because routes import both — there is no way to wire routes without the store existing.
- `resolvePersona` must precede the defense-report route change because the route handler calls the resolver.
- The `buildReport` modification is minimal (2-3 lines, optional argument) and has zero risk of breaking existing preset paths — it can be done at the start of Phase 2 safely.
- Phases 1 and 2 can each be fully unit-tested before Phase 3 wires everything to HTTP — this de-risks the integration step.

### Research Flags

Phases with standard patterns (skip research-phase):
- **Phase 1 (Schema and Store):** Direct copy of portfolioSchema.js and portfolioStore.js patterns. Well-understood, all source files inspected.
- **Phase 2 (Resolver and Report):** Small, isolated change to reportBuilder.js. Code path fully traced in research.
- **Phase 3 (Route Wiring):** Additive only, follows existing api.js route pattern exactly.

No phases require a `/gsd:research-phase` step. All patterns are established in the existing codebase and verified by direct inspection.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Full codebase inspected; all packages confirmed installed; no new deps needed |
| Features | HIGH | Direct inspection of constants.js, reportBuilder.js, PROJECT.md requirements |
| Architecture | HIGH | Source code read line-by-line; integration points identified with exact line numbers |
| Pitfalls | HIGH | All pitfalls derived from concrete code paths in the actual codebase, not hypothetical patterns |

**Overall confidence: HIGH**

### Gaps to Address

- **deployConfig template values**: The three pre-baked templates (conservative/moderate/aggressive) in FEATURES.md are "reasonable starting points calibrated against the three existing presets" — they should be validated against domain expectations during Phase 1 implementation. The conservative template sums to 100 (35+20+20+25); moderate sums to 100 (25+25+30+20); aggressive sums to 100 (15+35+35+15). Bond/gold/equity/cash/intl targets are advisory, not required to sum to 100.

- **Frontend persona selector API shape**: FEATURES.md defers the GET /personas/all combined endpoint because "the frontend is pre-built and the API spec for the selector is not known yet." If the frontend requires presets and custom personas in a single response, this endpoint must be added. Verify frontend requirements before Phase 3.

- **403 vs 404 for preset write attempts**: ARCHITECTURE.md says preset write attempts naturally return 404 (not found in custom store). PITFALLS.md recommends 403 with a `PRESET_IMMUTABLE` code. The explicit 403 is preferable for clarity — implement the guard as the first line of PUT/DELETE handlers before any file I/O.

## Sources

### Primary (HIGH confidence — direct codebase inspection)

- `/home/claude/projects/jdsbo/APDS-complete/src/services/portfolioStore.js` — CRUD pattern, ID generation, JSON persistence, immutable update pattern
- `/home/claude/projects/jdsbo/APDS-complete/src/services/reportBuilder.js` — persona resolution logic, fallback chain, async structure
- `/home/claude/projects/jdsbo/APDS-complete/src/config/constants.js` — PERSONAS shape, deployConfig fields, PRESET_HOLDINGS structure
- `/home/claude/projects/jdsbo/APDS-complete/src/routes/api.js` — route conventions, parseOrThrow pattern, error middleware
- `/home/claude/projects/jdsbo/APDS-complete/src/schemas/portfolioSchema.js` — Zod schema pattern to replicate
- `/home/claude/projects/jdsbo/APDS-complete/src/errors/AppError.js` — error hierarchy: AppError, NotFoundError, ValidationError
- `/home/claude/projects/jdsbo/APDS-complete/server.js` — middleware stack (unchanged for this milestone)
- `/home/claude/projects/jdsbo/APDS-complete/.planning/PROJECT.md` — milestone requirements, hard constraints, out-of-scope decisions
- `/home/claude/projects/jdsbo/APDS-complete/package.json` — confirmed installed packages

---
*Research completed: 2026-04-14*
*Ready for roadmap: yes*
