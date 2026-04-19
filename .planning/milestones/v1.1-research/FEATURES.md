# Feature Landscape: Custom Investor Persona CRUD

**Domain:** Financial dashboard — custom investor persona management
**Researched:** 2026-04-14
**Milestone:** v1.1 Custom Personas (brownfield addition to existing APDS)

---

## Existing System Context

The codebase has three hardcoded preset personas in `src/config/constants.js`:

| Persona | Capital | Risk Tolerance | investorType |
|---------|---------|---------------|--------------|
| retail | $1M | moderate | retail |
| jpm | $850M | moderate | institutional |
| blackrock | $2.4B | conservative | institutional |

Each persona has a `deployConfig` with 9 numeric fields (immediateDefensivePct, initialEquityPct, broadeningPct, reservePct, bondTarget, goldTarget, equityTarget, cashTarget, intlTarget).

`reportBuilder.js` resolves a persona by ID from `PERSONAS[personaId]` — falls back to `PERSONAS.retail` on miss. The defense report uses `persona.capital`, `persona.riskTolerance`, `persona.investorType`, `persona.description`, and `persona.deployConfig`. Holdings for the report come from `PRESET_HOLDINGS[personaId]` — also falls back to `PRESET_HOLDINGS.retail`.

---

## Table Stakes

Features a user expects from custom persona CRUD. Missing any of these makes the feature feel broken.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Create custom persona with name, capital, risk tolerance | Core MVP requirement stated in PROJECT.md | Low | Name, capital (number), riskTolerance ('conservative'/'moderate'/'aggressive') mirror existing preset shape |
| Persist custom personas to JSON file | PROJECT.md constraint — JSON file storage like portfolios | Low | Model after `portfolioStore.js` — `APDS_DATA_DIR`/personas.json |
| List all custom personas (GET /personas) | Required for frontend to enumerate personas | Low | Return array; IDs must be namespaced to avoid preset collision |
| Get single custom persona by ID | Required to display details and generate report | Low | 404 on miss |
| Edit custom persona fields | PROJECT.md explicitly requires edit capability | Low | Partial update (PUT with optional fields), like `portfolioUpdateSchema` |
| Delete custom persona | PROJECT.md explicitly requires delete | Low | 404 on miss; standard pattern already in codebase |
| Defense report for custom persona | PROJECT.md target feature — same report shape as presets | Medium | `buildReport(personaId)` must resolve custom personas from store when `PERSONAS[id]` misses |
| Preset personas remain uneditable | PROJECT.md hard requirement | Low | Enforce by ID namespace — custom IDs use prefix `cp_`, reject PUT/DELETE on `retail`/`jpm`/`blackrock` |
| Zod validation on all endpoints | Established pattern — every route uses `parseOrThrow(schema, data)` | Low | Required: name (string), capital (positive number), riskTolerance (enum). deployConfig optional — derived from riskTolerance if absent |

## Differentiators

Features that add value beyond the MVP requirement. Not expected, but make the feature noticeably better.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Auto-derive deployConfig from riskTolerance | Users don't understand 9 allocation percentages — sensible defaults per risk level remove friction | Low | Three pre-baked deployConfig templates keyed by riskTolerance; user can omit deployConfig entirely |
| Custom description field | Lets users document the persona's investment thesis | Low | Optional string, max 500 chars |
| investorType field (retail/institutional) | Report generation context — affects how report text reads | Low | Enum, optional, default 'retail'; already part of persona shape |
| capitalLabel auto-formatting | Existing presets use capitalLabel ($1M, $850M AUM) for display; auto-format from capital number | Low | e.g., 1000000 → '$1M', 2400000000 → '$2.4B' — pure formatting, no user input |
| List combined personas (presets + custom) in one endpoint | Frontend needs both together to populate the persona selector | Low | GET /personas/all returns preset stubs + custom array. Presets marked `isPreset: true` |

## Anti-Features

Features to explicitly not build in this milestone.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Custom deployConfig as user input | Nine numeric allocation percentages are incomprehensible to end users; invalid distributions break report math | Derive from riskTolerance using three hardcoded templates (conservative/moderate/aggressive) |
| Custom holdings for custom personas | PRESET_HOLDINGS are beta/hedge-efficiency tuned; custom holdings require stock lookup, weight validation, and drawdown modeling — scope creep | Use PRESET_HOLDINGS.retail as fallback for all custom personas. Note this clearly. |
| Editing preset personas | PROJECT.md hard requirement: presets must stay fixed | Reject with 403 at route level |
| Importing/exporting personas (JSON/CSV) | Adds serialization complexity with no stated requirement | Out of scope |
| Persona-level authentication/ownership | PROJECT.md: single-user local dashboard, no auth scope | Out of scope |
| Ordering/sorting custom personas | No stated need; clients can sort client-side | Out of scope |
| Copying/cloning an existing persona | Nice-to-have but no stated requirement | Out of scope for v1.1 |

---

## Feature Dependencies

```
JSON file persistence (personas.json)
  └─> createPersona / updatePersona / deletePersona
        └─> GET /defense-report?persona=cp_xxx
              └─> buildReport() must resolve custom personas
                    └─> reportBuilder.js fallback chain:
                          PERSONAS[id] → personaStore.getPersona(id) → PERSONAS.retail
```

