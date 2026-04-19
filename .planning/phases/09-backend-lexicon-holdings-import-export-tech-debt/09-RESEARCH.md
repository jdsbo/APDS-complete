# Phase 9: Backend — Lexicon, Holdings, Import/Export, Tech Debt — Research

**Researched:** 2026-04-19
**Domain:** Node.js/Express backend — finance sentiment lexicon integration, schema extraction, persona portability, Express route-order correctness
**Confidence:** HIGH

## Summary

Phase 9 delivers four loosely-coupled backend feature clusters on top of a mature, well-tested codebase (v1.0-v2.0, ~2300 lines of services/routes/schemas). The work is mostly *extension* — new fields, new endpoints, one new static data file, one line swap for DEBT-02 — not structural change. The highest-leverage planning decisions are (1) how the Loughran-McDonald (LM) dictionary is sourced and shipped, (2) how `holdingSchema` is extracted without breaking the existing `portfolioSchema` test (`schemas.test.mjs`), and (3) how the new `/personas/export` and `/personas/import` endpoints coexist with the existing `GET /personas/:id` route.

All four clusters have strong patterns already in the codebase: rate-limiter additions follow the Phase 7 `newsLimiter`/`forecastLimiter` pattern; Zod schemas follow `portfolioSchema.js`; sub-routers follow the Phase 7 `forecast.js`/`signals.js` pattern; service-layer validation using `ValidationError`/`NotFoundError`/`ForbiddenError` is uniform across all existing services. The biggest *risk* is not in the code — it's in data sourcing (LM dictionary licensing and word-count budget) and test stability (existing `reportBuilder.test.mjs` lines 114-126 assert the very fallback behaviour DEBT-02 removes, so that test MUST be updated in the same task that fixes reportBuilder.js:59).

**Primary recommendation:** Five waves — (1) extract `holdingSchema`, (2) LM dictionary + signalService, (3) persona holdings end-to-end (schema + store + forecast + reportBuilder/DEBT-02), (4) import/export routes, (5) integration tests. Tests first for every wave (TDD convention locked since v1.0). The existing `reportBuilder.test.mjs` test at lines 114-126 must be rewritten in the same commit as the DEBT-02 fix; otherwise the fix will fail its own test suite.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Loughran-McDonald Integration
- **Dictionary shipping**: Static JSON at `src/data/loughran-mcdonald-lexicon.json` built once from the Notre Dame SRAF master dictionary (`https://sraf.nd.edu/loughranmcdonald-master-dictionary/`), committed to repo. File target ≤2MB — if the 2024 master dictionary is larger, trim columns to the six category fields we use (Positive/Negative/Uncertainty/Litigious/StrongModal/WeakModal) and lowercase every word. License-compatible per Notre Dame SRAF terms.
- **Lexicon shape**: `{ version: "2024", positive: [string], negative: [string], uncertainty: [string], litigious: [string], modalStrong: [string], modalWeak: [string] }`. All words lowercased, deduplicated, single-token (consistent with W-7 single-word invariant).
- **Score combination** in `scoreSentiment(text)`: existing keyword loop produces `kwScore`; new LM loop produces `lmScore`; final `netScore = kwScore + lmScore × 2`. LM weight factor exported as `LM_WEIGHT = 2` constant so it can be tuned.
- **LM direction scoring**: `lm.positive` → +1; `lm.negative` → -1; `lm.litigious` → -1 (bearish legal/regulatory risk); `lm.uncertainty`/`modalStrong`/`modalWeak` → counted but NOT added to direction score (exposed for transparency only).
- **lexiconSource field**: array listing dictionaries with ≥1 match. Examples: `["keyword"]`, `["keyword","loughran-mcdonald"]`, `["loughran-mcdonald"]`, `[]`.
- **scoreSentiment signature change**: returns `{ netScore, kwScore, lmScore, lexiconSource, lmCategories }` instead of raw number. Callers updated accordingly.
- **Thresholds preserved**: `BULLISH_THRESHOLD = 2` / `BEARISH_THRESHOLD = -2`.
- **Known-example unit tests (LM-05)**: "litigious risk" → `netScore ≤ -2` → bearish; "robust earnings beat" → `netScore ≥ +2` → bullish; "uncertain outlook" → neutral.

#### Custom Persona Holdings
- **Schema shape**: extract `holdingSchema` to `src/schemas/holdingSchema.js`, re-export from both `portfolioSchema.js` and `personaSchema.js` (single source of truth).
- **Field**: `holdings: z.array(holdingSchema).optional()` on personaCreateSchema/personaUpdateSchema.
- **Weight-sum validation**: when provided, reject if `Math.abs(sum(weights) - 1.0) > 0.01` with `ValidationError` (service-layer business rule, consistent with portfolioStore).
- **Empty-array semantics**: `holdings: []` rejected; absent = "use fallback chain"; present empty = validation error.
- **deployConfig relationship**: deployConfig stays auto-derived from riskTolerance (unchanged v1.1 behaviour). Holdings are an ADDITIVE overlay.
- **personaStore CRUD**: `createPersona` accepts optional `holdings`; `updatePersona` accepts `holdings: null` to clear back to fallback chain.
- **forecastService integration (PHLD-02 + DEBT-02 root cause)**: `/persona/:personaId` precedence:
  1. `persona.holdings` (array with ≥1 entry) → `holdingsSource: "persona_holdings"`
  2. `PRESET_HOLDINGS[persona.id]` when preset ID and non-all-CASH → `"preset_holdings"`
  3. `holdingsFromDeployConfig(persona.deployConfig)` → `"deploy_config_fallback"`
- **reportBuilder integration (PHLD-03 + DEBT-02)**: same 3-step precedence for `holdings` output field. No silent `PRESET_HOLDINGS.retail` fallback.
- **Preset detection**: `personaId in PERSONAS` (same pattern as `personas.js:45`).
- **Observability**: `buildReport` return adds `holdingsSource: "persona_holdings" | "preset_holdings" | "deploy_config_fallback"`.

#### Persona Import/Export
- **Endpoints**: `GET /api/personas/export`, `POST /api/personas/import`.
- **Route placement**: new sub-router file `src/routes/personasImportExport.js`, mounted BEFORE `personas` router in `src/routes/index.js` to avoid `/:id` collision.
- **Export envelope**: `{ schemaVersion: 1, exportedAt: ISO8601, count: N, personas: [...] }`. Content-Disposition `attachment; filename="apds-personas-{YYYY-MM-DD}.json"`. Content-Type `application/json; charset=utf-8`.
- **Export scope**: `getPersonas()` returns only custom personas (presets never in store).
- **Import body shape**: accepts EITHER envelope `{ personas: [...] }` OR bare `[...]` array — `z.union([...])`.
- **Import per-persona processing**:
  1. Strip `id`, `createdAt`, `updatedAt`, `capitalLabel`, `deployConfig`
  2. Validate via `personaCreateSchema`
  3. Name-collision suffix: ` (imported)`, ` (imported 2)`, ... until unique (PIO-04)
  4. `createPersona(validated)` regenerates `cp_{uuid}` ID and deployConfig
  5. Catch per-persona errors; record `{index, name, reason}`; continue
