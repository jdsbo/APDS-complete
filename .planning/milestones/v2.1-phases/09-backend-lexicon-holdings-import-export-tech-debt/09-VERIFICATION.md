---
phase: 09-backend-lexicon-holdings-import-export-tech-debt
verified: 2026-04-19T01:43:28Z
status: passed
score: 5/5 success criteria verified, 13/13 requirement IDs verified
---

# Phase 9: Backend — Lexicon, Holdings, Import/Export, Tech Debt — Verification Report

**Phase Goal:** Backend gains finance-tuned sentiment scoring (Loughran-McDonald lexicon), supports user-defined holdings on custom personas, enables persona portability via JSON import/export, and resolves the v2.0 audit's backend integration gap (DEBT-02: custom personas no longer silently fall back to retail PRESET_HOLDINGS).
**Verified:** 2026-04-19T01:43:28Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths (Success Criteria from ROADMAP.md)

| #   | Truth (Success Criterion)                                                                                                                                                        | Status     | Evidence                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `/api/signals/:ticker` returns a `lexiconSource` array; LM examples score correctly (litigious → bearish, robust earnings → bullish, uncertain → neutral)                        | VERIFIED   | signalService.js:84-122 returns `{netScore, kwScore, lmScore, lexiconSource, lmCategories}`; getSignalForTicker envelope includes `lexiconSource` (line 225). Behavioral check: `litigious risk` → bearish (-8), `robust earnings beat` → bullish (13), `uncertain outlook` → neutral (0). E2E tests/signals.spec.mjs:93 asserts envelope contains lexiconSource array. |
| 2   | POST/PUT `/api/personas` accepts optional `holdings` field that validates weight-sum 1.0 ± 0.01 and is persisted in `data/personas.json`                                        | VERIFIED   | personaSchema.js:28 adds optional `holdings: z.array(holdingSchema).optional()`; personaStore.js:88-99 validates sum 1.0 ± 0.01 via `assertValidHoldingsSum`; createPersona (line 116) + updatePersona (line 156) both call validator; conditional spread (line 134, 183) persists only when explicit. |
| 3   | GET `/api/defense-report?persona=cp_*` derives holdings from persona's own `holdings` (when present) instead of falling back to `PRESET_HOLDINGS.retail`                         | VERIFIED   | reportBuilder.js:26-52 implements 3-step precedence; no silent `PRESET_HOLDINGS.retail` fallback. Behavioral check: custom persona with explicit holdings → `persona_holdings`, custom without → `deploy_config_fallback` (SPY,TLT,GLD,CASH), preset retail → `preset_holdings` (CASH). forecast.js:108-117 mirrors precedence. |
| 4   | GET `/api/personas/export` downloads a JSON file (Content-Disposition attachment) containing all custom personas with presets excluded                                           | VERIFIED   | personasImportExport.js:30-46 sets `Content-Disposition: attachment; filename="apds-personas-{YYYY-MM-DD}.json"`; calls getPersonas() which returns ONLY custom cp_* records (presets never in store, personaStore.js:1-5). Envelope `{schemaVersion: 1, exportedAt, count, personas}`. |
| 5   | POST `/api/personas/import` ingests exported JSON, regenerates `cp_*` IDs, appends "(imported)" suffix on duplicate names, returns `{imported, skipped, errors}` partial-failure summary | VERIFIED   | personasImportExport.js:49-102: stripServerGeneratedFields removes id/createdAt/updatedAt/capitalLabel/deployConfig BEFORE validation (line 71); resolveUniqueName applies `(imported)`, `(imported 2)`, `(imported 3)` chain (personaImportSchema.js:55-66); createPersona regenerates cp_* ID; partial failure catch-and-continue (line 86-93) → always 200 with summary. |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | ------- | ------ | ------- |
| `src/data/loughran-mcdonald-lexicon.json` | LM lexicon with 6 categories, ≤2MB, lowercase, single-token | VERIFIED | 2,396 bytes (well under 2MB); keys = `version, positive, negative, uncertainty, litigious, modalStrong, modalWeak`; all lowercase, all single-token, no duplicates, contains `beat`/`robust`/`profit` in positive, `lawsuit`/`litigate` in litigious, `uncertain` in uncertainty. |
| `scripts/build-lm-lexicon.mjs` | One-shot SRAF CSV → JSON build script | VERIFIED | 88 lines; parseCsv + category flag extraction + dedupe + sort + writeFileSync; uses only Node built-ins. |
| `src/services/signalService.js` | scoreSentiment returns `{netScore, kwScore, lmScore, lexiconSource, lmCategories}`; LM_WEIGHT export; envelope carries lexiconSource | VERIFIED | Line 33 exports `LM_WEIGHT = 2`; lines 84-122 return object shape; aggregateScore (line 153-164) accumulates lexiconSource + lmCategories; getSignalForTicker envelope branches (line 204 unavailable, line 225 live) both include lexiconSource. |
| `src/schemas/holdingSchema.js` | Shared Zod holdingSchema (single source of truth) | VERIFIED | Extracted module with `export const holdingSchema`; imported by BOTH portfolioSchema.js (line 6) AND personaSchema.js (line 13). No inline definition remains. |
| `src/schemas/personaSchema.js` | personaCreateSchema + personaUpdateSchema accept optional `holdings` | VERIFIED | Line 28 adds `holdings: z.array(holdingSchema).optional()`; line 36 extends personaUpdateSchema with `holdings.nullable()` to enable explicit clear-via-null PATCH. |
| `src/services/personaStore.js` | createPersona/updatePersona validate weight-sum 1.0 ± 0.01 when holdings present | VERIFIED | `assertValidHoldingsSum` helper (line 88-99) with 0.01 tolerance; createPersona (line 116) + updatePersona (line 156) both invoke. Null-clear path (line 168-172) properly drops holdings key from persisted record. |
| `src/services/holdingsDerivation.js` | Shared holdingsFromDeployConfig + isAllCash helpers | VERIFIED | Module exports both; imported by reportBuilder.js (line 8) AND forecast.js (line 34) — single source of truth prevents drift. |
| `src/services/reportBuilder.js` | 3-step precedence; holdingsSource observability field; NO silent retail fallback | VERIFIED | Lines 26-52 implement 3-step precedence (persona.holdings → preset → deployConfig → defensive empty); lines 88-89 expose `holdings` + `holdingsSource`. Old `?? PRESET_HOLDINGS.retail` line fully removed (grep returns 0 matches outside comments). |
| `src/routes/forecast.js` | /persona/:id uses persona.holdings as Step 1 | VERIFIED | Lines 100-117: 3-step chain (persona.holdings → preset non-CASH → deployConfig); emits `holdingsSource` on response envelope (line 126). |
| `src/routes/personasImportExport.js` | GET /export + POST /import with Content-Disposition, rate limit, size cap, partial-failure summary | VERIFIED | Both handlers present; Content-Disposition header (line 41); importLimiter middleware applied (line 49); MAX_IMPORT_SIZE=200 (line 20) with 413 IMPORT_TOO_LARGE return (line 57-61); partial failure summary (line 97). |
| `src/routes/index.js` | personasImportExport mounted BEFORE personas | VERIFIED | Line 27 mounts personasImportExport; line 28 mounts personas. Critical ordering comment explains the `/export` vs `/:id` capture risk. |
| `src/schemas/personaImportSchema.js` | Union schema + stripServerGeneratedFields + resolveUniqueName | VERIFIED | importBodySchema accepts envelope OR bare array (union at line 25); SERVER_FIELDS list includes id/createdAt/updatedAt/capitalLabel/deployConfig; resolveUniqueName implements (imported), (imported 2), (imported 3) chain with case-insensitive comparison. |
| `src/middleware/rateLimiter.js` | importLimiter at 5/min per IP with NODE_ENV=test skip | VERIFIED | Lines 43-50: 5/min with `skip: () => process.env.NODE_ENV === 'test'`. |
| `tests/lmLexicon.test.mjs` | Invariant tests for LM shape + size + case + single-token | VERIFIED | Registered in package.json test:unit; 204 unit tests pass including lexicon shape suite. |
| `tests/personaImportExport.test.mjs` | Unit tests for import helpers | VERIFIED | Registered in package.json test:unit; resolveUniqueName chain, stripServerGeneratedFields, importBodySchema union coverage. |
| `tests/personaImportExport.spec.mjs` | E2E coverage for export + import + size limit + duplicate suffix | VERIFIED | Content-Disposition (line 18), schemaVersion (line 29), duplicate suffix (imported), (imported 2), (imported 3) (lines 131-164), IMPORT_TOO_LARGE (line 171-183). |
| `tests/reports.spec.mjs` | E2E for /api/defense-report 3-step precedence | VERIFIED | File created; 4 `holdingsSource` assertions (preset retail, preset blackrock, explicit holdings, deploy_config_fallback). |
| `tests/signals.spec.mjs` | E2E for lexiconSource on /api/signals/:ticker | VERIFIED | Lines 51 (toMatchObject) + 93 (LM-04 dedicated test) assert body.lexiconSource is an array of valid dictionary names. |
| `tests/reportBuilder.test.mjs` | Rewritten in same commit as reportBuilder.js fix | VERIFIED | Old `holdings remain PRESET_HOLDINGS.retail` test fully removed; new DEBT-02 + PHLD-03 + preset-regression tests present (lines 114, 133, 151, 161); `holdingsSource` added to EXPECTED_REPORT_KEYS (line 14). |
| `tests/personas.spec.mjs` | E2E holdings CRUD through /api/personas | VERIFIED | `test.describe('API: Holdings on custom personas (PHLD-01 end-to-end)', ...)` at line 295; POST with holdings, POST sum!=1.0 rejection, PUT with null clear. |

