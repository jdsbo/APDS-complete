---
phase: 06-routes-preset-protection
plan: "02"
subsystem: api
tags: [express, rest, persona, resolver, pitfall-6, notfound-error, tdd, playwright, custom-persona, defense-report]

requires:
  - phase: 05-schema-store-report-integration
    provides: resolvePersona(id), NotFoundError for unknown IDs, buildReport(personaId, overridePersona)
  - phase: 06-routes-preset-protection
    provides: ForbiddenError class, persona CRUD routes, first resolvePersona wiring (GET /personas/:id)
provides:
  - Defense-report route wired through resolvePersona (custom cp_ personas now return full reports via HTTP)
  - Silent PERSONAS.retail fallback removed from reportBuilder.js (Pitfall 6 closed at runtime)
  - E2E coverage: unknown persona → 404 NOT_FOUND; custom cp_ persona → full structured report
affects: [milestone-v1.1-completion, frontend-persona-selector, future-custom-holdings-v2]

tech-stack:
  added: []
  patterns:
    - "Route-layer persona resolution: `const persona = await resolvePersona(id); await buildReport(id, persona)` — route owns dual-source decision, buildReport stays ignorant (Pitfall 2)"
    - "Resolver-owned error path: NotFoundError from resolvePersona propagates via next(err) → errorHandler → 404 NOT_FOUND. No catch-and-fallback in route handler."
    - "Scoped retail-fallback removal: persona fallback removed (line 27) while PRESET_HOLDINGS.retail fallback on line 59 intentionally preserved (D-06, custom holdings deferred to v2)."

key-files:
  created: []
  modified:
    - src/routes/api.js
    - src/services/reportBuilder.js
    - tests/e2e.spec.mjs

key-decisions:
  - "Route handler resolves persona BEFORE calling buildReport — resolvePersona throws NotFoundError for unknown IDs, which bubbles through next(err) to errorHandler (404 NOT_FOUND). Avoids any catch-and-silent-fallback pattern."
  - "Silent `?? PERSONAS.retail` fallback removed from reportBuilder.js line 27 only. The separate `PRESET_HOLDINGS.retail` fallback on line 59 was intentionally preserved per CONTEXT.md D-06 — custom personas borrow retail's cash-only holdings template until v2 adds custom holdings."
  - "buildReport backward compatibility preserved without fallback: `overridePersona ?? PERSONAS[personaId]` works for all Phase 5 unit-test callers because `PERSONAS['retail']`, `PERSONAS['blackrock']`, `PERSONAS['jpm']` are all truthy; only callers passing an invalid preset id would break, and no such caller exists in the test suite or runtime path."
  - "Route passes `personaId` (the raw query string) AND `persona` (the resolved object) to buildReport. This keeps buildReport's signature unchanged from Phase 5 Plan 02 (personaId still drives `holdings: PRESET_HOLDINGS[personaId]` lookup)."

patterns-established:
  - "Persona-resolution-in-route: `const personaId = req.query.persona || 'retail'; const persona = await resolvePersona(personaId); await buildReport(personaId, persona);` — template for any future report-like route that accepts a persona id."
  - "Pitfall 6 closure: single source of truth for unknown-persona handling is the resolver (throws NotFoundError → 404). No silent fallback anywhere in the read path."

requirements-completed: [PERS-02]

duration: 6min
completed: 2026-04-18
---

# Phase 6 Plan 02: Defense-Report Resolver Wiring + Silent Fallback Removal Summary

**GET /api/defense-report now resolves via resolvePersona (preset + custom + 404) and reportBuilder.js no longer silently masks unknown persona IDs with retail.**

## Performance

- **Duration:** ~6 min (2026-04-18T14:45:14Z → 2026-04-18T14:50:57Z)
- **Started:** 2026-04-18T14:45:14Z
- **Completed:** 2026-04-18T14:50:57Z
- **Tasks:** 1 TDD task (RED + GREEN commits)
- **Files modified:** 3 (api.js, reportBuilder.js, e2e.spec.mjs)
- **Files created:** 0 (this SUMMARY.md excluded from the count)