- **Import response**: `200 OK` `{ imported, skipped, errors }`. Only 400 on unparseable top-level body or envelope-shape failure.
- **Import size limit**: cap 200 personas. Exceeding → `413 Payload Too Large` with `error: "Import exceeds max of 200 personas"`.
- **Rate limiting**: new `importLimiter` (5 imports/min per IP). Export uses the default `apiLimiter`.

#### DEBT-02 Closure
- **Root cause**: `reportBuilder.js:59` is `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail`.
- **Fix**: replace with 3-step precedence chain. Drop `?? PRESET_HOLDINGS.retail`.
- **Retail all-CASH special case preserved**: `PRESET_HOLDINGS.retail = [{ticker:'CASH',weight:1.0}]` still returned for `buildReport('retail')`.

#### Testing Strategy (locked)
- TDD, RED→GREEN→REFACTOR.
- Unit tests: `lmLexicon.test.mjs`, `signalService.test.mjs` (extend), `personaSchema.test.mjs`, `personaStore.test.mjs` (extend), `reportBuilder.test.mjs` (rewrite), `personaImportExport.test.mjs`.
- Integration/E2E: `signals.spec.mjs` (extend), `personas.spec.mjs` (extend), `personaImportExport.spec.mjs` (new), `reports.spec.mjs` (new/extend).

### Claude's Discretion

- Exact source/build tool for lexicon JSON (shell script vs Node script in `scripts/build-lm-lexicon.mjs`) — choose the simpler. Commit generated JSON, not build-script output, for reproducible test runs without network.
- `LM_WEIGHT = 2` placement (constants.js vs signalService.js) — prefer signalService.js local constant to keep related values colocated.
- Precise threshold at which "modal-strong"/"uncertainty" triggers a confidence boost or caveat — not scored in this phase.
- Whether `holdingSchema` module includes optional `drawdownBeta`/`hedgeEfficiency`/`name` fields (yes — re-exported unchanged).
- Exact wording of `errors[].reason` for import failures (Zod-formatted vs. custom).
- Whether export includes an integrity hash / signature — default NO for v2.1.

### Deferred Ideas (OUT OF SCOPE)

- LM "uncertainty"/"modal-strong"/"modal-weak" category scoring into signal direction — tracked but not scored in v2.1.
- Inflation-adjusted holdings (real vs nominal weights) — out of scope per REQUIREMENTS.md.
- Compare-personas holdings overlay — defer to v2.2+ (UI-only).
- Import from CSV / XLSX — JSON-only in v2.1 per PIO-01.
- Export signature / integrity hash — defer unless multi-user mode arrives.
- `holdingsFromDeployConfig()` helper placement (move to `src/services/holdingsDerivation.js`) — Claude's discretion during implementation; reportBuilder MAY duplicate the tiny derivation to avoid premature abstraction.
- Wizard cache invalidation (DEBT-01) and disclaimer DRY (DEBT-03) — Phase 10 frontend scope.

</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LM-01 | signalService integrates LM financial sentiment dictionary | `src/services/signalService.js:46-63` — existing keyword loop is the insertion point; identical loop for LM word lists added after line 62 |
| LM-02 | Sentiment combines v2.0 keywords + LM; LM weighted 2× | Locked in CONTEXT.md — `netScore = kwScore + lmScore × 2`, `LM_WEIGHT = 2` constant |
| LM-03 | LM data ships in `src/data/loughran-mcdonald-lexicon.json` (≤2MB) | Source: SRAF CSV `Loughran-McDonald_MasterDictionary_1993-2025.csv`; trim to 6 category columns + Word; lowercase + dedupe → est. ~250-400KB JSON |
| LM-04 | GET `/api/signals/:ticker` response includes `lexiconSource` array | `src/services/signalService.js:144-156` — extend return envelope to include `lexiconSource`, `netScore`, `lmCategories` |
| LM-05 | Unit tests assert LM-classified examples score correctly | Extend `tests/signalService.test.mjs`; add `tests/lmLexicon.test.mjs` |
| PHLD-01 | personaCreateSchema/personaUpdateSchema accept optional `holdings` | Extract `holdingSchema` from `src/schemas/portfolioSchema.js:7-13` into `src/schemas/holdingSchema.js`; re-export from both schemas |
| PHLD-02 | forecastService uses `persona.holdings` when present | `src/routes/forecast.js:140-180` — insert precedence step BEFORE existing `preset`/`deployConfig` branch at lines 147-156 |
| PHLD-03 | reportBuilder uses `persona.holdings` when present | `src/services/reportBuilder.js:59` — the target line; replace fallback with 3-step precedence |
| PIO-01 | GET `/api/personas/export` returns JSON attachment | New `src/routes/personasImportExport.js`; `res.setHeader('Content-Disposition', ...)` + `res.json()` |
| PIO-02 | POST `/api/personas/import` accepts JSON, regenerates `cp_*` IDs | Strip incoming IDs BEFORE `personaCreateSchema.parse`; use existing `createPersona()` service |
| PIO-03 | Import handles partial failures — `{imported, skipped, errors}` | Per-persona try/catch; always return 200 unless top-level envelope fails |
| PIO-04 | Import idempotent — duplicate names suffixed `(imported)` | Pre-resolve name collision via `getPersonas()` + suffix loop BEFORE calling `createPersona()` |
| DEBT-02 | reportBuilder fallback chain: persona.holdings → preset → deployConfig (no silent retail fallback) | Same as PHLD-03; `tests/reportBuilder.test.mjs:114-126` MUST be rewritten in same commit |

</phase_requirements>

---

## Project Constraints (from CLAUDE.md)