### Key Link Verification (Wiring)

| From | To | Via | Status | Details |
| ---- | --- | --- | ------ | ------- |
| `src/schemas/portfolioSchema.js` | `src/schemas/holdingSchema.js` | named import | WIRED | Line 6: `import { holdingSchema } from './holdingSchema.js'` |
| `src/schemas/personaSchema.js` | `src/schemas/holdingSchema.js` | named import | WIRED | Line 13: `import { holdingSchema } from './holdingSchema.js'` |
| `src/services/signalService.js` | `src/data/loughran-mcdonald-lexicon.json` | readFileSync + JSON.parse at module init | WIRED | Line 19-31: readFileSync-based load avoids ESM cache-bust pitfall |
| `src/routes/signals.js` | `src/services/signalService.js` | named import getSignalForTicker | WIRED | signalService exports getSignalForTicker; routes pass envelope unchanged — lexiconSource flows through. |
| `src/routes/forecast.js` | `src/services/holdingsDerivation.js` | named import | WIRED | Line 34: `import { holdingsFromDeployConfig, isAllCash }` |
| `src/services/reportBuilder.js` | `src/services/holdingsDerivation.js` | named import | WIRED | Line 8: `import { holdingsFromDeployConfig } from './holdingsDerivation.js'` |
| `src/routes/reports.js` | `src/services/reportBuilder.js` | buildReport(personaId, persona) | WIRED | reports.js already passes resolved persona as overridePersona; no route edit needed (confirmed in plan 09-03 Task 4 Step 3). |
| `src/routes/index.js` | `src/routes/personasImportExport.js` | router.use('/personas', personasImportExport) BEFORE router.use('/personas', personas) | WIRED | Line 27 precedes line 28; pattern verified. |
| `src/routes/personasImportExport.js` | `src/services/personaStore.js` | named import getPersonas + createPersona | WIRED | Line 15: `import { getPersonas, createPersona } from '../services/personaStore.js'` |
| `src/routes/personasImportExport.js` | `src/schemas/personaImportSchema.js` | named imports | WIRED | Line 13: `import { importBodySchema, stripServerGeneratedFields, resolveUniqueName } from '../schemas/personaImportSchema.js'` |
| `src/routes/personasImportExport.js` | `src/middleware/rateLimiter.js` | importLimiter | WIRED | Line 12 + line 49 applies middleware on POST /import |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| `src/services/signalService.js` scoreSentiment | `LM` lexicon | readFileSync of JSON file | Yes — 194 words across 6 categories | FLOWING |
| `src/services/reportBuilder.js` buildReport | `holdings`, `holdingsSource` | 3-step precedence over `overridePersona.holdings`, `PRESET_HOLDINGS`, `holdingsFromDeployConfig(deployConfig)` | Yes — runtime test: retail→CASH[1], blackrock→6 holdings, custom explicit→persona holdings, custom no-holdings→SPY/TLT/GLD/CASH | FLOWING |
| `src/routes/forecast.js` /persona/:id | `holdings`, `holdingsSource` | same 3-step precedence | Yes — confirmed via plan E2E (envelope includes holdingsSource) | FLOWING |
| `src/routes/personasImportExport.js` /export | `personas` | getPersonas() reads data/personas.json | Yes — only custom cp_* records (presets never stored) | FLOWING |
| `src/routes/personasImportExport.js` /import | `summary` | Loop over incoming, stripFields → validate → createPersona | Yes — per-row catch-and-continue, imported/skipped/errors populated | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command / Action | Result | Status |
| -------- | ---------------- | ------ | ------ |
| LM_WEIGHT exports as 2 | `import { LM_WEIGHT } from './src/services/signalService.js'` | `LM_WEIGHT: 2` | PASS |
| LM-05: litigious risk → bearish | `scoreSentiment('litigious risk from pending lawsuit and investigation')` | netScore=-8, signal=bearish, source=[keyword, loughran-mcdonald] | PASS |
| LM-05: robust earnings → bullish | `scoreSentiment('robust earnings beat with strong growth and profitable quarter')` | netScore=13, signal=bullish, source=[keyword, loughran-mcdonald] | PASS |
| LM-05: uncertain outlook → neutral | `scoreSentiment('uncertain outlook with approximate estimates')` | netScore=0, signal=neutral, source=[loughran-mcdonald] | PASS |
| LM: empty source when no matches | `scoreSentiment('Company announces quarterly earnings at 2pm')` | netScore=0, signal=neutral, source=[] | PASS |
| Report builder preset retail | `buildReport('retail')` | holdingsSource=preset_holdings, holdings=[CASH] | PASS |
| Report builder preset blackrock | `buildReport('blackrock')` | holdingsSource=preset_holdings, count=6 | PASS |
| Report builder custom with holdings | `buildReport('cp_test', {holdings: [SPY 0.7, GLD 0.3], ...})` | holdingsSource=persona_holdings, first=SPY | PASS |
| Report builder custom no holdings (DEBT-02 fix) | `buildReport('cp_test2', {deployConfig: conservative})` | holdingsSource=deploy_config_fallback, tickers=SPY,TLT,GLD,CASH (NOT single CASH) | PASS |
| Import suffix chain | `resolveUniqueName('Alpha', ['Alpha', 'Alpha (imported)', 'Alpha (imported 2)'])` | `Alpha (imported 3)` | PASS |
| stripServerGeneratedFields | Strips id/createdAt/updatedAt/capitalLabel/deployConfig | Remaining keys: capital, investorType, name, riskTolerance | PASS |
| importBodySchema envelope | `importBodySchema.parse({ personas: [] })` | succeeds | PASS |
| importBodySchema bare array | `importBodySchema.parse([])` | succeeds | PASS |
| LM lexicon invariants | File size, lowercase, single-token, unique within category | 2,396 bytes ≤ 2MB; all lowercase; all single-token; no duplicates | PASS |
| Unit test suite | `npm run test:unit` | 204/204 pass, 0 fail | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ---------- | ----------- | ------ | -------- |
| LM-01 | 09-02 | signalService integrates Loughran-McDonald financial sentiment dictionary | SATISFIED | signalService.js:19-31 loads lexicon at module init; lines 99-113 compute lmScore from all 6 categories |
| LM-02 | 09-02 | Sentiment scoring combines v2.0 keywords + LM; LM weighted 2× | SATISFIED | `LM_WEIGHT = 2` (line 33); `netScore = kwScore + lmScore * LM_WEIGHT` (line 109); behavioral check confirms 2× boost |
| LM-03 | 09-02 | LM data ships in `src/data/loughran-mcdonald-lexicon.json` (≤2MB, 6 categories) | SATISFIED | File exists (2,396 bytes); 6 categories present; lowercase, single-token, unique |
| LM-04 | 09-02 | `/api/signals/:ticker` response includes `lexiconSource` array | SATISFIED | getSignalForTicker envelope (lines 204, 225) includes lexiconSource; E2E test in signals.spec.mjs:93 asserts it |
| LM-05 | 09-02 | Unit tests assert LM examples (litigious → bearish, robust → bullish, uncertain → neutral) | SATISFIED | Behavioral spot-checks all pass; tests/signalService.test.mjs covers LM-05 assertions (all 204 unit tests pass) |
| PHLD-01 | 09-01, 09-03 | personaCreateSchema/personaUpdateSchema accept optional `holdings`; weights sum 1.0 ± 0.01 | SATISFIED | personaSchema.js:28 schema layer; personaStore.js:88-99 service layer validation; tests/schemas.test.mjs + tests/personaStore.test.mjs pass |
| PHLD-02 | 09-03 | forecastService uses `persona.holdings` directly when present | SATISFIED | forecast.js:108 first step of precedence uses `persona.holdings`; `holdingsSource = 'persona_holdings'` label emitted |
| PHLD-03 | 09-03 | reportBuilder uses `persona.holdings` instead of falling back to PRESET_HOLDINGS.retail | SATISFIED | reportBuilder.js:36-38 first step uses `resolvedPersona.holdings`; behavioral check confirms `persona_holdings` source |
| PIO-01 | 09-04 | GET `/api/personas/export` with Content-Disposition attachment header | SATISFIED | personasImportExport.js:41 sets header; filename pattern `apds-personas-{YYYY-MM-DD}.json` |
| PIO-02 | 09-04 | POST `/api/personas/import` validates via personaCreateSchema, strips incoming `id`, regenerates `cp_*` | SATISFIED | stripServerGeneratedFields removes server fields (personaImportSchema.js:30); parseOrThrow(personaCreateSchema) per row (personasImportExport.js:75); createPersona regenerates cp_{uuid} (personaStore.js:118) |
| PIO-03 | 09-04 | Import handles partial failures — returns `{imported, skipped, errors}` | SATISFIED | personasImportExport.js:64-97 per-row try/catch + summary accumulator; always 200 |
| PIO-04 | 09-04 | Duplicate names append " (imported)" suffix | SATISFIED | resolveUniqueName in personaImportSchema.js:55-66; chain: (imported), (imported 2), (imported 3); E2E test asserts full chain (tests/personaImportExport.spec.mjs:131-164) |
| DEBT-02 | 09-03 | reportBuilder derives holdings from persona.holdings / deployConfig / preset — no silent retail fallback | SATISFIED | reportBuilder.js:26-52 3-step precedence; old `?? PRESET_HOLDINGS.retail` removed; atomic commit `dc7db36` includes both reportBuilder.js + reportBuilder.test.mjs |