## Accomplishments

- **Defense-report route wired through resolver.** `GET /api/defense-report` now calls `resolvePersona(personaId)` FIRST, receives the resolved persona (preset OR custom), and passes it to `buildReport(personaId, persona)` as the `overridePersona` arg. Unknown IDs surface as 404 NOT_FOUND via the resolver's `NotFoundError` → existing `errorHandler` middleware.
- **Pitfall 6 closed at runtime.** Removed the silent `?? PERSONAS.retail` fallback from `src/services/reportBuilder.js` line 27. The resolver is now the sole source of truth for unknown persona handling; `buildReport` only falls back to `PERSONAS[personaId]` when called with a known preset id and no override (every legacy caller).
- **Custom-persona defense-report verified end-to-end.** New Playwright test creates a cp_ persona via `POST /api/personas`, fetches `GET /api/defense-report?persona=cp_...`, and verifies `persona.id`, `persona.name`, `persona.capitalLabel ($7M)`, `persona.deployConfig.immediateDefensivePct`, and `signals.length === 5` all match the custom persona data. Cleanup via `DELETE /api/personas/:id` in `finally`.
- **PRESET_HOLDINGS.retail fallback preserved** (line 59 unchanged). Custom personas intentionally borrow retail's cash-only holdings template — custom holdings are deferred to v2 (PROJECT.md Out of Scope).
- **Phase 5 unit regression matrix green**: 78/78 `npm run test:unit` tests still pass. `tests/reportBuilder.test.mjs` (10 scenarios including `buildReport('retail')`, `buildReport(custom.id, customPersona)`, and edge-case override checks) all pass without modification because every caller either passes a valid preset id OR a valid override.

## Task Commits

1. **Task 1 (RED): Update unknown-persona test + add custom-persona defense-report test** — `c20c3a4` (test)
   - `tests/e2e.spec.mjs`: Replaced legacy `"unknown persona falls back to retail"` test (expected 200 + `body.persona.id === 'retail'`) with `"unknown persona returns 404 NOT_FOUND (no silent retail fallback)"` (expects 404 + `body.code === 'NOT_FOUND'`).
   - Added new `"custom cp_ persona returns full report with custom persona data"` test that exercises the full POST-persona → GET-defense-report → DELETE-persona lifecycle with `runId = Date.now()` suffix for run-to-run isolation.
   - Note: the RED commit shows `create mode 100644 tests/e2e.spec.mjs` with 620 insertions because the file was previously untracked (visible as `?? tests/e2e.spec.mjs` in pre-execution `git status`). This plan inherited an untracked state from prior work; the first commit that touched the file necessarily added it to the index.
2. **Task 1 (GREEN): Wire defense-report through resolvePersona + remove silent retail fallback** — `8daf00f` (feat)
   - `src/routes/api.js` (lines 111-120): `/defense-report` handler now resolves persona via `resolvePersona(personaId)` and passes both `personaId` and the resolved `persona` to `buildReport`.
   - `src/services/reportBuilder.js` line 27: `persona: overridePersona ?? PERSONAS[personaId] ?? PERSONAS.retail` → `persona: overridePersona ?? PERSONAS[personaId]` (silent-fallback removal).
   - `PRESET_HOLDINGS.retail` on line 59 unchanged.

## Files Created/Modified