| Constraint | Source | Phase 9 implication |
|------------|--------|---------------------|
| **ES modules only** (`.js` source, `.mjs` tests; `import`/`export`) | CLAUDE.md → Module System | New `src/data/*.json` loaded via `import data from '../data/lexicon.json' with { type: 'json' }` OR `readFileSync` + `JSON.parse` |
| **camelCase file naming** | CLAUDE.md → Naming Patterns | `personasImportExport.js`, `holdingSchema.js`, `loughran-mcdonald-lexicon.json` (kebab for data file is acceptable — matches `historical-cache.json`) |
| **Zod schema validation at route boundary** | CLAUDE.md → Input Validation + conventions | Import body validated via `parseOrThrow(importEnvelopeSchema, req.body)` |
| **Business rules in services, not schemas** | Existing convention (see `portfolioStore.js` weight-sum) | Weight-sum validation lives in `personaStore.createPersona`/`updatePersona`, NOT in `personaSchema.js` |
| **Immutable updates** | CLAUDE.md → Immutability | All persona updates use `[...all.slice(0,idx), updated, ...all.slice(idx+1)]` pattern |
| **Try-catch every async route handler + `next(err)`** | CLAUDE.md → Error Handling; existing v1.0 conventions | New routes MUST follow `async (req, res, next) => { try { ... } catch (err) { next(err); } }` |
| **Typed error classes** (`AppError` → `ValidationError`/`NotFoundError`/`ForbiddenError`) | `src/errors/AppError.js` | Import limit violation → `ValidationError` (422) or direct 413 response |
| **TDD (RED→GREEN→REFACTOR)** | CLAUDE.md → Testing; locked convention | Every task starts with failing test, then implementation |
| **Use `?.` and `??`, not `||`** | CLAUDE.md → Code Style | Apply consistently in new code |
| **2-space indentation, LF line endings** | CLAUDE.md → Code Style | Match existing codebase |
| **Sectional dividers** (`// ─── Section ─── //`) | Convention observed across `routes/`, `services/` | Use in new files to match codebase aesthetic |
| **No hardcoded secrets, no console.log in prod** | CLAUDE.md → Security / Logging | Use `logger` from `src/middleware/logger.js`; dictionary is public data, no secret concern |
| **Every error response via `next(err)` → `errorHandler`** | `src/middleware/errorHandler.js` | Import-route 413 must still flow through errorHandler OR use direct `res.status(413)` consistent with existing `throw new AppError(...)` pattern |

---

## Standard Stack

### Already in package.json (verified against `/home/claude/projects/jdsbo/APDS-complete/package.json`)

| Library | Current (project) | Latest (npm) | Purpose | Phase 9 use |
|---------|---|---|---|---|
| express | ^4.18.2 | 4.x (stable) | Routing & middleware | New sub-router, existing `Router` pattern |
| zod | ^3.25.76 | 4.3.6 | Schema validation | Shared holdingSchema, import envelope `z.union([...])` — **stay on v3.x; zod v4 is a breaking upgrade unrelated to this phase** |
| express-rate-limit | ^8.3.2 | 8.x | Rate limiting | `importLimiter` following existing pattern |
| pino / pino-http | ^10.3.1 / ^11.0.0 | current | Structured logging | `logger` for import/export errors |
| helmet | ^8.1.0 | current | HTTP headers | Unchanged |
| yahoo-finance2 | ^3.14.0 | current | Market quotes | Not touched in Phase 9 |
| node:crypto | built-in | — | `randomUUID()` | Unchanged — used by existing `createPersona` |

**No new npm dependencies required.** Everything Phase 9 needs is already installed.

### Data file (NEW)
| File | Estimated size | License | Source |
|------|---|---|---|
| `src/data/loughran-mcdonald-lexicon.json` | ~250-400 KB (six category arrays, ~4,150 words total deduplicated) | Free for non-commercial use; commercial requires contact (APDS is a portfolio-defense personal dashboard — non-commercial use is sufficient for v2.1) | Notre Dame SRAF CSV → transformed |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|---|---|---|
| Static JSON committed to repo | Lazy-download on first boot | Rejected by CONTEXT.md — tests must run offline, reproducibility matters; ~300KB is cheap |
| Hand-rolled CSV→JSON build script | External npm `csv-parse` | No new dep worth the saved ~30 lines of code; csv-parse unnecessary for one-off build step |
| Separate LM loop in scoreSentiment | Pre-computed Set<string> × category | Sets give O(1) word lookup vs regex `\b` match; BUT the existing loop uses word-boundary regex to count occurrences (not just existence) — keep the existing regex pattern for consistency |
| `import data from '...json' with {type:'json'}` | `fs.readFileSync` + `JSON.parse` at module init | Both work in Node 20.19+; import-attributes is the modern form but still marked experimental in some toolchains. **Recommend `readFileSync` + `JSON.parse` at module init** — matches existing codebase patterns (`personaStore.js:43-50`) and sidesteps any ESM loader quirks |

### Installation

No new installs required:
```bash
# Verify current lockfile is intact:
npm ls zod express-rate-limit pino
```

### Version verification (performed 2026-04-19)

```bash
npm view zod version            # 4.3.6 (project on 3.25.76 — keep current; zod v4 is breaking)
npm view express-rate-limit version   # 8.x (project on 8.3.2 — current)
npm view express version              # 4.x (project on 4.18.2 — current)
```

**Conclusion:** stay on existing versions. No package.json edits needed for Phase 9.

---

## Architecture Patterns

### Recommended Project Structure (after Phase 9)

```
src/
├── config/
│   ├── constants.js          # (unchanged)
│   ├── cors.js               # (unchanged)
│   └── env.js                # (unchanged — no new env vars)
├── data/                     # NEW directory
│   └── loughran-mcdonald-lexicon.json   # NEW (LM-03)
├── errors/
│   └── AppError.js           # (unchanged)
├── middleware/
│   ├── rateLimiter.js        # ADD: importLimiter
│   ├── errorHandler.js       # (unchanged)
│   ├── logger.js             # (unchanged)
│   └── notFoundHandler.js    # (unchanged)
├── routes/
│   ├── index.js              # MODIFY: mount personasImportExport BEFORE personas
│   ├── personas.js           # (unchanged)
│   ├── personasImportExport.js   # NEW (PIO-01..04)
│   ├── forecast.js           # MODIFY: 3-step precedence in /persona/:id
│   ├── signals.js            # (unchanged — envelope comes from service)
│   └── ...                   # all others unchanged
├── schemas/
│   ├── holdingSchema.js      # NEW (shared extraction)
│   ├── portfolioSchema.js    # MODIFY: re-export from holdingSchema
│   ├── personaSchema.js      # MODIFY: add holdings field, re-export from holdingSchema
│   └── personaImportSchema.js   # NEW (envelope + union)
└── services/
    ├── signalService.js      # MODIFY: LM integration, new return envelope
    ├── personaStore.js       # MODIFY: holdings CRUD + weight-sum validation
    ├── reportBuilder.js      # MODIFY: 3-step holdings precedence (DEBT-02)
    └── ...

scripts/                      # NEW directory (optional, Claude's discretion)
└── build-lm-lexicon.mjs      # NEW (optional — Claude's discretion per CONTEXT.md)

tests/
├── lmLexicon.test.mjs        # NEW (LM dictionary shape)
├── signalService.test.mjs    # EXTEND (LM-05 assertions)
├── personaSchema.test.mjs    # NEW or merge into schemas.test.mjs
├── personaStore.test.mjs     # EXTEND (holdings CRUD)
├── reportBuilder.test.mjs    # REWRITE lines 114-126 (DEBT-02 fix)
├── personaImportExport.test.mjs      # NEW (unit — name-suffix, strip-fields)
├── signals.spec.mjs          # EXTEND (lexiconSource field)
├── personas.spec.mjs         # EXTEND (holdings POST/PUT)
├── personaImportExport.spec.mjs      # NEW (E2E roundtrip)
└── reports.spec.mjs          # NEW (defense-report uses persona.holdings)
```

