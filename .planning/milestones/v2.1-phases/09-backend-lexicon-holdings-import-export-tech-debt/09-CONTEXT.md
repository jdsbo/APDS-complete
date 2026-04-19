# Phase 9: Backend — Lexicon, Holdings, Import/Export, Tech Debt - Context

**Gathered:** 2026-04-19
**Status:** Ready for planning
**Mode:** Smart discuss (autonomous `--auto` — all grey areas accepted with recommended defaults)

<domain>
## Phase Boundary

Backend adds finance-tuned sentiment (Loughran-McDonald lexicon), persona-owned holdings, JSON persona portability (export/import), and closes the v2.0 audit INT-MED-1 integration gap (custom personas no longer silently fall back to `PRESET_HOLDINGS.retail`). Handles 13 requirements: LM-01..05, PHLD-01..03, PIO-01..04, DEBT-02. Out of scope: any React frontend work (Phase 10 — wizard/Settings UI for holdings + export/import buttons), DEBT-01 wizard cache invalidation, DEBT-03 disclaimer DRY.

</domain>

<decisions>
## Implementation Decisions

### Loughran-McDonald Integration
- **Dictionary shipping**: Static JSON at `src/data/loughran-mcdonald-lexicon.json` built once from the Notre Dame SRAF master dictionary (`https://sraf.nd.edu/loughranmcdonald-master-dictionary/`), committed to repo. File target ≤2MB — if the 2024 master dictionary is larger, trim columns to the six category fields we use (Positive/Negative/Uncertainty/Litigious/StrongModal/WeakModal) and lowercase every word. License-compatible per Notre Dame SRAF terms.
- **Lexicon shape**: `{ version: "2024", positive: [string], negative: [string], uncertainty: [string], litigious: [string], modalStrong: [string], modalWeak: [string] }`. All words lowercased, deduplicated, single-token (consistent with W-7 single-word invariant).
- **Score combination** in `scoreSentiment(text)`: existing keyword loop produces `kwScore`; new LM loop produces `lmScore`; final `netScore = kwScore + lmScore × 2`. LM weight factor exported as `LM_WEIGHT = 2` constant so it can be tuned.
- **LM direction scoring**:
  - `lm.positive` match → +1 to `lmScore`
  - `lm.negative` match → -1 to `lmScore`
  - `lm.litigious` match → -1 to `lmScore` (bearish risk — legal/regulatory exposure)
  - `lm.uncertainty`, `lm.modalStrong`, `lm.modalWeak` → counted but NOT added to direction score (exposed in response for transparency only)
- **lexiconSource field**: array listing dictionaries with ≥1 match in this signal's articles. Empty array `[]` when no matches in either dictionary. Examples:
  - `["keyword"]` — only v2.0 keywords hit
  - `["keyword", "loughran-mcdonald"]` — both contributed
  - `["loughran-mcdonald"]` — LM-only match (e.g. "litigious risk")
  - `[]` — headline contained no scored terms (signal=neutral, netScore=0)
- **scoreSentiment signature change**: returns `{ netScore, kwScore, lmScore, lexiconSource, lmCategories }` instead of raw number. Callers updated accordingly. `lmCategories` is `{ positive, negative, uncertainty, litigious, modalStrong, modalWeak }` match counts for observability.
- **Thresholds preserved**: `BULLISH_THRESHOLD = 2` / `BEARISH_THRESHOLD = -2` (W-7 era decision — still appropriate since `kwScore + 2×lmScore` uses the same magnitude scale).
- **Known-example unit tests (LM-05)**: "litigious risk" → `netScore ≤ -2` → bearish; "robust earnings beat" → `netScore ≥ +2` → bullish; "uncertain outlook" → `netScore` in (-2, +2) → neutral (uncertainty not scored for direction).

### Custom Persona Holdings
- **Schema shape**: reuse `portfolioSchema.js` holdingSchema via shared import — extract `holdingSchema` to `src/schemas/holdingSchema.js`, re-export from both `portfolioSchema.js` and `personaSchema.js` to prevent drift (single source of truth).
- **Field on personaCreateSchema/personaUpdateSchema**: `holdings: z.array(holdingSchema).optional()` — optional at schema level.
- **Weight-sum validation**: when `holdings` is provided, reject if `Math.abs(sum(weights) - 1.0) > 0.01` with `ValidationError('Holdings weights must sum to 1.0 ± 0.01')`. Matches existing `portfolioStore` business-rule pattern (schema validates shape, service validates sum).
- **Empty-array semantics**: `holdings: []` is rejected (same as portfolioSchema: `z.array(...).min(1, 'Holdings must not be empty')` when array is present). Absent field = "use fallback chain"; present empty array = validation error.
- **deployConfig relationship**: deployConfig stays auto-derived from riskTolerance (existing v1.1 behavior unchanged). Holdings are an ADDITIVE overlay — when present they override the deployConfig-derived fallback for forecast/report; deployConfig itself is NOT recomputed from holdings.
- **personaStore CRUD**:
  - `createPersona` accepts optional `holdings`; validates weight-sum; persists alongside other fields.
  - `updatePersona` accepts optional `holdings` patch; same validation; `holdings: null` in patch = clear field back to fallback chain (matches REST convention for "set to empty").
