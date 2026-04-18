# Architecture Patterns: Custom Persona CRUD Integration

**Domain:** Brownfield Express layered architecture — adding persona CRUD alongside existing portfolio CRUD
**Researched:** 2026-04-14
**Confidence:** HIGH — conclusions drawn directly from reading the existing codebase, not from web sources

---

## Existing Architecture (Observed)

The codebase follows a strict three-layer pattern:

```
HTTP Request
     │
     ▼
src/routes/api.js          ← Route handlers, Zod validation, HTTP concern only
     │
     ▼
src/services/              ← Business logic, data operations, domain rules
     │
     ▼
data/*.json                ← JSON file persistence (portfolios.json, watchlists.json)
```

Supporting layers:
- `src/schemas/*.js` — Zod schemas, one file per resource
- `src/errors/AppError.js` — Typed error hierarchy (AppError, NotFoundError, ValidationError)
- `src/config/constants.js` — Static config, currently the ONLY home for PERSONAS

Middleware stack (server.js) is fixed: httpLogger → helmet → cors → apiLimiter → json → static → apiRouter → notFoundHandler → errorHandler. No changes needed here.

---

## The Core Integration Problem

`buildReport()` in `reportBuilder.js` resolves personas exclusively from the in-memory `PERSONAS` constant:

```javascript
// reportBuilder.js line 27
persona: PERSONAS[personaId] ?? PERSONAS.retail,

// reportBuilder.js line 59
holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail,
```

If a custom persona ID is passed (e.g., `cp_1713098400000_x7f2k`), both lookups fall through to the `retail` default. Custom persona IDs will never exist in the `PERSONAS` or `PRESET_HOLDINGS` constants. This is the single change point that makes the entire feature work.

---

## Recommended Architecture

### New Files to Create

```
src/services/personaStore.js        ← CRUD operations for custom personas (mirrors portfolioStore.js)
src/schemas/personaSchema.js        ← Zod validation schemas for create/update
```

### Files to Modify

| File | Change | Scope |
|------|--------|-------|
| `src/services/reportBuilder.js` | Extend `buildReport()` to accept optional pre-loaded persona object | Minimal — 2-3 lines |
| `src/routes/api.js` | Add persona CRUD routes + update `/defense-report` to load custom personas | Additive only |
| `src/config/constants.js` | No change — preset personas stay frozen in constants |
| `data/` | New `personas.json` file created automatically by `personaStore.js` on first write | No manual action |

### Data Flow: Custom Persona Defense Report

```
GET /api/defense-report?persona=cp_1713098400000_x7f2k
     │
     ▼
api.js route handler
     │
     ├─ Is personaId in PERSONAS (presets)? → use existing buildReport(personaId) path unchanged
     │
     └─ personaId starts with 'cp_'? (or not found in PERSONAS)
          │
          ▼
     personaStore.getPersona(personaId)   ← load from personas.json
          │
          ├─ Not found → 404 NotFoundError
          │
          └─ Found → buildReport(personaId, customPersonaData)
```

---

## Component Boundaries

### personaStore.js

Responsibility: JSON persistence for custom personas only. Preset personas never touch this file.

```
getPersonas()           → Promise<CustomPersona[]>
getPersona(id)          → Promise<CustomPersona | null>
createPersona(data)     → Promise<CustomPersona>   — generates id, timestamps
updatePersona(id, data) → Promise<CustomPersona>   — immutable update pattern
deletePersona(id)       → Promise<void>
```

ID format: `cp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` — mirrors `pf_` and `wl_` conventions exactly.

Custom persona shape stored in `personas.json`:

```json
{
  "id": "cp_1713098400000_x7f2k",
  "name": "My Conservative Fund",
  "capital": 5000000,
  "capitalLabel": "$5M",
  "riskTolerance": "conservative",
  "deployConfig": {
    "immediateDefensivePct": 35,
    "initialEquityPct": 20,
    "broadeningPct": 25,
    "reservePct": 20,
    "bondTarget": 30,
    "goldTarget": 10,
    "equityTarget": 40,
    "cashTarget": 15,
    "intlTarget": 5
  },
  "createdAt": "2026-04-14T12:00:00.000Z",
  "updatedAt": "2026-04-14T12:00:00.000Z"
}
```