### Pattern 1: Shared Zod Schema Extraction

**What:** Move `holdingSchema` from `portfolioSchema.js` into its own file, re-export.

**When to use:** When two or more Zod schemas need the same nested object shape. Single source of truth prevents drift.

**Example:**
```javascript
// src/schemas/holdingSchema.js
import { z } from 'zod';

export const holdingSchema = z.object({
  ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
  weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
  drawdownBeta: z.number().optional(),
  hedgeEfficiency: z.number().min(0).max(1).optional(),
  name: z.string().optional(),
});

// src/schemas/portfolioSchema.js — MODIFY
import { z } from 'zod';
import { holdingSchema } from './holdingSchema.js';

export const portfolioCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  holdings: z.array(holdingSchema).min(1, 'Holdings must not be empty'),
});
export const portfolioUpdateSchema = portfolioCreateSchema.partial();

// src/schemas/personaSchema.js — MODIFY
import { z } from 'zod';
import { holdingSchema } from './holdingSchema.js';

export const personaCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  capital: z.number().positive().finite().max(1e12),
  riskTolerance: z.enum(['conservative','moderate','aggressive']),
  investorType: z.enum(['retail','institutional']),
  description: z.string().max(500).optional(),
  holdings: z.array(holdingSchema).optional(),   // NEW
});
export const personaUpdateSchema = personaCreateSchema.partial();
```

**Why this matters:** `tests/schemas.test.mjs` exists and currently exercises `portfolioCreateSchema`. The extraction must be a zero-behaviour-change refactor — the existing test must stay green BEFORE persona holdings are added.

### Pattern 2: Route-Mount Ordering for Static-vs-Dynamic Conflict

**What:** Express matches routes in mount order. `GET /personas/:id` will match `GET /personas/export` unless the static route is mounted first.

**When to use:** Any time a parameterized path like `:id` could swallow literal segments (`/export`, `/import`, `/search`, etc.).

**Example:**
```javascript
// src/routes/index.js — MODIFY
import personasImportExport from './personasImportExport.js';   // NEW
import personas from './personas.js';
// ...
// CRITICAL ORDER: static /personas/export and /personas/import
// MUST mount before /personas/:id dynamic handler.
router.use('/personas', personasImportExport);  // BEFORE
router.use('/personas', personas);              // AFTER
```

