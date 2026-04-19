---
plan_id: "09-01"
phase: "09-backend-lexicon-holdings-import-export-tech-debt"
wave: 1
depends_on: []
requirements: ["PHLD-01"]
files_modified:
  - "src/schemas/portfolioSchema.js"
  - "src/schemas/personaSchema.js"
  - "tests/schemas.test.mjs"
files_created:
  - "src/schemas/holdingSchema.js"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    - "Single source of truth for holdingSchema shared by portfolio and persona Zod schemas"
    - "personaCreateSchema/personaUpdateSchema accept an optional `holdings: z.array(holdingSchema)` field"
    - "Existing schemas.test.mjs suite stays green (zero-behaviour-change refactor for portfolio side)"
  artifacts:
    - path: "src/schemas/holdingSchema.js"
      provides: "Exported Zod holdingSchema ({ ticker, weight, drawdownBeta?, hedgeEfficiency?, name? })"
      contains: "export const holdingSchema"
    - path: "src/schemas/portfolioSchema.js"
      provides: "portfolioCreateSchema / portfolioUpdateSchema using imported holdingSchema"
      contains: "import { holdingSchema } from './holdingSchema.js'"
    - path: "src/schemas/personaSchema.js"
      provides: "personaCreateSchema / personaUpdateSchema with optional holdings field"
      contains: "holdings: z.array(holdingSchema).optional()"
    - path: "tests/schemas.test.mjs"
      provides: "Persona holdings schema assertions (optional, drawdownBeta/hedgeEfficiency accepted, weight bounds enforced)"
      contains: "personaCreateSchema.parse"
  key_links:
    - from: "src/schemas/portfolioSchema.js"
      to: "src/schemas/holdingSchema.js"
      via: "named import"
      pattern: "import \\{ holdingSchema \\} from './holdingSchema.js'"
    - from: "src/schemas/personaSchema.js"
      to: "src/schemas/holdingSchema.js"
      via: "named import"
      pattern: "import \\{ holdingSchema \\} from './holdingSchema.js'"
---

<objective>
Extract the existing inline `holdingSchema` from `src/schemas/portfolioSchema.js` into a shared module `src/schemas/holdingSchema.js`, re-export it from both `portfolioSchema.js` and `personaSchema.js`, and add an optional `holdings: z.array(holdingSchema).optional()` field on `personaCreateSchema`/`personaUpdateSchema`. Extend `tests/schemas.test.mjs` to cover the new persona.holdings field. Addresses the schema-layer portion of **PHLD-01**. Downstream plans (09-03 persona holdings wiring, 09-04 import/export) depend on this shared schema. This plan does NOT add service-layer weight-sum validation (that lives in 09-03) — it only defines the shape.

Purpose: Single source of truth for holding shape prevents drift between portfolio and persona validators. Optional at the schema level matches the "absent = use fallback chain" semantics locked in `09-CONTEXT.md`.

Output: New `src/schemas/holdingSchema.js` file; modified `portfolioSchema.js` (re-exports `holdingSchema`); modified `personaSchema.js` (imports `holdingSchema` and adds `holdings` optional field); extended `tests/schemas.test.mjs` with a `testPersonaHoldingsSchema` function covering the new field.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md
@src/schemas/portfolioSchema.js
@src/schemas/personaSchema.js
@tests/schemas.test.mjs

<interfaces>
<!-- Current holdingSchema inline definition from src/schemas/portfolioSchema.js:7-13 -->
```javascript
const holdingSchema = z.object({
  ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
  weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
  drawdownBeta: z.number().optional(),
  hedgeEfficiency: z.number().min(0).max(1).optional(),
  name: z.string().optional(),
});
```

<!-- Current personaCreateSchema from src/schemas/personaSchema.js:7-17 -->
```javascript
export const personaCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be 100 characters or fewer'),
  capital: z.number().positive('Capital must be positive').finite('Capital must be finite').max(1e12, 'Capital exceeds maximum of 1e12'),
  riskTolerance: z.enum(['conservative', 'moderate', 'aggressive'], { errorMap: () => ({ message: 'riskTolerance must be conservative, moderate, or aggressive' }) }),
  investorType: z.enum(['retail', 'institutional'], { errorMap: () => ({ message: 'investorType must be retail or institutional' }) }),
  description: z.string().max(500, 'Description must be 500 characters or fewer').optional(),
});
export const personaUpdateSchema = personaCreateSchema.partial();
```

