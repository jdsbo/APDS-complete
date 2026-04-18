# Technology Stack — v1.1 Custom Personas

**Project:** APDS — Portfolio Defense System
**Milestone:** v1.1 Custom Personas
**Researched:** 2026-04-14
**Confidence:** HIGH — entire existing codebase inspected, no external library research required

---

## Summary Verdict

**No new dependencies are needed.**

The existing stack is sufficient for custom persona CRUD + defense report generation. Every required capability already exists in the installed packages. Adding libraries would be scope creep.

---

## Existing Stack (Confirmed Sufficient)

| Technology | Version | Role |
|------------|---------|------|
| Node.js ES modules | runtime | Module system, file I/O |
| Express 4 | `^4.18.2` | Routing, middleware pipeline |
| Zod | `^3.25.76` | Input validation (schemas already proven pattern) |
| pino / pino-http | `^10.3.1 / ^11.0.0` | Structured logging with correlation IDs |
| helmet + cors + express-rate-limit | installed | Security hardening already in place |
| `fs/promises` (Node built-in) | built-in | JSON file persistence — `readFile`/`writeFile` |

---

## What Each New Piece Needs

### 1. Persona Schema (Zod)

New file: `src/schemas/personaSchema.js`

Modelled exactly on `portfolioSchema.js`. Fields to validate:

```
name           — string, min 1, trimmed
capital        — number, positive, integer or float
riskTolerance  — string enum: 'conservative' | 'moderate' | 'aggressive'
deployConfig   — object with optional numeric fields (mirrors PERSONAS shape in constants.js)
```

`deployConfig` fields are all percentages (0–100). The `PERSONAS` shape in `constants.js` is the authoritative type reference — the schema should enforce the same keys.

No new library. Zod's `z.object`, `z.number`, `z.enum`, `z.string` cover all requirements.

### 2. Persona Store (fs/promises)

New file: `src/services/personaStore.js`

Mirrors `portfolioStore.js` exactly:

- `loadJson` / `saveJson` helpers (can be extracted to a shared utility or duplicated — duplication is simpler given file is <200 lines)
- Persistence target: `data/personas.json` (same `APDS_DATA_DIR` env var pattern)
- ID generation: `persona_${Date.now()}_${Math.random().toString(36).slice(2,8)}` — consistent with existing `pf_` / `wl_` pattern
- Guard: reject `id` values that match preset IDs (`'retail'`, `'jpm'`, `'blackrock'`) on create, update, delete

No new library. `fs/promises` already imported in `portfolioStore.js`.

### 3. reportBuilder.js — Custom Persona Support

Current code at line 27: `persona: PERSONAS[personaId] ?? PERSONAS.retail`

This lookup only hits the hardcoded `PERSONAS` constant. To support custom personas, `buildReport` needs to:

1. Check `PERSONAS[personaId]` first (preset fast path — no I/O)
2. If not found, load from `personaStore.getPersona(personaId)`
3. If still not found, fall back to `PERSONAS.retail`