**Alternative idioms** (rejected in favour of CONTEXT.md's decision):
- Define `GET /export` inside `personas.js` BEFORE `GET /:id` (works, but scatters concerns — CONTEXT.md prefers a separate file).
- Use regex constraint on `:id` (`:id(cp_[a-f0-9\\-]+)`) — works but couples the route to the ID format and breaks if preset IDs are passed.

**Verification test (add to `personaImportExport.spec.mjs`):**
```javascript
test('GET /api/personas/export returns 200 file, NOT 404 "persona export not found"', async ({ request }) => {
  const res = await request.get(`${BASE}/api/personas/export`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-disposition']).toMatch(/attachment; filename="apds-personas-\d{4}-\d{2}-\d{2}\.json"/);
});
```

**Source:** [Express routing docs](https://expressjs.com/en/guide/routing.html); [Medium: Managing Path Parameters in Express.js](https://medium.com/@gilbertandanje/managing-path-parameters-in-express-js-avoiding-route-conflicts-d9f5eefe8e68).

### Pattern 3: Batch Import — 200 with Summary vs 207 Multi-Status

**What:** CONTEXT.md locks the convention: partial-failure imports return **200 OK** with `{imported, skipped, errors}` (AWS/Kinesis-style), not 207.

**When to use:** When the API is a single-tenant internal endpoint (not a general-purpose REST framework). 207 exists for formal multi-status (WebDAV origin) but is noisier for simple summary responses.

**Example:**
```javascript
// src/routes/personasImportExport.js
router.post('/import', importLimiter, async (req, res, next) => {
  try {
    const envelope = parseOrThrow(importEnvelopeSchema, req.body);
    const incoming = Array.isArray(envelope) ? envelope : envelope.personas;

    if (incoming.length > 200) {
      return res.status(413).json({
        status: 413,
        message: 'Import exceeds max of 200 personas',
        code: 'IMPORT_TOO_LARGE',
      });
    }

    const summary = { imported: 0, skipped: 0, errors: [] };
    for (let i = 0; i < incoming.length; i++) {
      const raw = incoming[i];
      try {
        const cleaned = stripServerGeneratedFields(raw);
        const validated = parseOrThrow(personaCreateSchema, cleaned);
        const uniqueName = await resolveNameCollision(validated.name);
        await createPersona({ ...validated, name: uniqueName });
        summary.imported++;
      } catch (err) {
        summary.errors.push({ index: i, name: raw?.name ?? null, reason: err.message });
        summary.skipped++;
      }
    }

    res.status(200).json(summary);
  } catch (err) {
    next(err);   // Top-level parse failure → 422 via errorHandler
  }
});
```

**Why 200 instead of 207:** (1) Convention simplicity — the client always inspects the body; (2) consistency with existing APDS patterns (no 207 anywhere in codebase); (3) CONTEXT.md locked choice.

**Source:** [MDN 207 Multi-Status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/207); [apidog.com on bulk operations](https://apidog.com/blog/status-code-207-multi-status/); AWS Kinesis/SQS batch-API convention.

### Pattern 4: Service-Layer Weight-Sum Validation (following portfolioStore precedent)

**What:** Zod schema validates *shape* (field types, optionality). Service validates *business rules* (weight sum within tolerance).

**Example** (follows existing `portfolioStore.js` pattern):
```javascript
// src/services/personaStore.js — MODIFY createPersona
function assertWeightSum(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return;  // optional field
  const sum = holdings.reduce((acc, h) => acc + h.weight, 0);
  if (Math.abs(sum - 1.0) > 0.01) {
    throw new ValidationError(
      `Holdings weights must sum to 1.0 ± 0.01 (got ${sum.toFixed(4)})`
    );
  }
}

export async function createPersona({ name, capital, riskTolerance, investorType, description, holdings }) {
  // ... existing code ...
  if (holdings !== undefined) assertWeightSum(holdings);
  const persona = {
    // ... existing fields ...
    ...(holdings !== undefined ? { holdings } : {}),  // omit entirely when absent
    createdAt: now,
    updatedAt: now,
  };
  // ... existing save logic ...
}
```

**Why separate validation layers:** The schema-layer Zod can't express "sum within tolerance" without custom refinement; keeping the rule in the service keeps schemas declarative and reusable.

### Pattern 5: Content-Disposition JSON Attachment Download

```javascript
// src/routes/personasImportExport.js — export handler
router.get('/export', async (_req, res, next) => {
  try {
    const personas = await getPersonas();   // custom only (presets never in store)
    const envelope = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      count: personas.length,
      personas,
    };
    const dateStr = new Date().toISOString().slice(0, 10);  // YYYY-MM-DD
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="apds-personas-${dateStr}.json"`);
    res.json(envelope);
  } catch (err) {
    next(err);
  }
});
```

**Why `setHeader` over `res.attachment()`:** `res.attachment(filename)` sets Content-Disposition AND (possibly) infers Content-Type from extension; for JSON we want explicit control. `res.download(path)` is for file-system files, not in-memory objects.

**Source:** [MDN Content-Disposition](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Disposition); [Express res.attachment docs](https://www.geeksforgeeks.org/express-js-res-attachment-function/).

### Anti-Patterns to Avoid

- **Mutating the incoming persona object during import.** Always construct a new cleaned object: `const cleaned = { name, capital, ... }` — never `delete raw.id`. Matches CLAUDE.md immutability rule.
- **Mounting `/:id` before `/export`.** Guaranteed bug.
- **Using `||` for optional weight-sum check.** `if (holdings || holdings.length === 0)` — will short-circuit wrong way for `[]`. Use explicit `if (holdings !== undefined && holdings.length > 0)`.
- **Dropping the test at `reportBuilder.test.mjs:114-126` without replacement.** The whole point of that test is to document the old behaviour; DEBT-02 INVERTS it. Rewrite to assert the NEW behaviour ("custom persona with deployConfig derives SPY/TLT/GLD/CASH, NOT retail's all-CASH").
- **Loading the LM JSON via top-level `await import('...')`.** Can cause ESM evaluation-order issues in tests that mock `newsService`. Use `readFileSync` + `JSON.parse` at module init (synchronous, deterministic).
- **Letting import partial failures throw and bubble to errorHandler.** The whole point of `{imported, skipped, errors}` is a graceful summary. Each per-persona error is CAUGHT and recorded.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| CSV parsing for LM dictionary | Custom `split(',')` logic | Pre-process ONCE offline (Python script OR Node one-shot script in `scripts/`); commit the JSON output | CSV has quoting/escaping edge cases; run-once script avoids the complexity forever |
| Sentiment lexicon | Hand-curate another set of finance words | Use the verified SRAF LM master dictionary (1993-2025) | Peer-reviewed, cited in ~2000 academic papers; free for non-commercial |
| UUID generation for imports | `Date.now()` + random | Keep using existing `randomUUID()` from `node:crypto` in `personaStore.createPersona` | Already used; cryptographically strong; zero dep |
| JSON validation at route boundary | `typeof body.x !== 'string'` checks | Existing Zod schemas via `parseOrThrow()` | Already established in v1.0-v2.0; violating this breaks the error-code contract |
| Rate limiter | Custom in-memory window | Existing `express-rate-limit` v8 w/ draft-8 headers — just add `importLimiter` | Already installed; pattern established at `rateLimiter.js` |
| Name-collision counting | Parse suffix number + increment | Just loop: while name is taken, append ` (imported ${n++})` | Linear scan over ≤200 names is O(n²) but n ≤ 200, so 40k ops worst case — trivially fast |

**Key insight:** Every piece of this phase has a precedent in the existing codebase. The job is connecting patterns, not inventing them.

---

## Runtime State Inventory

Phase 9 is a pure additive-backend phase (no renames, no migrations, no production state changes). Applicable categories:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `data/personas.json` — existing file; Phase 9 adds optional `holdings` field to future-created records. Existing records remain valid (holdings absent → use fallback chain). | **No data migration needed.** Field is optional, and the fallback chain explicitly handles the absent case. |
| Live service config | None — no external service config holds any renamed string. | None — verified by review of `src/config/env.js`. |
| OS-registered state | None — no systemd/cron/pm2 entries reference Phase 9 assets. | None — verified by absence of deployment config beyond `npm start`. |
| Secrets/env vars | None new. `NEWSAPI_KEY` still used by newsService (unchanged). | None. |
| Build artifacts | None — ES modules run natively; no compiled backend output. Frontend `frontend/dist/` is Phase 10 concern. | None — but note that the `public/assets/index-D8xg3hvy.js` modified marker in git status is unrelated to Phase 9 (frontend bundle). |

**Pre-existing migration concern (out of Phase 9 scope but noted):** if any user has a non-empty `personas.json` with entries carrying `holdings: null` or `holdings: []` (the CONTEXT.md-locked rejection cases) from a hand-edit, Phase 9 will REJECT `PUT /personas/:id { holdings: [] }` at the schema boundary. This is the intended contract (empty-array rejection), and no existing record has `holdings` today, so no migration action needed.

---

## Common Pitfalls

### Pitfall 1: The existing `reportBuilder.test.mjs` asserts the OLD retail-fallback behaviour

**What goes wrong:** After applying the DEBT-02 fix to `reportBuilder.js:59`, the test at `tests/reportBuilder.test.mjs:114-126` (`'holdings remain PRESET_HOLDINGS.retail for custom personas (scoped decision)'`) FAILS because the assertion `expect(report.holdings.some(h => h.ticker === 'CASH'))` is no longer true for a conservative custom persona (deployConfig-derived holdings include SPY/TLT/GLD/CASH, not all-CASH).

**Why it happens:** That test was intentionally added to codify v1.1's silent-retail-fallback as a scoped decision, and it still passes in the v2.0 ship.

**How to avoid:** In the SAME commit that edits `reportBuilder.js:59`, rewrite those 13 lines to assert the new contract:
```javascript
it('custom persona with no holdings uses deployConfig-derived holdings (NOT retail fallback)', async () => {
  const custom = await createPersona({
    name: 'DEBT-02 Check',
    capital: 1e6,
    riskTolerance: 'conservative',   // → SPY/TLT/GLD/CASH mix
    investorType: 'retail',
  });
  const report = await buildReport(custom.id, custom);
  assert.ok(Array.isArray(report.holdings));
  assert.equal(report.holdingsSource, 'deploy_config_fallback');
  // Conservative template: bondTarget 33 + goldTarget 10 + equityTarget 40 + cashTarget 12 + intlTarget 5 → multi-ticker
  const tickers = report.holdings.map(h => h.ticker);
  assert.ok(tickers.includes('SPY'), 'SPY from equityTarget');
  assert.ok(tickers.includes('TLT'), 'TLT from bondTarget');
  assert.ok(tickers.length > 1, 'NOT just CASH (old retail fallback)');
});
```

**Warning signs:** Running `npm run test:unit` against Wave 3 (persona-holdings integration) shows red on `reportBuilder.test.mjs` after reportBuilder.js is edited but before the test is rewritten.

### Pitfall 2: Route mount order — GET /personas/export captured by GET /:id

**What goes wrong:** Without correct mount order, `GET /api/personas/export` hits the existing `personas.js` `GET /:id` handler, which calls `resolvePersona('export')`, throws `NotFoundError("Persona export not found")`, and returns 404 — looking like a missing feature instead of a routing bug.

**Why it happens:** Express `Router.use()` matches in mount order. Sub-routers are tested in the order they are attached to the parent. The existing `/:id` handler in `personas.js:24` accepts any string.

**How to avoid:** In `src/routes/index.js`, mount the new router **BEFORE** `personas`:
```javascript
router.use('/personas', personasImportExport);   // ADD FIRST
router.use('/personas', personas);                // EXISTING
```

**Verification:** Write a test in `personaImportExport.spec.mjs` that asserts `GET /api/personas/export` returns 200 with `Content-Disposition: attachment`. A 404 response in that test would directly surface this bug.

### Pitfall 3: LM lexicon file-size blowup

**What goes wrong:** Downloading the full SRAF CSV and converting naively yields a 4,150-word dictionary with many category columns (8+), plus sequence-number columns, plus word-count columns — unconverted JSON can exceed 2MB.

**Why it happens:** The SRAF CSV includes the lexicon PLUS statistical metadata (word frequency across 10-K filings per year, sequence numbers, Complexity column added in 2024).

**How to avoid:** Trim aggressively during conversion. Keep ONLY: `Word, Positive, Negative, Uncertainty, Litigious, Strong_Modal, Weak_Modal` (seven columns). Every word becomes a string; every "is-in-category" becomes membership in an array. Estimated output: ~4,150 entries × ~20 bytes per word + JSON overhead ≈ 250-400KB. Well under the 2MB ceiling.

**Warning signs:** Generated JSON file > 500KB → over-trimming hasn't happened. Open with `jq length` to count; `jq keys` to enumerate fields.

### Pitfall 4: W-7 single-word invariant violation from multi-word LM entries

**What goes wrong:** Some LM "strong modal" or "litigious" entries could be multi-word (unlikely — the SRAF master dictionary is overwhelmingly single-token). Any multi-word entry added to `lmScore` via `\b${word}\b` regex would silently never match, artificially deflating `lmScore`.

**Why it happens:** W-7 decision (Phase 7) documented that multi-word keywords cannot match via `\b` word boundaries.

**How to avoid:** Add a test that enforces the invariant on the LM lexicon:
```javascript
test('LM lexicon entries are all single-token (no whitespace)', () => {
  for (const cat of ['positive','negative','uncertainty','litigious','modalStrong','modalWeak']) {
    for (const word of lmLexicon[cat]) {
      assert.ok(!/\s/.test(word), `LM.${cat} has multi-word entry: "${word}"`);
    }
  }
});
```

Strip (or split) any multi-word entries during the build script. Since SRAF CSV is already single-token per cell, this is a safety net, not a likely issue.

### Pitfall 5: `personaStore.getPersonas()` race conditions on concurrent import

**What goes wrong:** Import iterates 200 personas sequentially, each calling `createPersona()` → `getPersonas()` → `saveJson()`. Two concurrent imports (unlikely but possible) from a buggy frontend could race on the file, losing records.

**Why it happens:** `personaStore.js` has a documented note: *"No file-level lock. Concurrent writes may lose records. Acceptable for single-user local dashboard."* This is preserved behaviour.

**How to avoid:** `importLimiter` (5 imports/min per IP) mitigates. Additionally, because import is sequential-per-request and the rate limit blocks rapid-fire, concurrent imports from the same client are essentially impossible. Document the limitation in a code comment; DO NOT attempt to introduce a file lock in Phase 9 (out of scope).

**Warning signs:** None in normal usage. If the SPA ever offers "upload multiple files simultaneously", revisit.

### Pitfall 6: Strip-fields leaks that must happen before Zod validation

**What goes wrong:** Incoming import payload may include `id`, `capitalLabel`, `createdAt`, `updatedAt`, `deployConfig`. If any of these are passed through to `personaCreateSchema.parse()`, Zod's `.strict()` (if set) would reject — or worse, extra fields could leak into the created persona via object spread.

**Why it happens:** `z.object({...}).parse()` by default drops extra fields (passthrough is off). BUT the code might then do `{ ...raw, name: validated.name }` — leaking `id` and `deployConfig`.

**How to avoid:** Strip BEFORE validate, always use the VALIDATED object for construction:
```javascript
function stripServerGeneratedFields(raw) {
  const { id, createdAt, updatedAt, capitalLabel, deployConfig, ...rest } = raw ?? {};
  return rest;
}