- **forecastService integration (PHLD-02 + DEBT-02 root cause)**: `src/routes/forecast.js` `/persona/:personaId` handler precedence:
  1. `persona.holdings` (when array with ≥1 entry) → `holdingsSource: "persona_holdings"`
  2. `PRESET_HOLDINGS[persona.id]` when preset ID and non-all-CASH → `"preset_holdings"`
  3. `holdingsFromDeployConfig(persona.deployConfig)` → `"deploy_config_fallback"` (retail's all-CASH preset still triggers this via existing W-5)
- **reportBuilder integration (PHLD-03 + DEBT-02)**: `buildReport(personaId, overridePersona)` precedence for `holdings` output field:
  1. `overridePersona.holdings` when custom persona has explicit holdings
  2. `PRESET_HOLDINGS[personaId]` when `personaId in PERSONAS` (preset IDs only)
  3. `holdingsFromDeployConfig(overridePersona.deployConfig)` when custom persona without holdings
  4. No silent `PRESET_HOLDINGS.retail` fallback for unknown / custom IDs — the resolver in `reports.js` already rejects unknown IDs with 404 (existing v1.1 behavior) so the 4th fallback path is unreachable for supported inputs.
- **Observability**: `buildReport` return adds `holdingsSource: "persona_holdings" | "preset_holdings" | "deploy_config_fallback"` (mirrors forecast.js W-5 field). Documented in API doc string.

### Persona Import/Export
- **Endpoints**:
  - `GET /api/personas/export` — downloads JSON of all custom personas (presets excluded).
  - `POST /api/personas/import` — accepts JSON body (Content-Type: application/json), parses personas array, creates new `cp_*` IDs.
- **Route placement**: new sub-router file `src/routes/personasImportExport.js` mounted at `/api/personas/export` + `/api/personas/import` from `src/routes/index.js`. Keeping them OUT of `personas.js` avoids `/:id` param collision ("export"/"import" could otherwise be interpreted as persona IDs).
- **Route registration order (CRITICAL)**: mount `personasImportExport` routes BEFORE `personas` router in `index.js` so that `GET /api/personas/export` dispatches correctly and doesn't get captured by `personas.js` `GET /:id` handler. Verification: integration test asserting `GET /api/personas/export` returns a file, not a 404 "persona 'export' not found".
- **Export envelope**: `{ schemaVersion: 1, exportedAt: ISO8601, count: N, personas: [...custom personas with all fields including holdings] }`. Content-Disposition: `attachment; filename="apds-personas-{YYYY-MM-DD}.json"`. Content-Type: `application/json; charset=utf-8`.
- **Export scope**: `getPersonas()` returns only custom personas (presets were never in the store — consistent with v1.1). No filter needed at route layer.
- **Import body shape**: accepts EITHER the export envelope `{ personas: [...] }` OR a bare `[...]` array — forgiving to allow round-tripping and manual authoring. Schema validates either shape via `z.union([...])`.
- **Import per-persona processing**: for each incoming persona:
  1. Strip fields: `id`, `createdAt`, `updatedAt`, `capitalLabel`, `deployConfig` (all regenerated server-side to prevent cross-machine collision + stale labels)
  2. Validate remaining fields via `personaCreateSchema`
  3. Resolve name collision: if `name` matches an existing custom persona (case-insensitive, trimmed), append ` (imported)`; if still colliding, append ` (imported 2)`, ` (imported 3)`, etc. until unique (PIO-04 idempotency)
  4. Call `createPersona(validatedInput)` — regenerates `cp_{uuid}` ID and deployConfig from riskTolerance
  5. Catch per-persona errors; record `{index, name, reason}` in `errors` array; continue to next
- **Import response**: `200 OK` with JSON `{ imported: N, skipped: M, errors: [{index, name, reason}] }` (PIO-03). Always 200 even with partial failures — gives caller a summary. Only 400 if the top-level request body is unparseable JSON or fails the envelope schema entirely.
- **Import size limit**: cap incoming personas array at 200 entries (defense-in-depth vs. memory exhaustion; single-user dashboard doesn't need more). Exceeding returns `413 Payload Too Large` with `error: "Import exceeds max of 200 personas"`.
- **Rate limiting**: import endpoint gets a dedicated limiter (5 imports/min per IP) — add `importLimiter` to `src/middleware/rateLimiter.js`. Export is read-only + infrequent; uses the default `apiLimiter` or no-op.

### DEBT-02 Closure — reportBuilder Fallback Chain
- **Root cause**: current `reportBuilder.js:59` is `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` — custom personas silently get retail's holdings.
- **Fix**: replace with the 3-step precedence documented under "reportBuilder integration" above. Drop the final `?? PRESET_HOLDINGS.retail` for non-preset IDs.
- **Preset detection**: `personaId in PERSONAS` (same pattern as `personas.js:45`) — not `persona.isPreset` (that's a UI decoration added by GET /personas, not on raw store records).
- **Retail's all-CASH special case**: preserved — retail preset persona has `PRESET_HOLDINGS.retail = [{ticker:'CASH',weight:1.0}]`. `buildReport('retail')` still returns that. The forecast-level W-5 "don't forecast all-CASH" fallback lives in forecast.js, unchanged.
- **Test coverage**: unit test asserting `buildReport('cp_xyz', {id:'cp_xyz', deployConfig:{...}, holdings:undefined})` returns deployConfig-derived holdings, NOT retail preset.

### Testing Strategy
- **TDD, RED→GREEN→REFACTOR** per project convention.
- **Unit tests** (`tests/*.test.mjs`, node:test):
  - `tests/lmLexicon.test.mjs` — asserts dictionary loads, has ≥6 category arrays, all entries lowercase + single-token, known examples ("lawsuit"→litigious, "beat"→positive, "uncertain"→uncertainty).
  - `tests/signalService.test.mjs` (extend) — LM-05 assertions (litigious→bearish, robust earnings beat→bullish, uncertain outlook→neutral); `lexiconSource` array contents; `kwScore + 2×lmScore` math; backward compatibility (existing v2.0 keyword-only cases still produce same signal).
  - `tests/personaSchema.test.mjs` (new or extend) — holdings optional; weight-sum validation; empty array rejected; shared `holdingSchema` identical between persona and portfolio.
  - `tests/personaStore.test.mjs` (new) — create/update persona with holdings; holdings persisted in `data/personas.json`; update can clear holdings via `null` patch.
  - `tests/reportBuilder.test.mjs` (new) — 3-step precedence; `holdingsSource` field; no retail fallback for custom personas without holdings.
  - `tests/personaImportExport.test.mjs` (new) — export envelope shape; import strip IDs; duplicate-name suffixing; partial failure summary; size limit rejection.
- **Integration / E2E** (`tests/*.spec.mjs`, Playwright):
  - `tests/signals.spec.mjs` (extend) — `GET /api/signals/:ticker` response now includes `lexiconSource` array.
  - `tests/personas.spec.mjs` (extend) — POST /personas with `holdings`; PUT updates holdings; persistence roundtrip.
  - `tests/personaImportExport.spec.mjs` (new) — GET /export downloads file with Content-Disposition; POST /import roundtrips; partial-failure summary; duplicate-name suffix.
  - `tests/reports.spec.mjs` (new or extend existing e2e) — GET /defense-report?persona=cp_* uses persona.holdings when present.

### Claude's Discretion
- Exact source/build tool for lexicon JSON (shell script vs Node script in `scripts/build-lm-lexicon.mjs`) — choose the simpler of the two. Commit the generated JSON, not the build script output, to keep test runs reproducible without network.
- `LM_WEIGHT = 2` placement (constants.js vs signalService.js) — prefer signalService.js local constant to keep related values colocated.
- Precise threshold at which a "modal-strong" / "uncertainty" count triggers a confidence boost or caveat — not scored in this phase, tracked only for future tuning.
- Whether the `holdingSchema` module includes the optional `drawdownBeta`/`hedgeEfficiency`/`name` fields (yes — re-exported unchanged, personas just don't populate them in typical use).
- Exact wording of `errors[].reason` for import validation failures (e.g., "Weight sum 0.87 deviates from 1.0 by more than 0.01" vs Zod-formatted message).
- Whether export includes an integrity hash / signature — default NO for v2.1 (single-user dashboard, no trust boundary issue; can be added later if multi-user arrives).

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/services/signalService.js` (168 lines) — already has `scoreSentiment`, `classifySignal`, `getSignalForTicker` with disclaimer envelope. Adding LM source = new loop inside `scoreSentiment` + updated return shape + updated callers in `getSignalForTicker`.
- `src/services/personaStore.js` (168 lines) — CRUD pattern with immutable array updates; already validates name uniqueness + preset-ID collision + deployConfig template. Adding `holdings` = new field in `createPersona`/`updatePersona` bodies + new weight-sum assertion.
- `src/schemas/personaSchema.js` (20 lines) — thin Zod schema with `.partial()` for PATCH. Adding `holdings: z.array(holdingSchema).optional()` is a one-line extension.
- `src/schemas/portfolioSchema.js` — source of `holdingSchema` shape; will be extracted to `src/schemas/holdingSchema.js` as shared module.
- `src/routes/forecast.js:147-156` — already has 3-step precedence pattern (preset vs. deployConfig fallback). Just insert `persona.holdings` as the new Step 1.
- `src/routes/personas.js` (69 lines) — existing router; new export/import file avoids `/:id` collision.
- `src/middleware/rateLimiter.js` — has `quotesLimiter`, `newsLimiter`, `forecastLimiter` (Phase 7 pattern). Add `importLimiter` the same way.
- `yahoo-finance2`, `zod`, `pino`, `express` — all in place. `node:crypto` for `randomUUID`.

### Established Patterns
- ES modules; `.js` extension in imports; 2-space indent.
- Schema in `src/schemas/*.js`; service business rule validation throws `ValidationError` / `NotFoundError` / `ForbiddenError`.
- Try-catch on every async route handler with `next(err)` → `errorHandler` middleware.
- Immutable updates: `[...all, persona]`, `[...all.slice(0,idx), updated, ...all.slice(idx+1)]`.
- JSON response envelope: direct object (no wrapper); error responses `{ error: "message" }` via errorHandler.
- Test files: `tests/*.test.mjs` for node:test unit, `tests/*.spec.mjs` for Playwright E2E.
- TDD write-tests-first (v1.0 established pattern).

### Integration Points
- `src/routes/index.js` — add `personasImportExport` router mount BEFORE `personas` router so `/export` and `/import` are not swallowed by `GET /:id`.
- `src/middleware/rateLimiter.js` — add `importLimiter` export.
- `src/config/env.js` — no new env vars required (import size limit is hardcoded 200; LM dictionary is static JSON; no external fetches).
- `src/services/signalService.js` — single file edit: import LM JSON, extend `scoreSentiment`, update `getSignalForTicker` return envelope.
- `src/services/reportBuilder.js` — single line change at :59 + signature update to accept `overridePersona.holdings`.
- `src/data/` — NEW directory for `loughran-mcdonald-lexicon.json`.

</code_context>

<specifics>
## Specific Ideas

- Follow v1.0/v2.0 TDD convention: write unit test first (RED), then minimal implementation (GREEN), then refactor.
- Extract `holdingSchema` to `src/schemas/holdingSchema.js` — single source of truth; both persona and portfolio import from it. Avoids two drifting copies.
- Mount export/import routes BEFORE the `/personas` router in `src/routes/index.js` — Express matches in mount order.
- Import endpoint always returns 200 with summary (partial-failure convention per STATE.md decision "Import handles partial failures"); only 400/413 for catastrophic request-level failure.
- Size limit 200 personas on import (defense-in-depth; single-user dashboard doesn't need more).
- All LM lexicon data must be single-token lowercase (matches W-7 invariant from Phase 7).
- Keep `PRESET_HOLDINGS.retail` all-CASH constant as-is — the fix is the FALLBACK-CHAIN, not the preset value.
- `lmScore × 2` weighting is the STATE.md-locked decision; don't revisit unless tests show over/undershoot.

</specifics>

<deferred>
## Deferred Ideas

- Loughran-McDonald "uncertainty"/"modal-strong"/"modal-weak" category scoring into signal direction — tracked but not scored in v2.1; tune in v2.2+ if user feedback suggests more nuance.
- Inflation-adjusted holdings (real vs nominal weights) — out of scope per REQUIREMENTS.md Future Requirements.
- Compare-personas holdings overlay — defer to v2.2+ (UI-only feature).
- Import from CSV / XLSX — JSON-only in v2.1 per PIO-01.
- Export signature / integrity hash — defer unless multi-user mode arrives.
- `holdingsFromDeployConfig()` helper placement (currently in forecast.js) — may move to a shared `src/services/holdingsDerivation.js` later if reportBuilder starts duplicating logic. For v2.1, reportBuilder imports it from `forecast.js` or duplicates the tiny derivation; Claude's discretion during implementation.
- Wizard cache invalidation (DEBT-01) and disclaimer DRY (DEBT-03) — Phase 10 frontend scope.

</deferred>