The report shape does not change. The `persona` object is embedded as-is. Custom personas will lack a `PRESET_HOLDINGS` entry — `holdings` at line 59 should fall back to an empty array `[]` for custom personas (they have no predefined holdings, they're defined by capital + risk config, not a holdings list).

No new library. This is a control-flow change to one function.

### 4. Routes (Express Router)

New routes added to `src/routes/api.js` (or extracted to a new `personasRouter` if file grows past 300 lines):

```
GET    /api/personas          — list all custom personas
GET    /api/personas/:id      — get one custom persona
POST   /api/personas          — create custom persona
PUT    /api/personas/:id      — update custom persona
DELETE /api/personas/:id      — delete custom persona
```

Existing `GET /api/defense-report?persona=:id` already handles report generation — no new report endpoint needed. `buildReport` accepts any `personaId`, so custom persona IDs flow through unchanged once step 3 above is done.

Pattern to follow: identical structure to the portfolio routes at lines 136–191 of `api.js`.

---

## What NOT to Add

| Rejected Item | Reason |
|---------------|--------|
| SQLite / any database | JSON persistence is sufficient; PROJECT.md explicitly rules out DB introduction |
| `uuid` package | Existing timestamp+random ID generation is adequate and already established as the project pattern |
| `lodash` or similar | No transformation complexity that warrants it |
| `ajv` or alternative validator | Zod already installed and used across all schemas |
| Separate Express app / sub-application | Single router pattern is consistent; don't split without hitting file size limit |
| Authentication middleware | Single-user local dashboard — PROJECT.md explicitly out of scope |
| `joi` or `yup` | Would conflict with Zod; Zod is the established pattern |

---

## File-by-File Change Map

| File | Change Type | Notes |
|------|-------------|-------|
| `src/schemas/personaSchema.js` | NEW | Zod schema; model on portfolioSchema.js |
| `src/services/personaStore.js` | NEW | CRUD + JSON persistence; model on portfolioStore.js |
| `src/services/reportBuilder.js` | MODIFY | Async persona lookup; custom persona holdings fallback |
| `src/routes/api.js` | MODIFY | Add 5 persona routes; import personaStore + personaSchema |
| `data/personas.json` | NEW (runtime) | Created on first write; not committed |
| `src/config/constants.js` | READ-ONLY | `PERSONAS` stays hardcoded; no changes needed |

---

## Integration Points

### reportBuilder.js — Critical Detail

`buildReport` is currently synchronous-shaped but already `async` (it `await`s `getQuotes()`). Adding `await personaStore.getPersona(personaId)` requires no signature change. The call site in `api.js` at line 105 already `await`s `buildReport(...)`.

### Preset Protection

The preset IDs `'retail'`, `'jpm'`, `'blackrock'` must be blocked at the service layer in `personaStore.js`, not in routes or schemas. This follows the same pattern as weight-sum validation in `portfolioStore.js` (service-layer business rules, not schema rules).

### deployConfig Field Semantics

From `constants.js` lines 21–24, the `deployConfig` shape is:
```
immediateDefensivePct, initialEquityPct, broadeningPct, reservePct  — sum should equal 100
bondTarget, goldTarget, equityTarget, cashTarget, intlTarget         — allocation targets
```

The Zod schema should validate each as `z.number().min(0).max(100)` and make all fields optional — `reportBuilder.js` and the frontend consume whatever is present without strict sum enforcement at the API layer. Business-rule sum validation (like portfolio weight sum) can be added as a service-layer guard if desired, but is not required for correctness.

---

## Confidence Assessment

| Area | Confidence | Basis |
|------|------------|-------|
| No new deps needed | HIGH | Full codebase inspection; all required primitives already installed |
| Pattern to follow | HIGH | portfolioStore.js / portfolioSchema.js are direct models |
| reportBuilder change | HIGH | Source read; async persona lookup is a small, isolated change |
| Route additions | HIGH | Existing portfolio routes are the exact pattern |
| deployConfig semantics | HIGH | constants.js read directly |

---

## Sources

- `/home/claude/projects/jdsbo/APDS-complete/src/services/portfolioStore.js` — CRUD pattern, ID generation, JSON persistence
- `/home/claude/projects/jdsbo/APDS-complete/src/services/reportBuilder.js` — persona lookup logic, holdings fallback
- `/home/claude/projects/jdsbo/APDS-complete/src/config/constants.js` — PERSONAS shape, deployConfig fields
- `/home/claude/projects/jdsbo/APDS-complete/src/routes/api.js` — route patterns, parseOrThrow helper
- `/home/claude/projects/jdsbo/APDS-complete/src/schemas/portfolioSchema.js` — Zod schema pattern
- `/home/claude/projects/jdsbo/APDS-complete/src/errors/AppError.js` — error hierarchy
- `/home/claude/projects/jdsbo/APDS-complete/.planning/PROJECT.md` — constraints, out-of-scope decisions
- `/home/claude/projects/jdsbo/APDS-complete/package.json` — confirmed installed packages