The critical dependency is `buildReport()`. Currently it does:

```js
persona: PERSONAS[personaId] ?? PERSONAS.retail
holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail
```

Both lookups are synchronous constants. To support custom personas, `buildReport()` must become async-aware of the custom persona store. The cleanest approach: pass a fully resolved persona object into `buildReport` rather than just an ID, or add an async resolution step before the synchronous report construction.

---

## Field Specification

Custom persona minimum required shape (mirrors PERSONAS constants):

```
id            string   — generated, prefix 'cp_', e.g. cp_1713120000000_abc123
name          string   — required, 1-100 chars, trimmed
capital       number   — required, positive, integer or float
capitalLabel  string   — auto-generated from capital (not user input)
riskTolerance string   — required, enum: 'conservative' | 'moderate' | 'aggressive'
investorType  string   — optional, enum: 'retail' | 'institutional', default 'retail'
description   string   — optional, max 500 chars
deployConfig  object   — derived from riskTolerance template (not user input)
isPreset      boolean  — always false for custom personas
createdAt     string   — ISO timestamp
updatedAt     string   — ISO timestamp
```

### deployConfig Templates (derived, not user-provided)

```
conservative:
  immediateDefensivePct: 35, initialEquityPct: 20, broadeningPct: 20, reservePct: 25
  bondTarget: 35, goldTarget: 10, equityTarget: 30, cashTarget: 20, intlTarget: 5

moderate:
  immediateDefensivePct: 25, initialEquityPct: 25, broadeningPct: 30, reservePct: 20
  bondTarget: 20, goldTarget: 8, equityTarget: 50, cashTarget: 15, intlTarget: 7

aggressive:
  immediateDefensivePct: 15, initialEquityPct: 35, broadeningPct: 35, reservePct: 15
  bondTarget: 10, goldTarget: 5, equityTarget: 65, cashTarget: 10, intlTarget: 10
```

These are reasonable starting points calibrated against the three existing presets. The roadmap phase implementing this should validate these values against domain expectations.

---

## Validation Rules

Follows existing Zod-based `parseOrThrow()` pattern from `src/routes/api.js`.

| Field | Rule | Error |
|-------|------|-------|
| name | string, min 1, max 100, trimmed | 'Name is required' / 'Name too long' |
| capital | number, positive (> 0), finite | 'Capital must be a positive number' |
| riskTolerance | enum: conservative, moderate, aggressive | 'riskTolerance must be conservative, moderate, or aggressive' |
| investorType | enum: retail, institutional (optional) | 'investorType must be retail or institutional' |
| description | string, max 500 (optional) | 'Description too long' |

Service-layer rules (not Zod):
- Reject CRUD operations on IDs: 'retail', 'jpm', 'blackrock' with 403 Forbidden
- GET /defense-report?persona= with unknown ID falls back to retail (existing behavior preserved)

---

## MVP Recommendation

Prioritize in this order:

1. **`personaStore.js`** — JSON persistence for custom personas (model after `portfolioStore.js`)
2. **`personaSchema.js`** — Zod validation schema for create and update
3. **REST routes** — GET /personas, POST /personas, GET /personas/:id, PUT /personas/:id, DELETE /personas/:id (wired into `api.js`)
4. **`buildReport()` async resolution** — extend to resolve custom persona IDs from store before falling back to presets
5. **Preset protection middleware** — 403 on any write to preset IDs

Defer:
- Combined /personas/all endpoint: the frontend is pre-built and the API spec for the selector is not known yet — add only if the frontend requires it
- Persona-level stress test (not stated in requirements; portfolios already have this)

---

## Complexity Assessment

| Task | Complexity | Rationale |
|------|------------|-----------|
| personaStore.js (CRUD + JSON persistence) | Low | Direct copy of portfolioStore.js pattern with simpler data shape |
| personaSchema.js (Zod) | Low | Fewer fields than portfolio, enum validation is simple |
| Route wiring (api.js) | Low | Pattern already repeated 10x in api.js |
| buildReport async custom resolution | Medium | Requires changing function signature or adding resolution step; must not break existing preset personas |
| Preset protection (403 guard) | Low | Single middleware check on id before any write handler |
| deployConfig template derivation | Low | Static lookup object by riskTolerance value |

Total estimated scope: Low-Medium. The only non-trivial piece is extending `buildReport()` without breaking existing behavior.

---

## Sources

- `src/config/constants.js` — authoritative persona shape and deployConfig fields (direct inspection)
- `src/services/reportBuilder.js` — persona consumption pattern; fallback behavior (direct inspection)
- `src/services/portfolioStore.js` — CRUD + JSON persistence pattern to replicate (direct inspection)
- `src/routes/api.js` — route conventions, `parseOrThrow` pattern, error handling (direct inspection)
- `src/schemas/portfolioSchema.js` — Zod validation pattern to follow (direct inspection)
- `src/errors/AppError.js` — error class hierarchy: NotFoundError, ValidationError, 403 needs adding (direct inspection)
- `.planning/PROJECT.md` — milestone requirements and hard constraints (direct inspection)