The `deployConfig` keys match the existing preset structure exactly (verified from `constants.js` lines 22-24). This ensures `buildReport()` uses them without any conditional branching.

### personaSchema.js

One create schema, one update schema (partial). Validates:
- `name`: string, 1-100 chars
- `capital`: number, positive
- `capitalLabel`: string, optional (auto-derived if absent)
- `riskTolerance`: enum `['conservative', 'moderate', 'aggressive']`
- `deployConfig`: object with all numeric percentage fields, each 0-100
- Business rule: percentages within `deployConfig` that must sum to 100 (`immediateDefensivePct + initialEquityPct + broadeningPct + reservePct`) enforced at service layer, not schema layer — follows the portfolio weight-sum precedent.

### reportBuilder.js Change

The minimal change: accept an optional second argument `overridePersona`:

```javascript
// BEFORE
export async function buildReport(personaId = 'retail') {
  // ...
  persona: PERSONAS[personaId] ?? PERSONAS.retail,
  holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail,
```

```javascript
// AFTER
export async function buildReport(personaId = 'retail', overridePersona = null) {
  // ...
  const resolvedPersona = overridePersona ?? PERSONAS[personaId] ?? PERSONAS.retail;
  // ...
  persona: resolvedPersona,
  holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail,
```

The `holdings` line uses `PRESET_HOLDINGS` which only contains preset keys (`retail`, `blackrock`, `jpm`). Custom personas have no preset holdings — `PRESET_HOLDINGS[cp_xxx]` will return `undefined` and fall through to `PRESET_HOLDINGS.retail` (cash-only). This is acceptable: custom personas start with a cash-equivalent holdings template. No change needed to the holdings resolution for MVP.

### api.js: New Routes

New route block following the established pattern:

```
GET    /api/personas              ← list custom personas only (presets come from constants, separate)
POST   /api/personas              ← create custom persona
GET    /api/personas/presets      ← list the three fixed presets (read-only endpoint)
GET    /api/personas/:id          ← get one custom persona
PUT    /api/personas/:id          ← update custom persona
DELETE /api/personas/:id          ← delete custom persona
```

The `/defense-report` route gets a one-time conditional check: if the `persona` query param is not a key in `PERSONAS`, attempt `personaStore.getPersona(id)` before calling `buildReport`.

### Preset Persona Protection

Presets (`retail`, `jpm`, `blackrock`) must never be editable or deletable. This is enforced in two places:

1. `personaStore.js` does not contain the presets — you cannot find, update, or delete them there.
2. The `DELETE /api/personas/:id` and `PUT /api/personas/:id` handlers only call `personaStore`, so a request with id `retail` will receive a `404 Not Found` (not found in custom personas file) rather than silently editing the constant.

No additional guard code needed — the architecture enforces the constraint by topology.

---

## Data Flow: Full CRUD Sequence

### Create

```
POST /api/personas { name, capital, riskTolerance, deployConfig }
     │
     ▼
parseOrThrow(personaCreateSchema, req.body)    ← Zod validation
     │
     ▼
personaStore.createPersona({ name, capital, ... })
     │
     ├─ validate deployConfig sum (service-layer business rule)
     │
     ├─ generate id: cp_${Date.now()}_${random}
     │
     ├─ attach timestamps
     │
     ├─ load personas.json → append → save (immutable array update)
     │
     └─ return created persona
     │
     ▼
201 Created + persona JSON
```

### Defense Report for Custom Persona