- **`src/routes/api.js`** — `/defense-report` handler rewritten (8 lines). Now calls `await resolvePersona(personaId)` BEFORE `await buildReport(personaId, persona)`. Existing `resolvePersona` import from Plan 06-01 reused (no new import needed). Phase 6 now has **2** `await resolvePersona` call sites (GET /personas/:id + GET /defense-report) per the verification matrix.
- **`src/services/reportBuilder.js`** — Line 27 trimmed: `persona: overridePersona ?? PERSONAS[personaId] ?? PERSONAS.retail` → `persona: overridePersona ?? PERSONAS[personaId]`. No other changes. `PRESET_HOLDINGS.retail` on line 59 preserved.
- **`tests/e2e.spec.mjs`** — Legacy silent-fallback test replaced with 404 assertion + new cp_ defense-report end-to-end test added. 2 tests changed, net +1 test in the `API: Defense Report` block (15 → 16 tests).

## Decisions Made

- **Resolve-then-build order:** The route calls `resolvePersona` first so that a `NotFoundError` short-circuits before `buildReport` ever touches market data (`getQuotes()`). Saves an upstream round-trip on invalid requests and produces a clean 404 with no partial report leakage.
- **Pass both `personaId` and `persona` to buildReport:** `buildReport(personaId, persona)` keeps the Phase 5 Plan 02 signature intact. `personaId` is still needed inside buildReport for the `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` lookup. Changing to a single `persona`-object arg would break that lookup and the custom-holdings v2 path.
- **Keep the holdings fallback, lose the persona fallback:** Two `retail` fallbacks existed in reportBuilder — one on line 27 (persona) and one on line 59 (holdings). The plan surgically removed line 27's fallback (Pitfall 6) while preserving line 59's fallback (D-06 — custom persona holdings are an explicit v2 scope item). The two fallbacks look similar but have different rationales.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **Pre-existing E2E failures (all 8 documented in `.planning/phases/06-routes-preset-protection/deferred-items.md`):** The full Playwright run (`e2e.spec.mjs` + `personas.spec.mjs` + `security.spec.mjs`) reported 77 passed / 8 failed. Every failing test was already documented as pre-existing by Plan 06-01:
  - 2 × `security.spec.mjs` RateLimit-header format drift (express-rate-limit v7→v8 policy-token format)
  - 1 × `e2e.spec.mjs` `/api/health` sandbox flakiness (upstream Yahoo Finance unreachable returns 503)
  - 5 × `e2e.spec.mjs` portfolio/watchlist POST validation (expect 400 but Phase 3 upgraded to 422 VALIDATION_ERROR)
  - None of these failures touch persona or defense-report code. The two new tests added here (`unknown persona returns 404` and `cp_ persona returns full report`) both passed GREEN. The 16-test `API: Defense Report` block is fully green (16/16). The 17-test `personas.spec.mjs` suite is still fully green (17/17, no regression from Plan 06-01).

## User Setup Required

None — pure server-side route + service layer change. No new env vars, no external services, no secrets.

## Next Phase Readiness

**Phase 6 is COMPLETE with Plan 06-02.**

- Milestone v1.1 Custom Personas: all PERS-* and PRES-* requirements delivered across Phases 5 & 6.
- Pitfall 6 closed at runtime (unknown IDs → 404, never silent retail).
- Frontend persona selector (if updated in v1.2) has the combined `GET /api/personas` list (from 06-01) AND working defense-report fetch for any `cp_` id (from this plan).

**Blockers for future work:** None.

**Recommended cleanup follow-up (separate plan):** The 8 pre-existing failures in `deferred-items.md` are mechanical test updates totaling ~8 lines. They do NOT block v1.1 completion but should be addressed in a small standalone cleanup plan before v1.2 work begins to restore a fully green Playwright baseline.

## Self-Check: PASSED

Verified every acceptance criterion from the plan and every verification step from `<verification>`:

**Files present (all paths absolute):**

- `/home/claude/projects/jdsbo/APDS-complete/src/routes/api.js` — FOUND (modified, 306 LOC, 2 resolvePersona call sites)
- `/home/claude/projects/jdsbo/APDS-complete/src/services/reportBuilder.js` — FOUND (modified, silent fallback removed on line 27)
- `/home/claude/projects/jdsbo/APDS-complete/tests/e2e.spec.mjs` — FOUND (1 test replaced, 1 test added)