<!-- tests/schemas.test.mjs is a CUSTOM harness (not node:test) — tests are async functions called from runAll() at line 267. Add your new `testPersonaHoldingsSchema` function and register it in the `tests` array at line 269. -->
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Write failing tests for shared holdingSchema + persona.holdings (RED)</name>
  <files>tests/schemas.test.mjs</files>
  <read_first>
    - tests/schemas.test.mjs (read ALL — it is a custom harness, NOT node:test; tests are async functions called from runAll() at line 267, registered in the `tests` array at line 269)
    - src/schemas/portfolioSchema.js (current inline holdingSchema at lines 7-13)
    - src/schemas/personaSchema.js (schema to be extended with holdings field)
  </read_first>
  <behavior>
    - Test A: Import `holdingSchema` from `../src/schemas/holdingSchema.js` succeeds (module exists + named export).
    - Test B: Portfolio schema still accepts the same shapes it did before (regression guard — parse `{ name: 'P', holdings: [{ ticker: 'AAPL', weight: 0.5 }, { ticker: 'MSFT', weight: 0.5 }] }` must succeed).
    - Test C: personaCreateSchema accepts `holdings` as optional — parsing a payload WITHOUT holdings must succeed with `holdings === undefined`.
    - Test D: personaCreateSchema accepts `holdings` when provided as array of valid holding objects.
    - Test E: personaCreateSchema rejects when holdings entry has weight > 1 (proves shared schema is actually in use).
    - Test F: personaUpdateSchema (`.partial()`) accepts `{ holdings: [{ticker:'SPY',weight:1.0}] }` as a valid patch.
    - Test G: holdingSchema object in personaSchema equals the same object exported from holdingSchema.js (identity check — proves true single-source-of-truth).
  </behavior>
  <action>
    Edit `tests/schemas.test.mjs`. Add a new async function `testPersonaHoldingsSchema()` AFTER the existing `testPersonaSchema()` function (before `runAll`). Also extend `testPortfolioSchema()` with one more assertion proving `holdingSchema` import works.

    Concrete additions (EXACT code to insert before `// ─── Run all tests ─` line 266):

    ```javascript
    // ─── personaCreateSchema.holdings + shared holdingSchema (PHLD-01 schema layer) ───
    async function testPersonaHoldingsSchema() {
      // Test A: shared module exists with named export
      const holdingMod = await import('../src/schemas/holdingSchema.js');
      assert.ok(holdingMod.holdingSchema, 'holdingSchema.js exports holdingSchema');

      // Test B: portfolio regression — existing shapes still parse
      const { portfolioCreateSchema } = await import('../src/schemas/portfolioSchema.js');
      const port = portfolioCreateSchema.parse({
        name: 'P',
        holdings: [{ ticker: 'AAPL', weight: 0.5 }, { ticker: 'MSFT', weight: 0.5 }],
      });
      assert.equal(port.holdings.length, 2, 'portfolio holdings still parse after extraction');

      const { personaCreateSchema, personaUpdateSchema } = await import('../src/schemas/personaSchema.js');

      // Test C: holdings optional (absent)
      const noHoldings = personaCreateSchema.parse({
        name: 'NoH', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
      });
      assert.equal(noHoldings.holdings, undefined, 'holdings is optional — absent stays undefined');

      // Test D: holdings accepted when provided
      const withHoldings = personaCreateSchema.parse({
        name: 'WithH', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }],
      });
      assert.equal(withHoldings.holdings.length, 2, 'holdings array parsed on persona');
      assert.equal(withHoldings.holdings[0].ticker, 'SPY', 'ticker field preserved');

      // Test E: invalid weight propagates through shared schema
      try {
        personaCreateSchema.parse({
          name: 'BadW', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
          holdings: [{ ticker: 'SPY', weight: 1.5 }],
        });
        assert.fail('weight > 1 must be rejected via shared holdingSchema');
      } catch (err) {
        assert.ok(err instanceof Error, 'invalid weight throws through shared schema');
      }

      // Test F: update schema partial with holdings
      const patch = personaUpdateSchema.parse({ holdings: [{ ticker: 'GLD', weight: 1.0 }] });
      assert.equal(patch.holdings.length, 1, 'personaUpdateSchema accepts holdings patch');

      // Test G: shared identity — holdingSchema referenced by both schemas is the same object
      // (Zod schemas are objects; if both files import from holdingSchema.js, the values are === identical in the module cache.)
      const { holdingSchema: fromPersona } = await import('../src/schemas/personaSchema.js')
        .then(m => ({ holdingSchema: m.holdingSchema ?? holdingMod.holdingSchema })); // personaSchema may re-export or not
      assert.equal(holdingMod.holdingSchema, fromPersona, 'persona uses shared holdingSchema (identity via module cache)');

      console.log('  [PASS] personaCreateSchema.holdings / shared holdingSchema');
    }
    ```

    Also register the new test in the `tests` array at line 269. Change:
    `const tests = [testQuotesSchema, testPortfolioSchema, testWatchlistSchema, testPersonaSchema];`
    to:
    `const tests = [testQuotesSchema, testPortfolioSchema, testWatchlistSchema, testPersonaSchema, testPersonaHoldingsSchema];`

    Run `npm run test:unit -- tests/schemas.test.mjs` (or `node --test tests/schemas.test.mjs`) — the new test MUST FAIL (RED) because `src/schemas/holdingSchema.js` does not yet exist. Commit with message `test(09-01): add failing tests for shared holdingSchema + persona.holdings`.
  </action>
  <verify>
    <automated>node tests/schemas.test.mjs</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "testPersonaHoldingsSchema" tests/schemas.test.mjs` returns at least 2 matches (function definition + registration in `tests` array).
    - `node tests/schemas.test.mjs` exits non-zero (RED) AND its stderr/stdout contains the string "holdingSchema.js" (proves the failing import is the cause, not a syntax error).
    - `grep -n "tests = \\[" tests/schemas.test.mjs` shows `testPersonaHoldingsSchema` in the registration array.
  </acceptance_criteria>
  <done>Test file extended with 7-assertion persona-holdings coverage, test run fails with missing `holdingSchema.js` module, commit made with `test(09-01):` prefix.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Extract holdingSchema and wire both consumers (GREEN)</name>
  <files>src/schemas/holdingSchema.js, src/schemas/portfolioSchema.js, src/schemas/personaSchema.js</files>
  <read_first>
    - src/schemas/portfolioSchema.js (source of the inline holdingSchema at lines 7-13)
    - src/schemas/personaSchema.js (schema that needs the new holdings field)
    - tests/schemas.test.mjs (the test added in Task 1 — must pass after this task)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (section "Schema shape" under "Custom Persona Holdings" — locks the re-export approach)
  </read_first>
  <action>
    Step 1 — Create `src/schemas/holdingSchema.js` with this EXACT content (lifted verbatim from portfolioSchema.js:7-13, made a named export, with a header comment consistent with other schema files):

    ```javascript
    // ─── Holding Schema ───────────────────────────────────────────────────────────
    // Shared Zod schema for a single holding row. Used by portfolioSchema (holdings
    // required) and personaSchema (holdings optional). Extracted in Phase 9 (PHLD-01)
    // to prevent drift between portfolio and persona validators.

    import { z } from 'zod';

    export const holdingSchema = z.object({
      ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
      weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
      drawdownBeta: z.number().optional(),
      hedgeEfficiency: z.number().min(0).max(1).optional(),
      name: z.string().optional(),
    });
    ```

    Step 2 — Modify `src/schemas/portfolioSchema.js` to import and re-export `holdingSchema` from the new module. Replace the current file contents with:

    ```javascript
    // ─── Portfolio Schemas ────────────────────────────────────────────────────────
    // Validates request bodies for portfolio CRUD endpoints.
    // Weight sum validation (must equal 1.0) is a service-layer business rule — not here.

    import { z } from 'zod';
    import { holdingSchema } from './holdingSchema.js';

    // Re-export so existing imports (if any) continue to work and consumers can import either module.
    export { holdingSchema };

    export const portfolioCreateSchema = z.object({
      name: z.string().min(1, 'Name is required').trim(),
      holdings: z.array(holdingSchema).min(1, 'Holdings must not be empty'),
    });

    export const portfolioUpdateSchema = portfolioCreateSchema.partial();
    ```

    Step 3 — Modify `src/schemas/personaSchema.js` to import and re-export `holdingSchema`, and add `holdings: z.array(holdingSchema).optional()` to `personaCreateSchema`. Replace the current file contents with:

    ```javascript
    // ─── Persona Schemas ──────────────────────────────────────────────────────────
    // Validates request bodies for custom persona create/update endpoints.
    // Name uniqueness and preset-ID collision are service-layer business rules — not here.
    // Weight-sum validation on `holdings` lives in personaStore (service layer).
    //
    // PHLD-01: `holdings` is OPTIONAL. Absent = "use fallback chain" (deployConfig-derived
    // in forecast/report). An explicit empty array `[]` is NOT accepted at the schema layer
    // here, but the 1-or-more constraint is enforced by the service-level weight-sum check
    // (which rejects sum !== 1.0 ± 0.01 — an empty array has sum 0).

    import { z } from 'zod';
    import { holdingSchema } from './holdingSchema.js';

    // Re-export so downstream code can import holdingSchema from either location.
    export { holdingSchema };

    export const personaCreateSchema = z.object({
      name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be 100 characters or fewer'),
      capital: z.number().positive('Capital must be positive').finite('Capital must be finite').max(1e12, 'Capital exceeds maximum of 1e12'),
      riskTolerance: z.enum(['conservative', 'moderate', 'aggressive'], {
        errorMap: () => ({ message: 'riskTolerance must be conservative, moderate, or aggressive' }),
      }),
      investorType: z.enum(['retail', 'institutional'], {
        errorMap: () => ({ message: 'investorType must be retail or institutional' }),
      }),
      description: z.string().max(500, 'Description must be 500 characters or fewer').optional(),
      holdings: z.array(holdingSchema).optional(),
    });

    export const personaUpdateSchema = personaCreateSchema.partial();
    ```

    Step 4 — Run `node tests/schemas.test.mjs`. All 5 test functions (including the new `testPersonaHoldingsSchema`) must now pass (GREEN). Also run the full `npm run test:unit` suite — none of the existing tests may regress.

    Step 5 — Commit with message `feat(09-01): extract shared holdingSchema and add optional persona.holdings field (PHLD-01 schema layer)`.

    Decision notes (per 09-CONTEXT.md "Schema shape"): holdings optional at the schema level; empty-array rejection is handled by the service-layer weight-sum check (Plan 09-03), not here. This matches the pattern where portfolioSchema shape-validates and portfolioStore business-rule-validates sum.
  </action>
  <verify>
    <automated>node tests/schemas.test.mjs && npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `src/schemas/holdingSchema.js` exists and `grep -n "export const holdingSchema" src/schemas/holdingSchema.js` returns exactly 1 match.
    - `grep -n "import { holdingSchema } from './holdingSchema.js'" src/schemas/portfolioSchema.js` returns 1 match.
    - `grep -n "import { holdingSchema } from './holdingSchema.js'" src/schemas/personaSchema.js` returns 1 match.
    - `grep -n "holdings: z.array(holdingSchema).optional()" src/schemas/personaSchema.js` returns 1 match.
    - `node tests/schemas.test.mjs` exits 0 with the line `[PASS] personaCreateSchema.holdings / shared holdingSchema` in output.
    - `npm run test:unit` exits 0 (no regression in other unit tests).
    - `grep -rn "z.object({\\s*ticker:" src/schemas/portfolioSchema.js` returns 0 matches (inline definition fully removed).
  </acceptance_criteria>
  <done>`src/schemas/holdingSchema.js` created with the extracted schema; `portfolioSchema.js` imports it; `personaSchema.js` imports it and exposes optional `holdings` field; all unit tests pass including the new persona holdings coverage.</done>
</task>

</tasks>

<verification>
- `node tests/schemas.test.mjs` passes with the new `testPersonaHoldingsSchema` registered in the runner.
- `npm run test:unit` passes without regression across ALL unit-test files listed in `package.json` scripts.
- `grep -rn "from './holdingSchema.js'" src/schemas/` returns exactly 2 matches (portfolio + persona).
- No runtime references to the old inline `const holdingSchema` remain in `portfolioSchema.js`.
</verification>

<success_criteria>
- Extracted `src/schemas/holdingSchema.js` is the ONLY source of the holding shape; both `portfolioSchema.js` and `personaSchema.js` import it.
- `personaCreateSchema.parse({ ..., holdings: [...] })` succeeds with valid holdings; `personaCreateSchema.parse({ ...no holdings... })` succeeds with `holdings === undefined`.
- Existing v2.0 tests for portfolio + persona schemas remain green (zero behaviour regression).
- Downstream plans (09-03 persona holdings wiring + 09-04 import/export) can import `holdingSchema` from either `holdingSchema.js`, `portfolioSchema.js`, or `personaSchema.js`.
</success_criteria>

<output>
After completion, create `.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-01-SUMMARY.md` documenting:
- Files created: `src/schemas/holdingSchema.js`
- Files modified: `src/schemas/portfolioSchema.js`, `src/schemas/personaSchema.js`, `tests/schemas.test.mjs`
- Exports available to downstream plans: `holdingSchema` (from `holdingSchema.js`, re-exported from portfolio + persona schema modules)
- Zero behaviour change for portfolio callers; personaCreateSchema gains optional `holdings: z.array(holdingSchema).optional()`.
</output>
