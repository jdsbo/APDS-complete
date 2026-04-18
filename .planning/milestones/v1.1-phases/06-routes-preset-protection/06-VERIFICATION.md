---
phase: 06-routes-preset-protection
verified: 2026-04-18T14:58:00Z
status: passed
score: 5/5 must-haves verified
requirements_coverage:
  - id: PERS-02
    status: satisfied
    evidence: "GET /api/personas returns array with isPreset tag (api.js:252-260); verified via Playwright test 1 pass; manual curl returns 3 presets with isPreset:true"
  - id: PERS-03
    status: satisfied
    evidence: "PUT /api/personas/:id returns 200 with updated persona for custom ids (api.js:281-292); verified via Playwright test 10 pass; manual curl shows name update + updatedAt refresh"
  - id: PERS-04
    status: satisfied
    evidence: "DELETE /api/personas/:id returns 204 empty body and persona removed (api.js:294-304); verified via Playwright test 14 pass; manual curl shows 204 + subsequent 404"
  - id: PRES-01
    status: satisfied
    evidence: "PUT /api/personas/retail|blackrock|jpm returns 403 PRESET_IMMUTABLE (api.js:283-285); guard is FIRST statement before parseOrThrow + updatePersona; verified via Playwright tests 11-13; manual curl returns {status:403, code:PRESET_IMMUTABLE}"
  - id: PRES-02
    status: satisfied
    evidence: "DELETE /api/personas/retail|blackrock|jpm returns 403 PRESET_IMMUTABLE (api.js:296-298); guard is FIRST statement before deletePersona; verified via Playwright tests 15-17; manual curl returns {status:403, code:PRESET_IMMUTABLE}"
---

# Phase 6: Routes + Preset Protection Verification Report

**Phase Goal:** All persona CRUD operations are available via REST endpoints, and preset personas are immutable — any write attempt returns a clear 403 error.