**Requirements coverage:** 13/13 SATISFIED. No orphaned requirements.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |

No anti-patterns detected in Phase 9 modified files:
- No TODO/FIXME/HACK/PLACEHOLDER comments
- No `return null` / `return []` / `return {}` stubs
- No `console.log` debug statements
- No empty handlers or preventDefault-only onSubmits
- No hardcoded empty data paths that shadow real data sources

### Atomic Commit Verification (DEBT-02)

| Commit | Message | Files | Status |
| ------ | ------- | ----- | ------ |
| `dc7db36` | `fix(09-03): reportBuilder 3-step holdings precedence, no silent retail fallback (PHLD-03, DEBT-02)` | `src/services/reportBuilder.js`, `tests/reportBuilder.test.mjs` | ATOMIC — code + test in same commit |

### Pre-Existing Test Failures (Documented, Not Caused by Phase 9)

Per caller notes, 17 pre-existing E2E failures remain but ALL are v1.x/v2.0 tech debt NOT introduced by Phase 9:

- 2 rate-limit header format drift (v1.1 deferred in `.planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md`)
- 1 /api/health 503 (upstream Yahoo Finance flakiness, documented)
- 5 portfolio/watchlist 400→422 validation drift (Phase 3 Zod change, documented)
- 7 legacy "Frontend: Dashboard" tests checking public/ SPA content vs new React frontend/dist
- 2 tests/dashboard.spec.mjs flaky React personas-dropdown timing (v2.0 tests; frontend/dist unchanged in Phase 9)

