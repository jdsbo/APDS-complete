# Domain Pitfalls

**Domain:** Custom user-defined entities alongside hardcoded presets — Node.js/Express JSON-persistence API
**Researched:** 2026-04-14
**Codebase baseline:** APDS v1.0 (portfolioStore.js, reportBuilder.js, constants.js reviewed)

---

## Critical Pitfalls

Mistakes that cause silent data corruption, broken report generation, or impossible-to-recover state.

---

### Pitfall 1: Silent Preset Shadowing via ID Collision

**What goes wrong:**
`reportBuilder.js` resolves personas via `PERSONAS[personaId]` — a plain object key lookup. If a custom persona is stored with an ID that matches a preset key (`retail`, `jpm`, `blackrock`), the preset always wins silently. The user's custom persona is saved to disk but never returned by the report endpoint. No error is raised.

**Why it happens:**
The lookup `PERSONAS[personaId] ?? PERSONAS.retail` checks the in-memory constant first. Any ID generated without an explicit namespace prefix could collide with preset keys if the generator is changed, or if a future developer manually constructs an ID.

**Consequences:**
- Custom persona created successfully (201), but report always returns wrong persona data
- Data is on disk but unreachable — silent and permanent until the file is manually edited
- No indication to the caller that the wrong persona was used

**Prevention:**
- Enforce a fixed ID prefix for custom personas at creation time (e.g., `cp_`). Reject any create request where the intended ID conflicts with `Object.keys(PERSONAS)`.
- At the resolution layer in `buildReport`, check custom storage before falling back — do NOT check presets first and custom second, because presets will always match their own keys.
- Add a guard: if a requested ID matches a preset key, treat it as a preset (intentionally, not accidentally).

**Detection:**
- Defense report returns `persona.name` that does not match the name the user created
- `personas.json` contains a record that is never returned by the report endpoint

**Phase:** Must address in the persona store creation step, before the route is wired.

---

### Pitfall 2: Dual-Source Resolution Without a Unified Lookup

**What goes wrong:**
`buildReport` currently does `PERSONAS[personaId] ?? PERSONAS.retail`. When custom personas are added, a naive implementation adds a second lookup: `PERSONAS[personaId] ?? (await getCustomPersona(personaId)) ?? PERSONAS.retail`. This introduces an async call inside what was a synchronous lookup, creates two separate resolution paths that can diverge, and buries the fallback logic inside `buildReport` where it does not belong.

**Why it happens:**
The temptation is to minimally patch the existing line rather than extract a proper resolver.

**Consequences:**
- `buildReport` accumulates knowledge of two storage backends — violates single responsibility
- Future changes (e.g., a third source) require modifying `buildReport` again
- Fallback ordering is implicit and hard to test: if the custom store throws (file unreadable), does it fall through to preset? That would silently serve wrong data.
- Error from the custom store (e.g., JSON parse failure) can propagate as an unhandled rejection inside `buildReport` instead of surfacing a clean 404/500.

**Prevention:**
Extract a `resolvePersona(id)` function (in a new `personaStore.js` or `personaResolver.js`) that handles both sources with explicit precedence:
1. If `id` is a preset key → return preset immediately, no I/O
2. Else → load custom personas file, find by ID, return or throw `NotFoundError`

`buildReport` calls only `resolvePersona(id)`. It never knows about two sources.

**Detection:**
- `buildReport` imports from both `constants.js` AND the custom persona store — smell that resolution is not unified.

**Phase:** Define `resolvePersona` before writing the report route extension. Do not patch the existing line.

---

### Pitfall 3: Preset Mutation via PUT Endpoint

**What goes wrong:**
The portfolio update pattern (`updatePortfolio`) does a find-by-ID across the JSON store and throws `NotFoundError` if absent. For personas, the same pattern means a PUT to `/personas/retail` would not find `retail` in the custom JSON file and throw 404 — which looks correct but is wrong for the wrong reason. A simpler implementation might merge presets into the JSON file on first load, which would make presets editable.

**Why it happens:**
Developers copy the portfolio CRUD pattern directly. If the persona store ever initialises the JSON file with preset data as a convenience (seeding), those preset records become mutable.

**Consequences:**
- Preset `retail` persona gets a modified `capital` or `riskTolerance` — the report changes without the user intending to change a preset
- No recovery path except deleting the JSON file
- Breaking change: existing clients that expect preset behaviour get different results