**Verified:** 2026-04-18T14:58:00Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths (from ROADMAP Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | GET /api/personas returns an array containing all three preset personas (isPreset:true) and all custom personas in a single response | VERIFIED | api.js:252-260 merges `Object.values(PERSONAS).map(p => ({...p, isPreset:true}))` with `(await getPersonas()).map(p => ({...p, isPreset:false}))`. Playwright test "returns array with presets first" passes (17/17 suite green). Curl: `length:3 presets:3 ids[0-2]:retail,blackrock,jpm` |
| 2 | PUT /api/personas/cp_abc123 with valid fields updates the stored persona and returns the updated object | VERIFIED | api.js:281-292 handler calls `parseOrThrow(personaUpdateSchema, req.body)` then `updatePersona(id, patch)` and returns 200 with updated object. Playwright test "200 on custom persona update — name + updatedAt refreshed" passes. Curl shows name:"Renamed" + refreshed updatedAt |
| 3 | DELETE /api/personas/cp_abc123 removes the persona from data/personas.json and returns 204 | VERIFIED | api.js:294-304 handler calls `deletePersona(id)` then `res.status(204).end()`. Playwright test "204 no-content on custom persona delete; subsequent GET returns 404" passes. Curl returns status:204 with empty body, subsequent GET returns 404 |
| 4 | PUT /api/personas/retail returns 403 with a PRESET_IMMUTABLE error code — no file I/O occurs | VERIFIED | api.js:283-285 — preset guard is FIRST statement inside try block, BEFORE parseOrThrow (line 286) and BEFORE updatePersona (line 287). ForbiddenError class (AppError.js:33-37) carries {statusCode:403, code:'PRESET_IMMUTABLE'}. Playwright tests 11-13 for retail/blackrock/jpm all pass. Curl: `{"status":403,"message":"Preset personas cannot be modified","code":"PRESET_IMMUTABLE"}` |
| 5 | DELETE /api/personas/blackrock returns 403 with a PRESET_IMMUTABLE error code — no file I/O occurs | VERIFIED | api.js:296-298 — preset guard is FIRST statement inside try block, BEFORE deletePersona (line 299). ForbiddenError throws before any store call. Playwright tests 15-17 for retail/blackrock/jpm all pass. Curl: `{"status":403,"message":"Preset personas cannot be deleted","code":"PRESET_IMMUTABLE"}` |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|---------|----------|--------|---------|
| src/errors/AppError.js | ForbiddenError class (403, PRESET_IMMUTABLE) | VERIFIED | Lines 33-37: `export class ForbiddenError extends AppError { constructor(message = 'Forbidden') { super(message, 403, 'PRESET_IMMUTABLE'); } }`. All 5 exported classes present (AppError, NotFoundError, ValidationError, UpstreamError, ForbiddenError). 37 LOC total. |
| src/routes/api.js | Five persona CRUD routes + preset guard | VERIFIED | 306 LOC. All 5 routes present: GET /personas (L252), GET /personas/:id (L262), POST /personas (L271), PUT /personas/:id (L281), DELETE /personas/:id (L294). Under new `// ─── Personas ───` section (L250). Preset guard appears twice (L283, L296). `new ForbiddenError` x2 (L284, L297). `res.status(204).end()` x1 (L300). Existing portfolio (6), watchlist (5), defense-report (1) routes untouched. |
| src/services/reportBuilder.js | Pitfall 6 fix — remove retail fallback | VERIFIED | 64 LOC (was 65 after 1-char deletion). Line 27: `persona: overridePersona ?? PERSONAS[personaId]` (retail fallback removed). Line 59: `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` preserved (D-06 intentional). `grep -c "PERSONAS.retail" = 0`. |
| tests/personas.spec.mjs | Playwright E2E coverage | VERIFIED | 291 lines, 17 tests across 5 describe blocks. 12 occurrences of PRESET_IMMUTABLE. 8 assertions of `toBe(403)`. 2 assertions of `toBe(201)`. 1 assertion of `toBe(204)`. 3 assertions of `toBe(422)`. 2 assertions of `toBe(404)`. Uses `runId = Date.now()` for run-to-run isolation + `safeDelete` helper. |
| tests/e2e.spec.mjs | Updated defense-report tests | VERIFIED | Line 92: `'unknown persona returns 404 NOT_FOUND (no silent retail fallback)'` — replaces legacy `'falls back to retail'` (0 matches). Line 100: `'custom cp_ persona returns full report with custom persona data'` — new test exercising POST→GET→DELETE lifecycle with assertions on persona.id, name, capitalLabel ($7M), deployConfig, signals.length===5. |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| api.js PUT/DELETE /personas/:id | ForbiddenError | `Object.keys(PERSONAS).includes(req.params.id)` → `throw new ForbiddenError(...)` | WIRED | Guard check at lines 283 + 296 followed immediately by `throw new ForbiddenError(...)` at lines 284 + 297. Guard is FIRST statement inside try block — no parseOrThrow + no store call precede it. |
| api.js POST /personas + PUT /personas/:id | Zod schemas | `parseOrThrow(personaCreateSchema | personaUpdateSchema, req.body)` | WIRED | Line 273: `parseOrThrow(personaCreateSchema, req.body)`. Line 286: `parseOrThrow(personaUpdateSchema, req.body)`. Schemas imported from `../schemas/personaSchema.js` (line 24). Helper defined at api.js:29 — throws ValidationError on ZodError. |
| api.js GET /personas | PERSONAS + personaStore.getPersonas | `[...presets, ...custom]` with isPreset tags | WIRED | Line 254-256: `const presets = Object.values(PERSONAS).map(p => ({ ...p, isPreset: true })); const custom = (await getPersonas()).map(p => ({ ...p, isPreset: false })); res.json([...presets, ...custom]);`. Immutable spread pattern matches CLAUDE.md conventions. |
| api.js /defense-report handler | resolvePersona(id) | `const persona = await resolvePersona(id); await buildReport(id, persona)` | WIRED | Line 113-115: `const personaId = req.query.persona || 'retail'; const persona = await resolvePersona(personaId); const report = await buildReport(personaId, persona);`. Resolver import at line 18. NotFoundError propagates through `next(err)` → errorHandler → 404 NOT_FOUND. |
| reportBuilder.js persona resolution | PERSONAS[personaId] (no retail fallback) | `overridePersona ?? PERSONAS[personaId]` | WIRED | Line 27: `persona: overridePersona ?? PERSONAS[personaId],`. Prior `?? PERSONAS.retail` fallback removed. `grep -c "PERSONAS.retail" src/services/reportBuilder.js = 0` (Pitfall 6 closed). |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| api.js GET /personas | `presets` + `custom` arrays | `Object.values(PERSONAS)` (constants.js — 3 hardcoded personas) + `await getPersonas()` (data/personas.json via personaStore) | Yes — presets always return 3 items; custom array populated from file reads | FLOWING |
| api.js GET /personas/:id | `persona` object | `await resolvePersona(id)` — preset hit OR getPersona DB read OR throws NotFoundError | Yes — resolver is single-source-of-truth; curl confirmed real data for both preset and cp_ ids | FLOWING |
| api.js POST /personas | `persona` object | `await createPersona(input)` — writes to data/personas.json and returns full shape with cp_ id, capitalLabel, deployConfig, createdAt, updatedAt | Yes — curl confirmed creation with real id `cp_a03cdd85-...`, capitalLabel `$5M`, full 9-field deployConfig | FLOWING |
| api.js PUT /personas/:id | `updated` object | `await updatePersona(id, patch)` — writes to data/personas.json and returns full updated shape with refreshed updatedAt | Yes — curl confirmed PUT returned name:"Renamed" with refreshed updatedAt | FLOWING |
| api.js /defense-report | `report` object | `await buildReport(personaId, persona)` — pulls quotes from marketData, computes stress via stressEngine, composes report | Yes — curl confirmed custom persona defense-report returned persona.id=cp_..., name=Renamed, capitalLabel=$5M, signals.length=5 | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| GET /api/personas returns array with 3 presets | `curl -s http://localhost:5000/api/personas` → parse | `length:3 presets:3 ids[0-2]:retail,blackrock,jpm` | PASS |
| PUT /api/personas/retail returns 403 PRESET_IMMUTABLE | `curl -X PUT -d '{"name":"Hacked"}' /api/personas/retail` | `status=403, body.code=PRESET_IMMUTABLE, message="Preset personas cannot be modified"` | PASS |
| DELETE /api/personas/blackrock returns 403 PRESET_IMMUTABLE | `curl -X DELETE /api/personas/blackrock` | `status=403, body.code=PRESET_IMMUTABLE, message="Preset personas cannot be deleted"` | PASS |
| GET /api/defense-report?persona=unknown returns 404 | `curl /api/defense-report?persona=totally-unknown-id` | `status=404, body.code=NOT_FOUND, message="Persona totally-unknown-id not found"` | PASS |
| Full CRUD lifecycle: POST → PUT → defense-report → DELETE → 404 | 5 curl calls chained | Create returns cp_ id + capitalLabel `$5M`; PUT updates name:"Renamed"; defense-report returns persona.id=cp_..., signals=5; DELETE returns 204; subsequent GET returns 404 | PASS |
| `npm run test:unit` | `npm run test:unit 2>&1` | `# tests 78 # pass 78 # fail 0 # duration_ms 1975` | PASS |
| Playwright personas.spec.mjs | `npx playwright test tests/personas.spec.mjs` | `17 passed (1.2s)` | PASS |
| Playwright Defense Report suite | `npx playwright test tests/e2e.spec.mjs -g "API: Defense Report"` | `16 passed (2.0s)` — includes new unknown-404 test + new custom-persona test | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| PERS-02 | 06-01, 06-02 | User can list all personas (presets + custom) via a single endpoint | SATISFIED | api.js:252-260 GET /personas returns combined array with isPreset tags. Playwright test 1 pass (17/17). Behavioral spot-check returned 3 presets + 0 custom at verification time; custom list flow proven via tests 3 and 10. |
| PERS-03 | 06-01 | User can update a custom persona's fields | SATISFIED | api.js:281-292 PUT /personas/:id returns 200 with updated object. Guard ensures only custom IDs reach updatePersona. Playwright test 10 pass. Curl confirmed PUT returns name:"Renamed" + refreshed updatedAt. |
| PERS-04 | 06-01 | User can delete a custom persona | SATISFIED | api.js:294-304 DELETE /personas/:id returns 204 empty body. Guard ensures only custom IDs reach deletePersona. Playwright test 14 pass. Curl confirmed DELETE→204→subsequent GET→404. |
| PRES-01 | 06-01 | Editing a preset persona (retail, jpm, blackrock) returns 403 Forbidden | SATISFIED | api.js:283-285 — guard is FIRST statement inside PUT try block, BEFORE parseOrThrow and BEFORE updatePersona call (no file I/O). ForbiddenError at AppError.js:33-37 with statusCode=403, code='PRESET_IMMUTABLE'. Playwright tests 11-13 pass (all three presets). Curl: 403 + {code:PRESET_IMMUTABLE}. |
| PRES-02 | 06-01 | Deleting a preset persona returns 403 Forbidden | SATISFIED | api.js:296-298 — guard is FIRST statement inside DELETE try block, BEFORE deletePersona call (no file I/O). Playwright tests 15-17 pass (all three presets). Curl: 403 + {code:PRESET_IMMUTABLE}. |

**Coverage:** 5/5 required requirements satisfied. No orphaned requirements for Phase 6.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | No TODO/FIXME/XXX/HACK/PLACEHOLDER in modified files | — | None |
| — | — | No console.log in production code (api.js, AppError.js, reportBuilder.js) | — | None |
| — | — | No empty returns (`return null|{}|[]`) in route handlers | — | None |
| — | — | No stub data flows — all routes wire to real store functions + propagate errors via next(err) | — | None |

**Note:** Pre-existing 8 E2E failures in security.spec.mjs (rate-limit header drift) and e2e.spec.mjs (Phase 3 400→422 contract gap, health endpoint env flakiness) are documented in `.planning/phases/06-routes-preset-protection/deferred-items.md` and confirmed unrelated to Phase 6 via `git stash` regression test. Outside Phase 6 scope.

### Human Verification Required

None — all success criteria fully automated via Playwright + curl smoke tests. No UI/frontend changes (per PROJECT.md constraint: backend-only for this milestone).

### Gaps Summary

No gaps. Phase 6 goal achieved:

- All 5 persona CRUD REST endpoints live and functional (GET list, GET by id, POST, PUT, DELETE)
- Preset immutability enforced via first-statement guard that runs BEFORE any file I/O
- ForbiddenError class exports carry correct statusCode (403) and code ('PRESET_IMMUTABLE')
- Combined GET /personas list merges presets (isPreset:true) + custom (isPreset:false) per contract
- Defense-report wired through resolvePersona for custom cp_ ids (Pitfall 6 closed)
- Silent `PERSONAS.retail` fallback removed from reportBuilder.js line 27 — unknown IDs now surface as 404 NOT_FOUND
- PRESET_HOLDINGS.retail fallback on line 59 preserved (D-06 intentional — custom holdings deferred to v2)
- 17/17 personas.spec.mjs pass; 16/16 Defense Report suite pass (including 2 new Phase 6 tests); 78/78 unit tests pass (no regression from Phase 5 baseline)

**Commits landed on main:**
- `ccb5f8c` test(06-01): add failing E2E tests for persona CRUD + preset guards
- `a316929` feat(06-01): implement persona CRUD routes with preset guard
- `51ade51` docs(06-01): complete persona CRUD routes + preset guard plan
- `c20c3a4` test(06-02): update unknown-persona test + add custom-persona defense-report test
- `8daf00f` feat(06-02): wire defense-report through resolvePersona + remove silent retail fallback
- `6f55675` docs(06-02): complete defense-report resolver wiring plan

Milestone v1.1 Custom Personas: all 11 requirements (PERS-01..05, PRES-01..02, RPT-01..02, PVAL-01..02) delivered across Phases 5 + 6.

---

*Verified: 2026-04-18T14:58:00Z*
*Verifier: Claude (gsd-verifier)*