Zero Phase 9-introduced regressions. Phase 9-owned E2E files (personaImportExport.spec.mjs, reports.spec.mjs, signals.spec.mjs LM-04 test, personas.spec.mjs PHLD-01 block) all green per caller's report (9/9 personaImportExport, 24/24 persona+report, and integrated into 204/204 unit tests).

### Human Verification Required

None required. All verification paths are automatable and have been verified:
- Artifact existence: confirmed via filesystem
- Substantive content: confirmed via grep + Read
- Wiring: confirmed via import/usage grep
- Data flow: confirmed via runtime behavioral checks (reportBuilder, scoreSentiment, resolveUniqueName, stripServerGeneratedFields, importBodySchema)
- Requirements coverage: confirmed via REQUIREMENTS.md traceability table (13/13 Phase 9 reqs marked Complete)

### Gaps Summary

No gaps found. Phase 9 achieves 100% of goal criteria:

1. **Finance-tuned sentiment scoring** — LM lexicon integrated, LM_WEIGHT=2, lexiconSource surfaced on /api/signals/:ticker, all 3 LM-05 examples classify correctly.
2. **User-defined holdings on custom personas** — Schema accepts optional holdings, service validates weight-sum 1.0 ± 0.01, persistence is clean (null-clear drops the key).
3. **Persona portability** — Export returns Content-Disposition attachment, import accepts envelope/bare-array, regenerates IDs, suffixes duplicates with (imported N), returns partial-failure summary, rate-limited + size-capped.
4. **DEBT-02 closed atomically** — Silent `PRESET_HOLDINGS.retail` fallback removed; 3-step precedence in both reportBuilder.js and forecast.js; holdingsSource observability field emitted; test rewrite in same commit as code change.

The shared infrastructure (holdingSchema, holdingsDerivation) prevents future drift between portfolio/persona validators and forecast/report paths.

---

_Verified: 2026-04-19T01:43:28Z_
_Verifier: Claude (gsd-verifier)_