**Prevention:**
- Never seed the custom personas JSON with preset data. The two sources are permanently separate.
- In the update and delete handlers, check the requested ID against `Object.keys(PERSONAS)` before any file I/O. If matched, throw a `ValidationError` with code `PRESET_IMMUTABLE` (422). Do this as the first line, before loading the file.
- Return a descriptive message: `"Preset personas cannot be modified. Create a custom persona instead."`

**Detection:**
- PUT `/personas/retail` returns 200 instead of 422
- `personas.json` file contains records with keys `retail`, `jpm`, or `blackrock`

**Phase:** Implement the preset-guard check in Phase 1 (store layer), verify with an integration test before wiring the route.

---

### Pitfall 4: Missing `deployConfig` on Custom Personas Breaks Report Generation

**What goes wrong:**
`buildReport` uses `persona.deployConfig` fields (e.g., `immediateDefensivePct`, `bondTarget`) when generating Deploy-view data. Preset personas have fully populated `deployConfig` objects. If the custom persona schema does not require or default these fields, `buildReport` will receive `undefined` values and produce `NaN` or `0` outputs silently — the report renders but with nonsense numbers.

**Why it happens:**
The Zod schema for persona creation is written to be minimal ("just name, capital, riskTolerance"), and `deployConfig` is optional. The developer assumes defaults will be handled downstream. `buildReport` does not check for missing config — it trusts the persona object is complete.

**Consequences:**
- Deploy view renders with `NaN%` or `0%` for all allocation fields
- No error is thrown; the report looks like a bug in market data
- Hard to diagnose because the stress score and regime display correctly

**Prevention:**
Two options (pick one, not both):
- **Option A (preferred):** Require `deployConfig` in the persona creation schema with a Zod `.default()` that maps `riskTolerance` to a sensible preset template. This keeps `buildReport` untouched.
- **Option B:** Add a `normalizePersona(persona)` function that fills missing `deployConfig` fields before `buildReport` uses them.

Either way, add a Zod refinement check so that `deployConfig` percentages sum to 100 at the schema level, not just in the service layer.

**Detection:**
- Deploy view shows `NaN%` or `0%` for a custom persona
- `persona.deployConfig` is `undefined` when logged in `buildReport`

**Phase:** Schema definition phase. Must be caught before the report route is extended.

---

### Pitfall 5: File Read-Modify-Write Race Condition

**What goes wrong:**
`portfolioStore.js` uses the pattern: read full file → modify in memory → write full file. This is carried from the existing implementation. Under concurrent requests (even from a single browser tab with multiple in-flight requests), two simultaneous POSTs can both read the same file state, both append their new record, and the second write overwrites the first — silently losing one record.

**Why it happens:**
Node.js `fs/promises` does not lock files. The current implementation has no concurrency guard. For portfolios this risk is low (users rarely create two portfolios simultaneously). For personas, the risk is the same but warrants explicit acknowledgment given this is a new store being built.

**Consequences:**
- Created persona appears to succeed (201 returned) but is lost on the next write
- Intermittent, difficult to reproduce
- No error or warning — the lost record simply does not appear in subsequent list responses

**Prevention:**
This is a known limitation of the JSON-file persistence pattern used throughout the project. The existing `portfolioStore.js` does not address it, and the project constraints rule out a database. Accept the risk explicitly but add a comment in the persona store:

```js
// NOTE: No file-level lock. Concurrent writes may lose records.
// Acceptable for single-user local dashboard. Replace with a DB for multi-user.
```

Do not introduce a locking library (e.g., `proper-lockfile`) unless the project scope changes — it adds operational complexity for a single-user tool.

**Detection:**
- Two simultaneous persona creates result in only one record persisted
- Intermittent missing entries in the persona list after bulk operations

**Phase:** Acknowledge in implementation comments. Flag as a known limitation in the API response on list endpoints if desired (low priority).

---

## Moderate Pitfalls

---

### Pitfall 6: `PERSONAS.retail` Fallback Masks Invalid Custom Persona IDs

**What goes wrong:**
The current line in `buildReport`:
```js
persona: PERSONAS[personaId] ?? PERSONAS.retail,
```
Falls back to `retail` for any unknown ID. When the endpoint is extended to support custom personas, an ID that genuinely does not exist (typo, deleted persona) will still return a 200 with `retail` persona data instead of a 404.

**Prevention:**
After introducing `resolvePersona(id)`, remove the `?? PERSONAS.retail` fallback. Let `resolvePersona` throw `NotFoundError` for unknown IDs. The route handler already passes errors to `next(err)`, which the global error handler maps to 404.