const cleaned = stripServerGeneratedFields(rawPersona);
const validated = parseOrThrow(personaCreateSchema, cleaned);   // only known fields
await createPersona(validated);    // server re-generates id, createdAt, deployConfig
```

**Warning signs:** Test one payload with a `deployConfig.immediateDefensivePct: 9999` sabotage value — the resulting persona must have the canonical template value, not 9999.

### Pitfall 7: Zod v3 union-type handling for `z.union([envelope, array])`

**What goes wrong:** `z.union([...])` returns the result of the FIRST matching branch. If both envelope and bare-array schemas accept the input for any reason, behaviour is ambiguous.

**Why it happens:** Envelope schema `{ personas: [...] }` and bare-array schema `[...]` are disjoint (object vs array types at the top level), so this isn't actually ambiguous. BUT if someone writes `z.array(personaCreateSchema)` for the array branch AND forgets `.strict()` on the envelope branch, a random `{foo: "bar"}` would fail both branches with a muddled error.

**How to avoid:** Use `z.discriminatedUnion` where possible (not applicable here since there's no discriminator field). Alternative: `z.union([envelope, bareArray])` with explicit error messages in both branches:
```javascript
const envelopeSchema = z.object({
  schemaVersion: z.literal(1).optional(),
  exportedAt: z.string().optional(),
  count: z.number().optional(),
  personas: z.array(z.unknown()).max(200),   // validate each persona per-row inside handler
});
const bareArraySchema = z.array(z.unknown()).max(200);
const importBodySchema = z.union([envelopeSchema, bareArraySchema]);
```

Note: the inner `personaCreateSchema` validation happens per-row inside the handler loop (because it must be caught per-persona for partial-failure reporting), NOT at the envelope schema boundary.

### Pitfall 8: `fetch` mocking in signalService tests leaks across runs due to cached LM import

**What goes wrong:** The existing `signalService.test.mjs` uses an `import(`...?sigt=${bust}`)` trick to bypass ES module caching for `signalService.js`. If the LM JSON is imported INSIDE signalService (via `import data from ...`), the cache-bust query string trick might not invalidate the underlying LM data module, leading to subtle test bleed.

**Why it happens:** ES module caching is keyed by resolved module URL. Nested imports within the cache-busted module re-use the inner module's cache.

**How to avoid:** Use synchronous `readFileSync` + `JSON.parse` at `signalService.js` module-init time. The lexicon becomes plain data, not an ES module, and the cache-bust trick works unchanged. Align with `personaStore.js:43-50` convention.

**Warning signs:** Adding LM integration to `signalService.test.mjs` causes the test at line 131 ("neutral on empty articles") to suddenly score non-zero due to stale LM state.

---

## Code Examples

Verified patterns from the existing codebase:

### Existing rate limiter pattern (verbatim from `src/middleware/rateLimiter.js`)

```javascript
// src/middleware/rateLimiter.js — ADD importLimiter at end
export const importLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,   // PIO — import is expensive (200 personas × disk I/O)
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Import throttled — try again in a minute.', code: 'RATE_LIMITED' },
});
```

### Existing Zod parse-and-throw pattern (verbatim from `src/routes/helpers.js:11`)

```javascript
// Used at EVERY route boundary in Phase 9 new routes:
import { parseOrThrow } from './helpers.js';
// ...
const validated = parseOrThrow(personaCreateSchema, cleaned);
```

### Existing sub-router file layout (verbatim from `src/routes/forecast.js:39-42`)

```javascript
import { Router } from 'express';
import { importLimiter } from '../middleware/rateLimiter.js';
// ...
const router = Router();
// Apply limiter only to import (NOT to export — use default apiLimiter):
router.post('/import', importLimiter, async (req, res, next) => { ... });
router.get('/export', async (req, res, next) => { ... });
export default router;
```

### Existing service-layer immutable update (verbatim from `src/services/personaStore.js:137-158`)

```javascript
const updatedPersona = {
  ...existing,
  ...(patch.holdings !== undefined
    ? { holdings: patch.holdings === null ? undefined : patch.holdings }
    : {}),   // null clears; undefined leaves unchanged
  updatedAt: new Date().toISOString(),
};
const updatedList = [...all.slice(0, idx), updatedPersona, ...all.slice(idx + 1)];
```

**Caveat on null-clears:** `JSON.stringify` writes `undefined` → key omitted. `null` → key kept with null value. If CONTEXT.md's contract is "null in PATCH = clear", the service should translate `null` → `undefined` before persisting, so the loaded-back record cleanly looks like "holdings absent". Verify in a unit test: `PUT /:id { holdings: null }` → persisted file no longer contains `holdings` field.

### LM integration (target shape based on existing `scoreSentiment`)

```javascript
// src/services/signalService.js — MODIFY
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LM_PATH = path.join(__dirname, '..', 'data', 'loughran-mcdonald-lexicon.json');
const LM = JSON.parse(readFileSync(LM_PATH, 'utf-8'));