```
GET /api/defense-report?persona=cp_1713098400000_x7f2k
     │
     ▼
api.js: personaId = req.query.persona || 'retail'
     │
     ├─ if (PERSONAS[personaId]) → buildReport(personaId)          ← preset path unchanged
     │
     └─ else → personaStore.getPersona(personaId)
                    │
                    ├─ null → 404 NotFoundError
                    │
                    └─ persona → buildReport(personaId, persona)
                                      │
                                      ▼
                                 resolvedPersona = persona (override wins)
                                 holdings = PRESET_HOLDINGS.retail (cash fallback)
                                      │
                                      ▼
                                 full report JSON
```

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Merging Custom Personas into constants.js at Runtime

**What:** Writing to constants.js or using a module-level mutable cache as the source of truth for custom personas.
**Why bad:** Module-level mutation violates the immutability rule, loses data on restart, creates hidden shared state, and breaks the established JSON-persistence pattern that already works.
**Instead:** `personaStore.js` owns persistence; constants.js stays read-only and frozen.

### Anti-Pattern 2: Overloading portfolioStore.js

**What:** Adding persona functions to the existing `portfolioStore.js`.
**Why bad:** Violates single-responsibility, file grows beyond 400 lines, makes testing harder, and breaks the `portfolioStore` module's clear purpose. The established pattern is one file per resource.
**Instead:** New `personaStore.js` — mirrors the shape exactly.

### Anti-Pattern 3: Changing the buildReport Signature Drastically

**What:** Replacing `personaId` string with a full persona object everywhere, requiring callers to always pre-load.
**Why bad:** Breaks existing calls at `GET /api/defense-report` for preset IDs; forces changes across existing tests and consumers.
**Instead:** Optional second argument with `null` default. Existing call sites require zero changes.

### Anti-Pattern 4: Putting deployConfig Sum Validation in the Zod Schema

**What:** Adding a `.refine()` check in `personaSchema.js` that validates the four deployment percentages sum to 100.
**Why bad:** Inconsistent with how portfolio weight-sum validation works — that business rule lives in the service layer. Cross-field sum validation is a business rule, not a shape rule.
**Instead:** Service layer in `personaStore.createPersona()` throws `ValidationError` if sum check fails, same as `createPortfolio`.

---

## Build Order

The feature has a clear dependency chain. Build in this sequence:

1. **`src/schemas/personaSchema.js`** — no dependencies, pure Zod, testable immediately
2. **`src/services/personaStore.js`** — depends on schema (for understanding shape); mirrors portfolioStore.js structure
3. **`src/services/reportBuilder.js` (modification)** — minimal change, add optional `overridePersona` param
4. **`src/routes/api.js` (modification)** — wire new store and new routes; update defense-report handler

This order ensures each piece can be unit-tested before wiring into the next layer.

---

## Scalability Considerations

| Concern | At <100 custom personas | At 1000+ custom personas |
|---------|------------------------|--------------------------|
| Read performance | Instant — full file load is fine | Load-all-then-find degrades; add indexed map if needed |
| Write performance | Full file rewrite is fine | Still acceptable for single-user dashboard |
| Concurrent writes | No risk — single-user local dashboard | Not a concern per project constraints |
| File growth | personas.json stays small | JSON readable, manageable |

JSON file persistence is explicitly validated as sufficient for this milestone in PROJECT.md. No database introduction warranted.

---

## Sources

- Direct codebase analysis (HIGH confidence):
  - `/home/claude/projects/jdsbo/APDS-complete/src/services/portfolioStore.js` — persistence pattern
  - `/home/claude/projects/jdsbo/APDS-complete/src/services/reportBuilder.js` — persona resolution
  - `/home/claude/projects/jdsbo/APDS-complete/src/routes/api.js` — route and validation pattern
  - `/home/claude/projects/jdsbo/APDS-complete/src/config/constants.js` — PERSONAS structure
  - `/home/claude/projects/jdsbo/APDS-complete/src/schemas/portfolioSchema.js` — schema pattern
  - `/home/claude/projects/jdsbo/APDS-complete/src/errors/AppError.js` — error types
  - `/home/claude/projects/jdsbo/APDS-complete/server.js` — middleware stack
  - `/home/claude/projects/jdsbo/APDS-complete/.planning/PROJECT.md` — milestone requirements