**Phase:** When `resolvePersona` is extracted. The fallback in `buildReport` should be deleted at that point, not left in place.

---

### Pitfall 7: ID Generation Entropy is Insufficient for Edge Cases

**What goes wrong:**
The existing ID generator pattern (`cp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`) produces IDs like `cp_1713100000000_a3f9z2`. On the same machine with a mocked or frozen `Date.now()` in tests, two creates in the same millisecond produce the same ID. The probability is low in production but test suites frequently call creates in rapid succession.

**Prevention:**
Use `crypto.randomUUID()` (available in Node.js 14.17+ without import, built-in). This is already used in similar projects and eliminates the collision risk entirely. Prefix with `cp_` for readability:
```js
import { randomUUID } from 'crypto';
const id = `cp_${randomUUID()}`;
```

**Phase:** ID generation function, defined at store creation time.

---

### Pitfall 8: `updatePortfolio` Returns Stale Data — Same Bug Risk Exists for Personas

**What goes wrong:**
In `portfolioStore.js` line 84:
```js
return updated[idx];
```
`updated[idx]` is the updated object, but `idx` was calculated from the original `all` array before spreading. This is correct coincidentally because `slice/spread` preserves positional order. However, it is fragile: if the update logic is changed to sort or reorder the array, `updated[idx]` will return the wrong record.

**Prevention:**
Return the constructed updated object directly rather than indexing the array after mutation:
```js
const updatedPersona = { ...existing, ...patch, updatedAt: new Date().toISOString() };
const updatedList = [...before, updatedPersona, ...after];
await saveJson(PERSONAS_FILE, updatedList);
return updatedPersona;
```

This is the pattern to use when building the persona store — do not copy the portfolio store's `updated[idx]` return.

**Phase:** Persona store implementation. Avoid copying the stale pattern from portfolioStore.

---

## Minor Pitfalls

---

### Pitfall 9: Persona Name Uniqueness Not Enforced

**What goes wrong:**
Two custom personas named "My Conservative Fund" can coexist because uniqueness is enforced only by the auto-generated ID. The list endpoint returns both, and the frontend (pre-built, not modifiable) may display them identically, confusing the user.

**Prevention:**
Add a uniqueness check in the create handler: load all custom personas, check if any has the same `name` (case-insensitive trim). Throw `ValidationError` if a duplicate is found. This is a service-layer rule, not a schema rule.

**Phase:** Persona store create function.

---

### Pitfall 10: `riskTolerance` as Free String Breaks `buildReport` Branching

**What goes wrong:**
If `riskTolerance` is accepted as an arbitrary string (e.g., `"yolo"` or `"very aggressive"`), any downstream logic in `stressEngine.js` or `buildInsights` that branches on `riskTolerance === 'conservative'` will silently fall through to a default path without error.

**Prevention:**
Constrain `riskTolerance` to an enum in the Zod schema:
```js
riskTolerance: z.enum(['conservative', 'moderate', 'aggressive'])
```
Check all existing preset values (`conservative`, `moderate`) and ensure the enum covers them. Adding `aggressive` is additive and safe.

**Phase:** Schema definition.

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|----------------|------------|
| Persona store creation | ID collision with preset keys | Enforce `cp_` prefix; reject preset-key IDs at creation |
| Persona store creation | Stale-return bug from portfolioStore copy-paste | Return the constructed object directly, not `updated[idx]` |
| Schema definition | Missing or partial `deployConfig` breaks Deploy view | Require `deployConfig` in schema with defaults or validator |
| Schema definition | Free-string `riskTolerance` breaks downstream branching | Use `z.enum(['conservative', 'moderate', 'aggressive'])` |
| Report route extension | Dual-source lookup inside `buildReport` | Extract `resolvePersona(id)` before touching `buildReport` |
| Report route extension | `?? PERSONAS.retail` fallback masks 404s | Delete the fallback when `resolvePersona` is wired |
| Update/Delete handlers | Preset mutation via PUT/DELETE on preset IDs | Guard with `Object.keys(PERSONAS)` check as first line |
| Update/Delete handlers | Seeding presets into JSON file makes them mutable | Never seed — two sources stay permanently separate |

---

## Sources

- Direct codebase inspection: `src/services/reportBuilder.js`, `src/services/portfolioStore.js`, `src/config/constants.js`, `src/routes/api.js`, `src/errors/AppError.js`, `src/schemas/portfolioSchema.js`
- Confidence: HIGH — all pitfalls derived from concrete code paths in the actual codebase, not hypothetical patterns