**Commits present:**

- `c20c3a4` (RED): `test(06-02): update unknown-persona test + add custom-persona defense-report test` — FOUND in git log
- `8daf00f` (GREEN): `feat(06-02): wire defense-report through resolvePersona + remove silent retail fallback` — FOUND in git log

**Grep verifications (all criteria from `<acceptance_criteria>` and `<verification>`):**

- `grep -c "await resolvePersona(personaId)" src/routes/api.js` = **1** ✓
- `grep -c "await buildReport(personaId, persona)" src/routes/api.js` = **1** ✓
- `grep -c "import.*resolvePersona" src/routes/api.js` = **1** ✓ (>= 1 required)
- `grep -c "await resolvePersona" src/routes/api.js` (phase total) = **2** ✓ (1 from Plan 06-01 + 1 from this plan)
- `grep -c "PERSONAS.retail" src/services/reportBuilder.js` = **0** ✓ (silent fallback removed — Pitfall 6)
- `grep -c "overridePersona ?? PERSONAS\[personaId\]" src/services/reportBuilder.js` = **1** ✓
- `grep -c "PRESET_HOLDINGS.retail" src/services/reportBuilder.js` = **1** ✓ (D-06 preserved)
- `grep -c "unknown persona returns 404" tests/e2e.spec.mjs` = **1** ✓
- `grep -c "cp_ persona returns full report" tests/e2e.spec.mjs` = **1** ✓
- `grep -c "falls back to retail" tests/e2e.spec.mjs` = **0** ✓ (legacy text removed)
- `grep -c "expect(res.status()).toBe(404)" tests/e2e.spec.mjs` = **2** ✓ (1 in existing portfolio test + 1 new persona test)

**Plan-provided verification one-liner:**

```
WIRING_OK
```

Emitted — all 7 grep assertions in `<verify><automated>` passed.

**Test runs:**

- `npm run test:unit` → **78/78 pass** (Phase 5 baseline preserved) ✓
- `npx playwright test tests/e2e.spec.mjs -g "API: Defense Report"` → **16/16 pass** (includes the 2 new tests and the 3 existing preset tests retail/blackrock/jpm) ✓
- `npx playwright test tests/e2e.spec.mjs -g "unknown persona returns 404|cp_ persona returns full report"` → **2/2 pass** ✓
- `npx playwright test tests/personas.spec.mjs` → **17/17 pass** (no regression from Plan 06-01) ✓
- Full Playwright run → **77 passed, 8 failed**, all 8 failures documented as pre-existing in `deferred-items.md` (rate-limit v8 format drift, health env flakiness, Phase 3 400→422 contract upgrade). None involve persona or defense-report code.

**Manual end-to-end verification (before committing GREEN):**

- `GET /api/defense-report?persona=totally-unknown-id-12345` → 404 `{"status":404,"message":"Persona totally-unknown-id-12345 not found","code":"NOT_FOUND",...}` ✓
- `GET /api/defense-report?persona=retail` → 200 with `persona.id: retail, persona.name: Retail Investor` ✓
- `POST /api/personas {name,capital:7e6,moderate,retail}` → 201 `{id: cp_..., capitalLabel: "$7M", deployConfig: {...9 fields...}}` ✓
- `GET /api/defense-report?persona=cp_...` → 200 with `persona.name: Manual Test ..., persona.capitalLabel: $7M, signals.length: 5` ✓
- `DELETE /api/personas/cp_...` → 204 ✓

All success criteria met. No deviations. No scope creep. No CLAUDE.md rules violated (2-space indent preserved, ES modules preserved, try/catch in route handler, immutable object updates, no `req` mutation, no hardcoded secrets).

---
*Phase: 06-routes-preset-protection*
*Completed: 2026-04-18*