export const LM_WEIGHT = 2;

function countWordsFromList(text, wordList) {
  const lower = text.toLowerCase();
  let count = 0;
  for (const kw of wordList) {
    const pattern = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    const matches = lower.match(pattern);
    if (matches) count += matches.length;
  }
  return count;
}

export function scoreSentiment(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return { netScore: 0, kwScore: 0, lmScore: 0, lexiconSource: [], lmCategories: { positive:0, negative:0, uncertainty:0, litigious:0, modalStrong:0, modalWeak:0 } };
  }
  const kwPos = countWordsFromList(text, POSITIVE_KEYWORDS);
  const kwNeg = countWordsFromList(text, NEGATIVE_KEYWORDS);
  const kwScore = kwPos - kwNeg;

  const lmPos = countWordsFromList(text, LM.positive);
  const lmNeg = countWordsFromList(text, LM.negative);
  const lmLit = countWordsFromList(text, LM.litigious);
  const lmUnc = countWordsFromList(text, LM.uncertainty);
  const lmModalS = countWordsFromList(text, LM.modalStrong);
  const lmModalW = countWordsFromList(text, LM.modalWeak);
  const lmScore = lmPos - lmNeg - lmLit;   // litigious direction: bearish per CONTEXT.md

  const netScore = kwScore + lmScore * LM_WEIGHT;

  const lexiconSource = [];
  if (kwPos + kwNeg > 0) lexiconSource.push('keyword');
  if (lmPos + lmNeg + lmLit + lmUnc + lmModalS + lmModalW > 0) lexiconSource.push('loughran-mcdonald');

  return {
    netScore,
    kwScore,
    lmScore,
    lexiconSource,
    lmCategories: { positive: lmPos, negative: lmNeg, uncertainty: lmUnc, litigious: lmLit, modalStrong: lmModalS, modalWeak: lmModalW },
  };
}
```

**Caveat:** This changes `scoreSentiment`'s return shape from `number` to object. All current callers (`aggregateScore` at line 93) must be updated to read `.netScore`. Existing tests at `tests/signalService.test.mjs:6-28` use `>= 3`, `<= -2`, `=== 0` — they will need `.netScore` suffixing after the change.

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|---|---|---|---|
| Keyword-only sentiment (v2.0 Phase 7) | LM-weighted hybrid (Phase 9) | 2026-04-19 (this phase) | LM is finance-tuned, cuts false positives like "rally" in "political rally" if LM down-weights or overrides |
| `PRESET_HOLDINGS.retail` silent fallback (v1.1) | 3-step precedence (this phase, DEBT-02) | 2026-04-19 (this phase) | Fixes INT-MED-1 from v2.0 audit |
| Persona-only config (no holdings, v1.1-v2.0) | Optional holdings field (this phase) | 2026-04-19 (this phase) | Users can customize allocations per persona |
| No persona portability (v1.1-v2.0) | JSON export/import (this phase) | 2026-04-19 (this phase) | Config backup and cross-machine transport |
| Zod v3 | Zod v4.3.6 available | Q4 2025 (zod release) | Project remains on v3.25.76; v4 is a breaking change with expanded type inference — NOT in scope for Phase 9 |

**Deprecated/outdated:** None. No v1.x code needs deprecation; this phase is purely additive except for the DEBT-02 one-line swap.

---

## Open Questions

1. **LM `constraining` category handling**
   - What we know: CONTEXT.md explicitly omits `constraining` from scoring. SRAF master dictionary DOES ship `constraining`.
   - What's unclear: Whether to include `constraining` in the lexicon JSON at all (for future use) or strip it during the build.
   - Recommendation: Strip during build. CONTEXT.md shape is explicit: six categories only (positive/negative/uncertainty/litigious/modalStrong/modalWeak). Leaves future expansion as a trivial re-run of the build script.

2. **LM version field — "2024" or "2025"?**
   - What we know: CONTEXT.md says `version: "2024"`; SRAF CSV is titled `1993-2025`.
   - What's unclear: The CONTEXT.md value is a semantic label, not the data coverage window.
   - Recommendation: Use `version: "1993-2025"` to match the source file's declared coverage. Document in the JSON comment that "version" tracks SRAF's declared coverage, not an APDS-internal semver.

3. **How should `buildReport` import `holdingsFromDeployConfig`?**
   - What we know: The helper currently lives in `src/routes/forecast.js:58-86`. CONTEXT.md (Deferred Ideas) explicitly says Claude's discretion.
   - What's unclear: Duplicate the ~20 lines in reportBuilder vs. extract to shared `src/services/holdingsDerivation.js`.
   - Recommendation: Extract during Phase 9 to `src/services/holdingsDerivation.js`. Both forecast.js and reportBuilder.js import from there. 20 lines × 2 places = drift risk; one place = safe. This is a 5-minute refactor with a tight test surface.

4. **PUT `/personas/:id { holdings: null }` wire contract**
   - What we know: CONTEXT.md says "null clears back to fallback chain".
   - What's unclear: Whether JSON reload finds `holdings: null` or no key at all.
   - Recommendation: Plan the service to translate `null` → `undefined` before writing, so the written file has NO `holdings` key (cleaner semantic). Unit test: read `data/personas.json` after a null-clear and assert `'holdings' in record === false`.

---

## Sources

### Primary (HIGH confidence)
- `src/services/signalService.js:46-63` — target insertion point for LM integration
- `src/services/personaStore.js:95-159` — CRUD pattern to extend
- `src/schemas/personaSchema.js:7-17` — Zod schema to extend with optional `holdings`
- `src/schemas/portfolioSchema.js:7-13` — source of `holdingSchema` to extract
- `src/routes/forecast.js:140-156` — existing W-5 3-step pattern; same pattern added for `persona.holdings` as step 1
- `src/services/reportBuilder.js:59` — the DEBT-02 target line
- `src/routes/personas.js:24-66` — existing CRUD routes (not modified, but shape reference)
- `src/routes/index.js:14-26` — route mount order (MUST be modified)
- `src/middleware/rateLimiter.js:1-37` — pattern for `importLimiter`
- `src/errors/AppError.js:1-38` — typed error classes
- `tests/signalService.test.mjs:1-162` — test patterns, W-7 invariant
- `tests/personaStore.test.mjs:1-172` — tmpdir-based store tests
- `tests/reportBuilder.test.mjs:114-126` — test that MUST be rewritten as part of DEBT-02
- `CLAUDE.md` — full project conventions
- `package.json:19-35` — dependency list (all already installed)
- [Notre Dame SRAF master dictionary landing page](https://sraf.nd.edu/loughranmcdonald-master-dictionary/)
- [Express routing official docs](https://expressjs.com/en/guide/routing.html)
- [MDN Content-Disposition header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Disposition)
- [MDN 207 Multi-Status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/207)

### Secondary (MEDIUM confidence)
- [EmilHvitfeldt/textdata lexicon_loughran.R](https://github.com/EmilHvitfeldt/textdata/blob/main/R/lexicon_loughran.R) — confirms ~4,150-word dictionary after category-wise extraction and lowercasing (R package that does essentially the same transform this phase needs)
- [quanteda/quanteda.sentiment LoughranMcDonald docs](https://github.com/quanteda/quanteda.sentiment/blob/master/man/data_dictionary_LoughranMcDonald.Rd) — cross-validates category names
- [Medium: Managing Path Parameters in Express.js](https://medium.com/@gilbertandanje/managing-path-parameters-in-express-js-avoiding-route-conflicts-d9f5eefe8e68) — route-order best practices
- [apidog.com: Status Code 207 Multi-Status](https://apidog.com/blog/status-code-207-multi-status/) — AWS/Kinesis batch-API convention of 200+summary vs 207

### Tertiary (LOW confidence — flagged for validation)
- 2014 word counts from search snippet (negative 2355, positive 354, uncertainty 297, litigious 903, strong modal 68, weak modal 184 or similar) — USED ONLY as a size-budget heuristic. The actual numbers in the 2025 master dictionary must be measured empirically by running the build script. Don't bake these numbers into any assertion.

---

## Metadata

**Confidence breakdown:**

| Area | Level | Reason |
|---|---|---|
| Standard Stack | HIGH | All dependencies already in `package.json`, verified by `npm view` |
| Architecture | HIGH | All patterns have direct precedents in existing code |
| Pitfalls | HIGH | Pitfalls 1, 2, 6 are concrete (Pitfall 1 is LITERALLY a named test in the existing suite); others are defensive |
| LM dictionary sourcing | MEDIUM-HIGH | SRAF URL verified live; CSV format confirmed; exact word counts for 2025 version not verified (need to run build) |
| Route ordering convention | HIGH | Confirmed by Express docs + multiple secondary sources |
| Import 200-vs-207 convention | MEDIUM | CONTEXT.md locks 200; industry practice split — both are defensible. Our choice is consistent with AWS batch-API convention |
| Test coverage targets | HIGH | Existing test files are all present and follow node:test patterns |

**Research date:** 2026-04-19
**Valid until:** 2026-05-19 (30 days — SRAF dictionary URLs are stable; npm versions of express-rate-limit and zod don't change quickly enough to invalidate within a month)

## RESEARCH COMPLETE
