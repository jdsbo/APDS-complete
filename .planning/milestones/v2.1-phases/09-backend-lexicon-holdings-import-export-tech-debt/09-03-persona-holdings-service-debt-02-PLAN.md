---
plan_id: "09-03"
phase: "09-backend-lexicon-holdings-import-export-tech-debt"
wave: 2
depends_on: ["09-01"]
requirements: ["PHLD-01", "PHLD-02", "PHLD-03", "DEBT-02"]
files_modified:
  - "src/services/personaStore.js"
  - "src/services/reportBuilder.js"
  - "src/routes/forecast.js"
  - "src/routes/reports.js"
  - "tests/personaStore.test.mjs"
  - "tests/reportBuilder.test.mjs"
  - "tests/personas.spec.mjs"
  - "tests/reports.spec.mjs"
  - "package.json"
files_created:
  - "src/services/holdingsDerivation.js"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    - "POST /api/personas accepts optional `holdings` array, persists it in data/personas.json, and rejects weight-sum deviation > 0.01 with HTTP 422"
    - "PUT /api/personas/:id accepts a `holdings` patch; `null` clears the field back to the fallback chain"
    - "GET /api/forecast/persona/:personaId uses `persona.holdings` when present (holdingsSource: 'persona_holdings'); falls back to preset → deployConfig"
    - "GET /api/defense-report?persona=cp_* returns `holdings` from `persona.holdings` when the custom persona has explicit holdings; otherwise deployConfig-derived; NEVER silent retail fallback"
    - "reportBuilder output carries `holdingsSource: 'persona_holdings' | 'preset_holdings' | 'deploy_config_fallback'`"
    - "The existing reportBuilder.test.mjs assertion at lines 114-126 is rewritten atomically with the reportBuilder.js fix so tests remain green across the DEBT-02 fix commit"
  artifacts:
    - path: "src/services/holdingsDerivation.js"
      provides: "Shared `holdingsFromDeployConfig(deployConfig)` helper used by both forecast.js and reportBuilder.js"
      exports: ["holdingsFromDeployConfig", "isAllCash"]
    - path: "src/services/personaStore.js"
      provides: "createPersona / updatePersona accepting optional holdings with service-level weight-sum validation; null-in-PATCH clears the field"
    - path: "src/services/reportBuilder.js"
      provides: "3-step holdings precedence: persona.holdings → PRESET_HOLDINGS[id] (preset only) → deployConfig fallback; exposes holdingsSource"
      contains: "holdingsSource"
    - path: "src/routes/forecast.js"
      provides: "/persona/:personaId handler precedence includes persona.holdings as step 1"
      contains: "persona_holdings"
    - path: "src/routes/reports.js"
      provides: "defense-report route passes resolved custom persona into buildReport so DEBT-02 fallback chain has access to persona.holdings"
  key_links:
    - from: "src/routes/forecast.js"
      to: "src/services/holdingsDerivation.js"
      via: "named import holdingsFromDeployConfig"
      pattern: "from '../services/holdingsDerivation.js'"
    - from: "src/services/reportBuilder.js"
      to: "src/services/holdingsDerivation.js"
      via: "named import holdingsFromDeployConfig"
      pattern: "from './holdingsDerivation.js'"
    - from: "src/routes/reports.js"
      to: "src/services/reportBuilder.js"
      via: "buildReport(personaId, resolvedPersona)"
      pattern: "buildReport\\(personaId, persona\\)"
---

<objective>
Extend `personaStore` to persist an optional `holdings` field with service-level weight-sum validation (PHLD-01 service layer), extract `holdingsFromDeployConfig` from `src/routes/forecast.js` into a new shared `src/services/holdingsDerivation.js`, insert `persona.holdings` as the new Step 1 of the holdings-precedence chain in `forecast.js` (PHLD-02), and fix `reportBuilder.js:59` to use the same 3-step precedence (PHLD-03, **DEBT-02** — closes INT-MED-1 silent-retail-fallback). This plan MUST atomically rewrite the existing `tests/reportBuilder.test.mjs:114-126` assertion (which asserts the OLD silent-retail-fallback behaviour) in the same task/commit as the `reportBuilder.js:59` code change — otherwise the DEBT-02 fix breaks its own test suite. Extended unit tests cover holdings CRUD with weight-sum validation and the 3-step precedence in `buildReport`. E2E tests verify the end-to-end flow through `/api/personas` and `/api/defense-report`.

Purpose: Closes the v2.0 audit's INT-MED-1 integration gap — custom personas stop silently inheriting retail's all-CASH holdings. Enables user-defined allocations to flow through to both forecast and defense report outputs.

Output: New `src/services/holdingsDerivation.js`; extended `personaStore` CRUD; updated `reportBuilder.js`, `forecast.js`, `reports.js`; rewritten reportBuilder test; new unit tests for holdings weight-sum validation and 3-step precedence; new E2E coverage.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-01-holding-schema-persona-schema-PLAN.md
@src/services/personaStore.js
@src/services/reportBuilder.js
@src/routes/forecast.js
@src/routes/reports.js
@src/services/personaResolver.js
@src/config/constants.js
@tests/personaStore.test.mjs
@tests/reportBuilder.test.mjs
@tests/personas.spec.mjs

<interfaces>
<!-- reportBuilder.js:10 — current signature stays: buildReport(personaId, overridePersona) -->
```javascript
export async function buildReport(personaId = 'retail', overridePersona = null) { ... }
```

<!-- reportBuilder.js:59 — THE DEBT-02 target line (VERBATIM): -->
```javascript
    holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail,
```

<!-- holdingsFromDeployConfig is CURRENTLY in src/routes/forecast.js:58-86 — will move to src/services/holdingsDerivation.js -->
```javascript
function holdingsFromDeployConfig(deployConfig) {
  const { equityTarget = 0, bondTarget = 0, goldTarget = 0, cashTarget = 0, intlTarget = 0 } = deployConfig || {};
  const total = equityTarget + bondTarget + goldTarget + cashTarget + intlTarget;
  if (total === 0) throw new ValidationError('Persona deployConfig has no allocation targets');
  const holdings = [];
  if (equityTarget > 0) holdings.push({ ticker: 'SPY',  weight: equityTarget / total });
  if (bondTarget > 0)   holdings.push({ ticker: 'TLT',  weight: bondTarget   / total });
  if (goldTarget > 0)   holdings.push({ ticker: 'GLD',  weight: goldTarget   / total });
  if (cashTarget > 0)   holdings.push({ ticker: 'CASH', weight: cashTarget   / total });
  if (intlTarget > 0)   holdings.push({ ticker: 'SPY',  weight: intlTarget   / total });
  // collapse duplicates...
  const collapsed = [];
  for (const h of holdings) {
    const existing = collapsed.find(c => c.ticker === h.ticker);
    if (existing) existing.weight += h.weight;
    else collapsed.push({ ...h });
  }
  return collapsed;
}
```

<!-- isAllCash is also in forecast.js:92-95 — also move to holdingsDerivation.js -->

<!-- Current reportBuilder.test.mjs:114-126 assertion MUST be rewritten (see 09-RESEARCH Pitfall 1): -->
```javascript
it('holdings remain PRESET_HOLDINGS.retail for custom personas (scoped decision)', async () => {
  const custom = await createPersona({ name: 'Holdings Check Fund', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
  const report = await buildReport(custom.id, custom);
  assert.ok(Array.isArray(report.holdings));
  assert.ok(report.holdings.some(h => h.ticker === 'CASH'), 'falls back to retail CASH-only template');
});
```

<!-- PERSONAS constant keys are the only valid preset IDs: 'retail', 'blackrock', 'jpm' (src/config/constants.js:14) -->
<!-- PRESET_HOLDINGS keys: 'retail' (all-CASH), 'blackrock', 'jpm' (src/config/constants.js:47) -->
<!-- DEPLOY_TEMPLATES is exported from src/services/personaStore.js:26-39 for riskTolerance → deployConfig derivation -->
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Extract holdingsFromDeployConfig to a shared service (refactor, zero behaviour change)</name>
  <files>src/services/holdingsDerivation.js, src/routes/forecast.js</files>
  <read_first>
    - src/routes/forecast.js (CURRENT file — `holdingsFromDeployConfig` at lines 58-86 and `isAllCash` at lines 92-95 will be extracted)
    - src/errors/AppError.js (the `ValidationError` class used by holdingsFromDeployConfig)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Open Question 3 — recommendation: extract to src/services/holdingsDerivation.js so both forecast and reportBuilder import it)
  </read_first>
  <action>
    Step 1 — Create `src/services/holdingsDerivation.js` with the following EXACT content (lifted verbatim from forecast.js lines 58-95, but in a proper service module):

    ```javascript
    // ─── Holdings Derivation ──────────────────────────────────────────────────────
    // Shared helpers for deriving portfolio holdings from a persona's deployConfig
    // targets. Used by BOTH src/routes/forecast.js and src/services/reportBuilder.js
    // to implement the DEBT-02 / PHLD-02 / PHLD-03 3-step precedence chain.
    //
    // Extracted in Phase 9 per 09-RESEARCH.md Open Question 3: keeping this in a
    // shared module prevents drift between the forecast and report holdings paths.

    import { ValidationError } from '../errors/AppError.js';

    /**
     * Derive a synthetic holdings array from a persona's deployConfig targets.
     * Used as the W-5 fallback when a persona has no explicit holdings AND no
     * non-all-CASH preset holdings.
     *
     * @param {{equityTarget?:number, bondTarget?:number, goldTarget?:number, cashTarget?:number, intlTarget?:number}} deployConfig
     * @returns {Array<{ticker: string, weight: number}>}
     * @throws {ValidationError} when all allocation targets are 0
     */
    export function holdingsFromDeployConfig(deployConfig) {
      const {
        equityTarget = 0,
        bondTarget = 0,
        goldTarget = 0,
        cashTarget = 0,
        intlTarget = 0,
      } = deployConfig || {};
      const total = equityTarget + bondTarget + goldTarget + cashTarget + intlTarget;
      if (total === 0) {
        throw new ValidationError('Persona deployConfig has no allocation targets');
      }
      const holdings = [];
      if (equityTarget > 0) holdings.push({ ticker: 'SPY',  weight: equityTarget / total });
      if (bondTarget > 0)   holdings.push({ ticker: 'TLT',  weight: bondTarget   / total });
      if (goldTarget > 0)   holdings.push({ ticker: 'GLD',  weight: goldTarget   / total });
      if (cashTarget > 0)   holdings.push({ ticker: 'CASH', weight: cashTarget   / total });
      // VXUS (intl) isn't in our historical-cache set by default; fold intl into equity target
      // since treating it as SPY-correlated is a safer default than failing the simulation.
      if (intlTarget > 0)   holdings.push({ ticker: 'SPY',  weight: intlTarget   / total });
      // Collapse duplicate tickers from the intl → SPY fold
      const collapsed = [];
      for (const h of holdings) {
        const existing = collapsed.find(c => c.ticker === h.ticker);
        if (existing) existing.weight += h.weight;
        else collapsed.push({ ...h });
      }
      return collapsed;
    }

    /**
     * W-5: Check whether a holdings array is effectively all-cash.
     * If every non-zero weight is on the CASH ticker the forecast would be flat.
     *
     * @param {Array<{ticker: string, weight: number}>} holdings
     * @returns {boolean}
     */
    export function isAllCash(holdings) {
      if (!Array.isArray(holdings) || holdings.length === 0) return true;
      return holdings.every(h => h.ticker === 'CASH' || h.weight === 0);
    }
    ```

    Step 2 — Modify `src/routes/forecast.js`: DELETE the local `holdingsFromDeployConfig` function (lines 58-86) and `isAllCash` (lines 92-95), and ADD a named import at the top of the file. Specifically:

    - REPLACE lines 58-95 (both helpers) with a single line of imports that is added to the top-of-file imports block:
    - ADD to imports (after the existing AppError import on line 35):
      ```javascript
      import { holdingsFromDeployConfig, isAllCash } from '../services/holdingsDerivation.js';
      ```
    - Remove the now-unused `ValidationError` import from `../errors/AppError.js` ONLY IF no other code in `forecast.js` throws `ValidationError` directly. Check: `runForecastFor` at line 97 throws `ValidationError` at lines 99 and 103, so KEEP the `ValidationError` import.

    The rest of the file (route handlers at lines 137-210) continues to call `holdingsFromDeployConfig` and `isAllCash` by bare name, now resolved via the new import.

    Step 3 — Run `node --test tests/forecastService.test.mjs tests/forecastSchema.test.mjs` (and the full `npm run test:unit`). ALL existing tests must pass unchanged — this is a pure refactor with zero behaviour change. If any test fails, you have introduced a regression; inspect the diff carefully.

    Step 4 — Commit with `refactor(09-03): extract holdingsFromDeployConfig to shared holdingsDerivation service`.
  </action>
  <verify>
    <automated>npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `src/services/holdingsDerivation.js` exists and `grep -n "export function holdingsFromDeployConfig" src/services/holdingsDerivation.js` returns 1 match.
    - `grep -n "export function isAllCash" src/services/holdingsDerivation.js` returns 1 match.
    - `grep -n "import { holdingsFromDeployConfig, isAllCash } from '../services/holdingsDerivation.js'" src/routes/forecast.js` returns 1 match.
    - `grep -n "function holdingsFromDeployConfig" src/routes/forecast.js` returns 0 matches (local definition removed).
    - `grep -n "function isAllCash" src/routes/forecast.js` returns 0 matches.
    - `npm run test:unit` exits 0 with no regressions.
  </acceptance_criteria>
  <done>Shared service created; forecast.js refactored to import; all unit tests still pass.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Extend personaStore with holdings CRUD + weight-sum validation (PHLD-01 service layer) (RED → GREEN)</name>
  <files>src/services/personaStore.js, tests/personaStore.test.mjs</files>
  <read_first>
    - src/services/personaStore.js (CURRENT — `createPersona` at lines 95-121 and `updatePersona` at lines 123-159 are the insertion points)
    - tests/personaStore.test.mjs (CURRENT — extending with new describe block `Persona Holdings CRUD (PHLD-01 service layer)`)
    - src/errors/AppError.js (use `ValidationError` for weight-sum violations)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (sections "Weight-sum validation", "Empty-array semantics", "personaStore CRUD")
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pattern 4 "Service-Layer Weight-Sum Validation"; Code Examples "Existing service-layer immutable update")
  </read_first>
  <behavior>
    - Test A: `createPersona({..., holdings: [{ticker:'SPY', weight:0.6}, {ticker:'TLT', weight:0.4}]})` succeeds; returned persona has `holdings` persisted to the data file.
    - Test B: `createPersona({..., holdings: [{ticker:'SPY', weight:0.5}, {ticker:'TLT', weight:0.4}]})` rejects with `ValidationError` (`statusCode === 422`) containing "1.0" in the message (sum is 0.9).
    - Test C: `createPersona({..., holdings: []})` rejects with `ValidationError` (empty → sum 0, fails 1.0 ± 0.01 check).
    - Test D: `createPersona({...no holdings...})` succeeds — persisted record has NO `holdings` key (verify by reloading the file and checking `!('holdings' in record)`).
    - Test E: `updatePersona(id, { holdings: [...new valid holdings...] })` updates and persists.
    - Test F: `updatePersona(id, { holdings: null })` clears the field — reloaded record has NO `holdings` key.
    - Test G: Weight-sum tolerance: holdings summing to 1.005 pass; summing to 1.02 fail.
    - Test H: Existing `createPersona` tests (no holdings supplied) continue to pass with zero regression.
  </behavior>
  <action>
    Step 1 — RED: Extend `tests/personaStore.test.mjs`. Add a new `describe('Persona Holdings CRUD (PHLD-01 service layer)', ...)` block after the existing `describe('Persona CRUD', ...)` (after line 172's closing brace). Insert BEFORE the file's final line. EXACT block:

    ```javascript
    describe('Persona Holdings CRUD (PHLD-01 service layer)', () => {
      it('createPersona accepts holdings, persists to data file', async () => {
        const p = await createPersona({
          name: 'H-Alpha', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
          holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }],
        });
        assert.ok(Array.isArray(p.holdings));
        assert.equal(p.holdings.length, 2);
        assert.equal(p.holdings[0].ticker, 'SPY');

        // Reload from disk to confirm persistence (defensive check)
        const reloaded = await getPersona(p.id);
        assert.ok(Array.isArray(reloaded.holdings));
        assert.equal(reloaded.holdings[0].ticker, 'SPY');
      });

      it('createPersona rejects holdings whose weights do not sum to 1.0 ± 0.01', async () => {
        await assert.rejects(
          () => createPersona({
            name: 'H-BadSum', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
            holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'TLT', weight: 0.4 }],
          }),
          (err) => {
            assert.equal(err.statusCode, 422);
            assert.match(err.message, /1\.0/, 'error message mentions 1.0 target');
            return true;
          }
        );
      });

      it('createPersona rejects empty holdings array (sum is 0)', async () => {
        await assert.rejects(
          () => createPersona({
            name: 'H-Empty', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
            holdings: [],
          }),
          (err) => { assert.equal(err.statusCode, 422); return true; }
        );
      });

      it('createPersona without holdings persists NO holdings field', async () => {
        const p = await createPersona({
          name: 'H-Absent', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
        });
        assert.equal(p.holdings, undefined, 'returned object has no holdings');
        const reloaded = await getPersona(p.id);
        assert.ok(!Object.prototype.hasOwnProperty.call(reloaded, 'holdings'), 'reloaded record has no holdings key');
      });

      it('updatePersona with new holdings patch replaces the field', async () => {
        const p = await createPersona({
          name: 'H-PatchA', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
          holdings: [{ ticker: 'SPY', weight: 1.0 }],
        });
        const updated = await updatePersona(p.id, {
          holdings: [{ ticker: 'GLD', weight: 0.3 }, { ticker: 'TLT', weight: 0.7 }],
        });
        assert.equal(updated.holdings.length, 2);
        assert.equal(updated.holdings[0].ticker, 'GLD');
      });

      it('updatePersona with holdings: null clears the field back to fallback chain', async () => {
        const p = await createPersona({
          name: 'H-Clear', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
          holdings: [{ ticker: 'SPY', weight: 1.0 }],
        });
        const cleared = await updatePersona(p.id, { holdings: null });
        assert.equal(cleared.holdings, undefined, 'returned object has no holdings after clear');
        const reloaded = await getPersona(p.id);
        assert.ok(!Object.prototype.hasOwnProperty.call(reloaded, 'holdings'), 'reloaded record has no holdings key after clear');
      });

      it('weight-sum tolerance — 1.005 passes, 1.02 fails', async () => {
        const ok = await createPersona({
          name: 'H-Tol-OK', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
          holdings: [{ ticker: 'SPY', weight: 0.605 }, { ticker: 'TLT', weight: 0.400 }], // sum 1.005
        });
        assert.ok(ok.holdings);

        await assert.rejects(
          () => createPersona({
            name: 'H-Tol-FAIL', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
            holdings: [{ ticker: 'SPY', weight: 0.62 }, { ticker: 'TLT', weight: 0.40 }], // sum 1.02
          }),
          (err) => { assert.equal(err.statusCode, 422); return true; }
        );
      });
    });
    ```

    Run `node --test tests/personaStore.test.mjs`. All seven new tests MUST FAIL (RED). Commit with `test(09-03): add failing tests for persona holdings CRUD (RED)`.

    Step 2 — GREEN: Modify `src/services/personaStore.js`. Make FOUR targeted edits:

    Edit A — ADD a private weight-sum helper immediately AFTER `assertUniqueName` (after line 82):

    ```javascript
    function assertValidHoldingsSum(holdings) {
      if (holdings === undefined || holdings === null) return; // absent = use fallback chain
      if (!Array.isArray(holdings)) {
        throw new ValidationError('holdings must be an array');
      }
      const sum = holdings.reduce((acc, h) => acc + (Number(h?.weight) || 0), 0);
      if (Math.abs(sum - 1.0) > 0.01) {
        throw new ValidationError(
          `Holdings weights must sum to 1.0 ± 0.01 (got ${sum.toFixed(4)})`
        );
      }
    }
    ```

    Edit B — Modify `createPersona` signature (line 95) to accept `holdings`. Add it to the destructured parameter object:
    ```javascript
    export async function createPersona({ name, capital, riskTolerance, investorType, description, holdings }) {
    ```
    And insert a call to `assertValidHoldingsSum(holdings)` on a new line immediately after `assertUniqueName(all, name);` (after current line 97).
    And modify the persona construction at lines 105-116 to conditionally include `holdings` ONLY when it is defined. Change the persona literal to:
    ```javascript
      const persona = {
        id,
        name: name.trim(),
        capital,
        capitalLabel: formatCapitalLabel(capital),
        investorType,
        riskTolerance,
        description: description ?? '',
        deployConfig: cloneDeployConfig(riskTolerance),
        ...(holdings !== undefined ? { holdings } : {}),
        createdAt: now,
        updatedAt: now,
      };
    ```

    Edit C — Modify `updatePersona` (lines 123-159). Add validation + the spread for holdings. Insert after the existing `if (patch.name !== undefined)` block (current line 131), BEFORE `const existing = all[idx]`:
    ```javascript
      if (patch.holdings !== undefined && patch.holdings !== null) {
        assertValidHoldingsSum(patch.holdings);
      }
    ```
    And modify the `updatedPersona` construction (lines 137-147) to handle `holdings` — add the following conditional spread fields INSIDE the spread (BEFORE `updatedAt: new Date().toISOString()`):
    ```javascript
        ...(patch.holdings !== undefined
          ? (patch.holdings === null
              ? { holdings: undefined } // null in PATCH → clear field; undefined keys are dropped by JSON.stringify
              : { holdings: patch.holdings })
          : {}),
    ```

    Edit D — There is a subtle issue: `{ ...existing, ...(patch.holdings === null ? { holdings: undefined } : {}) }` does NOT delete an existing `holdings` key via JSON.stringify because `existing.holdings` is still there and `undefined` is written after it. Instead, use destructuring to handle the null-clear case. Replace the spread with an explicit sequence:

    ```javascript
      // Build the merged persona. holdings: null in PATCH clears the field entirely.
      // Step A: copy existing minus holdings (so null-clear leaves the key absent)
      const { holdings: existingHoldings, ...existingWithoutHoldings } = existing;
      const shouldClearHoldings = patch.holdings === null;
      const nextHoldings = patch.holdings !== undefined
        ? (shouldClearHoldings ? undefined : patch.holdings)
        : existingHoldings;

      const updatedPersona = {
        ...existingWithoutHoldings,
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.capital !== undefined ? { capital: patch.capital, capitalLabel: formatCapitalLabel(newCapital) } : {}),
        ...(patch.investorType !== undefined ? { investorType: patch.investorType } : {}),
        ...(patch.riskTolerance !== undefined
          ? { riskTolerance: newRiskTolerance, deployConfig: cloneDeployConfig(newRiskTolerance) }
          : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(nextHoldings !== undefined ? { holdings: nextHoldings } : {}),
        updatedAt: new Date().toISOString(),
      };
    ```

    Step 3 — Run `node --test tests/personaStore.test.mjs`. All 7 new tests must PASS (GREEN). Also run `npm run test:unit` — zero regressions.

    Step 4 — Commit with `feat(09-03): accept + persist optional persona.holdings with weight-sum validation (PHLD-01)`.
  </action>
  <verify>
    <automated>node --test tests/personaStore.test.mjs && npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "assertValidHoldingsSum" src/services/personaStore.js` returns at least 3 matches (definition + 2 callsites in createPersona/updatePersona).
    - `grep -n "Math.abs(sum - 1.0) > 0.01" src/services/personaStore.js` returns 1 match.
    - `grep -n "existingWithoutHoldings" src/services/personaStore.js` returns at least 1 match (null-clear path).
    - `node --test tests/personaStore.test.mjs` exits 0 and output shows all tests in `Persona Holdings CRUD (PHLD-01 service layer)` describe block passing.
    - `npm run test:unit` exits 0.
    - After a `createPersona({...no holdings...})` call, `grep -n '"holdings"' data/personas.json` at that record would return 0 matches (verified in Test D — `!('holdings' in reloaded)`).
  </acceptance_criteria>
  <done>personaStore persists optional holdings with service-level sum validation; null-in-patch clears the field cleanly so the JSON file does not retain a `holdings` key.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: forecast.js — insert persona.holdings as Step 1 of precedence (PHLD-02)</name>
  <files>src/routes/forecast.js, tests/forecastService.test.mjs</files>
  <read_first>
    - src/routes/forecast.js (CURRENT — /persona/:personaId handler at lines 140-180; W-5 block at lines 145-156 is the insertion point)
    - tests/forecastService.test.mjs (to see how the forecast service is tested; extend with PHLD-02 assertions)
    - src/services/personaResolver.js (resolvePersona returns preset OR custom persona)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (section "forecastService integration (PHLD-02 + DEBT-02 root cause)" — 3-step precedence)
  </read_first>
  <behavior>
    - When `persona.holdings` is an array with ≥1 entry, forecast uses it directly. `holdingsSource === 'persona_holdings'`.
    - When `persona.holdings` is absent AND preset is non-all-CASH, forecast uses preset. `holdingsSource === 'preset_holdings'`.
    - When `persona.holdings` is absent AND preset is all-CASH (or undefined), forecast derives from deployConfig. `holdingsSource === 'deploy_config_fallback'`.
  </behavior>
  <action>
    Step 1 — Modify `src/routes/forecast.js`. In the `/persona/:personaId` handler at lines 140-180, REPLACE the W-5 block (current lines 145-156):

    ```javascript
        // W-5: If preset holdings are all-CASH (retail) OR undefined (custom personas),
        // derive holdings from deployConfig so the forecast is not flat.
        const preset = PRESET_HOLDINGS[persona.id];
        let holdings;
        let holdingsSource;
        if (preset && !isAllCash(preset)) {
          holdings = preset;
          holdingsSource = 'preset_holdings';
        } else {
          holdings = holdingsFromDeployConfig(persona.deployConfig);
          holdingsSource = 'deploy_config_fallback';
        }
    ```

    WITH (PHLD-02: persona.holdings as new Step 1):

    ```javascript
        // PHLD-02 / DEBT-02 3-step precedence:
        //   1. persona.holdings (explicit custom allocation)
        //   2. PRESET_HOLDINGS[id] when non-all-CASH (preset personas)
        //   3. holdingsFromDeployConfig(persona.deployConfig) fallback (retail all-CASH + custom personas without explicit holdings)
        const preset = PRESET_HOLDINGS[persona.id];
        let holdings;
        let holdingsSource;
        if (Array.isArray(persona.holdings) && persona.holdings.length > 0) {
          holdings = persona.holdings;
          holdingsSource = 'persona_holdings';
        } else if (preset && !isAllCash(preset)) {
          holdings = preset;
          holdingsSource = 'preset_holdings';
        } else {
          holdings = holdingsFromDeployConfig(persona.deployConfig);
          holdingsSource = 'deploy_config_fallback';
        }
    ```

    The response envelope at lines 161-176 already exposes `holdingsSource` from the local variable, so no further edit is needed there.

    Step 2 — Extend `tests/forecastService.test.mjs` (or create a dedicated integration test — check which approach fits the existing layout by reading the file first). Add a route-level test asserting that when a persona has explicit holdings, the forecast simulation sees them. Since `forecastService.js` tests likely use the service directly, the route-level assertion should go in an E2E file — see Task 5's addition.

    Instead, for this task, add a targeted unit-style assertion: inspect the forecast handler's decision logic by reading `persona.holdings` presence. The cleanest approach: leave E2E coverage to Task 5 (`tests/reports.spec.mjs` will cover defense-report; forecast is already covered by its existing E2E `tests/forecast.spec.mjs` if present — see `ls tests/` to confirm). If `tests/forecast.spec.mjs` does NOT exist, skip forecast E2E and cover PHLD-02 via the Task 5 defense-report E2E.

    Step 3 — Run `npm run test:unit` (should pass since Task 1's refactor is clean) AND manually verify with a live server: `npm start`, then `curl "http://localhost:5000/api/forecast/persona/$CUSTOM_ID?horizon=1y&seed=42"` and check the response includes `"holdingsSource": "persona_holdings"` when the custom persona has explicit holdings.

    Step 4 — Commit with `feat(09-03): forecast uses persona.holdings as Step 1 of precedence (PHLD-02)`.
  </action>
  <verify>
    <automated>npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "persona_holdings" src/routes/forecast.js` returns at least 1 match in the `/persona/:personaId` handler.
    - `grep -n "Array.isArray(persona.holdings) && persona.holdings.length > 0" src/routes/forecast.js` returns 1 match.
    - The 3-step order in the handler is: persona.holdings → preset → deployConfig (confirmed by visual inspection of the `if / else if / else` chain).
    - `npm run test:unit` exits 0.
  </acceptance_criteria>
  <done>forecast.js inserts `persona.holdings` as the first precedence step; `holdingsSource` label `persona_holdings` is emitted when explicit holdings are present.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 4: reportBuilder 3-step precedence + ATOMIC rewrite of tests/reportBuilder.test.mjs:114-126 (PHLD-03 + DEBT-02)</name>
  <files>src/services/reportBuilder.js, src/routes/reports.js, tests/reportBuilder.test.mjs</files>
  <read_first>
    - src/services/reportBuilder.js (CURRENT — line 59 `holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail` is the DEBT-02 target; buildReport signature at line 10 accepts `overridePersona`)
    - src/routes/reports.js (CURRENT — already calls `buildReport(personaId, persona)` at line 11; no route edit needed but confirm)
    - tests/reportBuilder.test.mjs (READ THE ENTIRE FILE — lines 114-126 contain the OLD assertion that MUST be rewritten atomically with the code fix)
    - src/config/constants.js (PERSONAS keys + PRESET_HOLDINGS at lines 14-66)
    - src/services/holdingsDerivation.js (created in Task 1; this task imports `holdingsFromDeployConfig` from it)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (section "reportBuilder integration (PHLD-03 + DEBT-02)" — 3-step precedence + `holdingsSource` field)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pitfall 1 "The existing reportBuilder.test.mjs asserts the OLD retail-fallback behaviour" — CRITICAL: rewrite test IN THE SAME COMMIT)
  </read_first>
  <behavior>
    - Test 1 (new, replacing lines 114-126): `buildReport(custom.id, custom)` for a custom persona with `riskTolerance: 'conservative'` and NO explicit holdings returns `holdings` that includes 'SPY' AND 'TLT' (deploy_config_fallback); the holdings array length > 1; it does NOT silently fall back to retail's all-CASH.
    - Test 2 (new): `buildReport(custom.id, custom)` with explicit `persona.holdings = [{ticker:'SPY',weight:1.0}]` returns those exact holdings AND `holdingsSource === 'persona_holdings'`.
    - Test 3 (new): `buildReport('blackrock')` returns `PRESET_HOLDINGS.blackrock` AND `holdingsSource === 'preset_holdings'`.
    - Test 4 (new): `buildReport('retail')` still returns the all-CASH `PRESET_HOLDINGS.retail` (no regression — retail is a preset ID and has explicit PRESET_HOLDINGS entry; the 3-step logic returns preset holdings directly without deployConfig fallback).
    - Test 5 (kept): all existing tests that assert full report shape (EXPECTED_REPORT_KEYS, preset reports, override behaviour) continue to pass with zero regression — this test was already decoupled from the holdings assertion.
  </behavior>
  <action>
    Step 1 — Modify `src/services/reportBuilder.js`. Make THREE edits:

    Edit A — ADD import for the shared helper (add near line 8 after existing imports):
    ```javascript
    import { holdingsFromDeployConfig } from './holdingsDerivation.js';
    ```

    Edit B — REPLACE line 59 (`holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail,`) with logic computed BEFORE the return statement. Specifically, add this computation block AFTER line 23 (`const tickers = [ ... ];`) and BEFORE `return {` on line 25:

    ```javascript
      // PHLD-03 / DEBT-02 3-step precedence for holdings (closes INT-MED-1):
      //   1. overridePersona.holdings (explicit custom allocation when set)
      //   2. PRESET_HOLDINGS[personaId] — preset IDs only (retail/blackrock/jpm)
      //   3. holdingsFromDeployConfig(persona.deployConfig) — deployConfig fallback
      // Deliberately NO silent `?? PRESET_HOLDINGS.retail` for unknown IDs — the route
      // layer rejects unknown persona IDs with 404 via resolvePersona, so the fallback
      // chain never needs a sink for that case.
      const resolvedPersona = overridePersona ?? PERSONAS[personaId] ?? null;
      let holdings;
      let holdingsSource;
      if (resolvedPersona && Array.isArray(resolvedPersona.holdings) && resolvedPersona.holdings.length > 0) {
        holdings = resolvedPersona.holdings;
        holdingsSource = 'persona_holdings';
      } else if (personaId in PERSONAS && PRESET_HOLDINGS[personaId]) {
        holdings = PRESET_HOLDINGS[personaId];
        holdingsSource = 'preset_holdings';
      } else if (resolvedPersona?.deployConfig) {
        holdings = holdingsFromDeployConfig(resolvedPersona.deployConfig);
        holdingsSource = 'deploy_config_fallback';
      } else {
        // Defensive fallback: no resolvedPersona + non-preset ID.
        // resolvePersona in reports.js rejects unknown IDs with 404, so this branch
        // should be unreachable in production. Keep an empty array to avoid crashing
        // the report shape during any unit test that bypasses the route.
        holdings = [];
        holdingsSource = 'deploy_config_fallback';
      }
    ```

    Edit C — REPLACE the single line at (old) line 59 inside the return object:
    From: `    holdings: PRESET_HOLDINGS[personaId] ?? PRESET_HOLDINGS.retail,`
    To:
    ```javascript
        holdings,
        holdingsSource,
    ```

    The return object now exposes both `holdings` (the actual array) and `holdingsSource` (the label) for observability.

    Step 2 — **ATOMIC TEST REWRITE** — Modify `tests/reportBuilder.test.mjs` IN THE SAME COMMIT as the reportBuilder.js edits above. Replace the existing test at lines 114-126 (current text: `it('holdings remain PRESET_HOLDINGS.retail for custom personas (scoped decision)', ...)`) with NEW DEBT-02 coverage. EXACT replacement — find the existing it-block from line 114 to 126 and REPLACE it with:

    ```javascript
      it('DEBT-02: custom persona without explicit holdings uses deployConfig-derived holdings (NOT retail all-CASH fallback)', async () => {
        const custom = await createPersona({
          name: 'DEBT-02 Conservative',
          capital: 1e6,
          riskTolerance: 'conservative', // → bondTarget 33 + goldTarget 10 + equityTarget 40 + cashTarget 12 + intlTarget 5
          investorType: 'retail',
        });
        const report = await buildReport(custom.id, custom);
        assert.ok(Array.isArray(report.holdings));
        assert.equal(report.holdingsSource, 'deploy_config_fallback', 'holdingsSource label indicates deployConfig fallback');
        const tickers = report.holdings.map(h => h.ticker);
        assert.ok(tickers.includes('SPY'), 'SPY present from equityTarget + intlTarget');
        assert.ok(tickers.includes('TLT'), 'TLT present from bondTarget');
        assert.ok(report.holdings.length > 1, 'NOT the old single-CASH retail fallback');
        // Weights still sum to 1.0 ± tolerance (holdingsFromDeployConfig normalises)
        const sum = report.holdings.reduce((acc, h) => acc + h.weight, 0);
        assert.ok(Math.abs(sum - 1.0) < 0.01, `deploy_config_fallback holdings sum to 1.0 (got ${sum})`);
      });

      it('PHLD-03: custom persona WITH explicit holdings uses persona.holdings directly', async () => {
        const custom = await createPersona({
          name: 'PHLD-03 Explicit',
          capital: 1e6,
          riskTolerance: 'moderate',
          investorType: 'retail',
          holdings: [{ ticker: 'SPY', weight: 0.7 }, { ticker: 'GLD', weight: 0.3 }],
        });
        const report = await buildReport(custom.id, custom);
        assert.equal(report.holdingsSource, 'persona_holdings');
        assert.equal(report.holdings.length, 2);
        assert.equal(report.holdings[0].ticker, 'SPY');
        assert.equal(report.holdings[0].weight, 0.7);
        assert.equal(report.holdings[1].ticker, 'GLD');
      });

      it('preset blackrock still returns PRESET_HOLDINGS.blackrock (no regression)', async () => {
        const report = await buildReport('blackrock');
        assert.equal(report.holdingsSource, 'preset_holdings');
        const tickers = report.holdings.map(h => h.ticker);
        // blackrock preset contains SPY, QQQ, TLT, GLD, IWM, CASH
        assert.ok(tickers.includes('SPY'));
        assert.ok(tickers.includes('TLT'));
        assert.ok(tickers.includes('GLD'));
      });

      it('preset retail still returns its all-CASH PRESET_HOLDINGS.retail (preset behaviour preserved)', async () => {
        const report = await buildReport('retail');
        assert.equal(report.holdingsSource, 'preset_holdings');
        assert.equal(report.holdings.length, 1);
        assert.equal(report.holdings[0].ticker, 'CASH');
        assert.equal(report.holdings[0].weight, 1.0);
      });
    ```

    Note: the new `holdingsSource` field is added to `EXPECTED_REPORT_KEYS` as well — add `'holdingsSource'` to the array at line 10. New array:
    ```javascript
    const EXPECTED_REPORT_KEYS = [
      'timestamp', 'persona', 'stressScore', 'regime', 'velocity', 'velocityReading',
      'actionTier', 'topFactors', 'portfolioImpact', 'severity', 'regimeTransitions',
      'tickers', 'marketData', 'signals', 'historicalAnalogs', 'stressHistory',
      'recovery', 'holdings', 'holdingsSource', 'insights', 'dataQuality',
    ];
    ```

    Step 3 — Confirm `src/routes/reports.js` does NOT need changes — it already passes `(personaId, persona)` into `buildReport` (verified at line 11). No edit needed.

    Step 4 — Run `node --test tests/reportBuilder.test.mjs` AND `npm run test:unit`. All tests MUST PASS including:
    - Existing preset retail/blackrock/jpm shape tests (unchanged).
    - Existing `overridePersona` tests (unchanged).
    - The 4 NEW tests replacing the old `holdings remain PRESET_HOLDINGS.retail` assertion.
    - Existing `resolvePersona + buildReport works for custom ids` test (now benefits from the fix).

    Step 5 — Commit EVERYTHING in THIS step as a single atomic commit: `fix(09-03): reportBuilder 3-step holdings precedence, no silent retail fallback (PHLD-03, DEBT-02)` — MUST include src/services/reportBuilder.js AND tests/reportBuilder.test.mjs in the same commit. Do NOT commit the reportBuilder.js change in isolation; the existing test would go red between commits.
  </action>
  <verify>
    <automated>node --test tests/reportBuilder.test.mjs && npm run test:unit</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "PRESET_HOLDINGS\\[personaId\\] \\?\\? PRESET_HOLDINGS.retail" src/services/reportBuilder.js` returns 0 matches (the old silent-retail-fallback line is removed).
    - `grep -n "holdingsSource" src/services/reportBuilder.js` returns at least 5 matches (3 `holdingsSource = ...` assignments + declaration + return object field).
    - `grep -n "persona_holdings" src/services/reportBuilder.js` returns 1 match.
    - `grep -n "holdings remain PRESET_HOLDINGS.retail" tests/reportBuilder.test.mjs` returns 0 matches (the OLD test text is fully removed).
    - `grep -n "DEBT-02" tests/reportBuilder.test.mjs` returns at least 1 match.
    - `grep -n "holdingsSource" tests/reportBuilder.test.mjs` returns at least 3 matches.
    - `grep -n "'holdingsSource'" tests/reportBuilder.test.mjs` returns 1 match (added to EXPECTED_REPORT_KEYS).
    - `node --test tests/reportBuilder.test.mjs` exits 0 with ALL test cases green (including the 4 new ones + all existing ones).
    - `npm run test:unit` exits 0.
    - Git log shows a single commit with both `src/services/reportBuilder.js` AND `tests/reportBuilder.test.mjs` in its diff (verify with `git log -1 --name-only`).
  </acceptance_criteria>
  <done>reportBuilder.js:59 replaced with 3-step precedence (persona.holdings → preset → deployConfig); test suite atomically rewritten; DEBT-02 closed; `holdingsSource` label exposed on the report envelope.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 5: E2E — persona holdings CRUD through /api/personas + defense-report through /api/defense-report</name>
  <files>tests/personas.spec.mjs, tests/reports.spec.mjs</files>
  <read_first>
    - tests/personas.spec.mjs (CURRENT — POST / PUT describe blocks at lines 86-141 + 184-241; add holdings coverage)
    - src/routes/personas.js (confirm POST / PUT accept the extended schema — no route edit needed since personaCreateSchema already includes optional holdings after 09-01)
    - src/routes/reports.js (confirm /defense-report accepts `?persona=cp_...` — it already does via resolvePersona)
    - ls tests/*.spec.mjs (confirm whether tests/reports.spec.mjs exists)
  </read_first>
  <behavior>
    - E2E-A: POST /api/personas with valid holdings (sum 1.0) → 201 created, response includes `holdings` array.
    - E2E-B: POST /api/personas with holdings sum != 1.0 → 422 VALIDATION_ERROR.
    - E2E-C: PUT /api/personas/:id with `holdings: null` → 200 OK, subsequent GET shows no holdings field.
    - E2E-D: GET /api/defense-report?persona=<custom_id_with_holdings> → 200, response `holdings` matches the persona's holdings; `holdingsSource === 'persona_holdings'`.
    - E2E-E: GET /api/defense-report?persona=<custom_id_without_holdings> → 200, `holdingsSource === 'deploy_config_fallback'`; holdings contain SPY/TLT etc., NOT only CASH.
  </behavior>
  <action>
    Step 1 — Extend `tests/personas.spec.mjs`. Add a new `test.describe('API: Holdings on custom personas (PHLD-01 end-to-end)', ...)` block AFTER the existing DELETE describe block (after line 291). EXACT block:

    ```javascript
    // ─── Holdings on Custom Personas (PHLD-01 E2E) ───────────────────────────────

    test.describe('API: Holdings on custom personas (PHLD-01 end-to-end)', () => {
      test('POST with valid holdings (sum 1.0) returns 201 with holdings array', async ({ request }) => {
        const res = await request.post(`${BASE}/api/personas`, {
          data: {
            name: `E2E H-Create ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'moderate',
            investorType: 'retail',
            holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }],
          },
        });
        expect(res.status()).toBe(201);
        const body = await res.json();
        try {
          expect(Array.isArray(body.holdings)).toBe(true);
          expect(body.holdings.length).toBe(2);
          expect(body.holdings[0].ticker).toBe('SPY');
        } finally {
          await safeDelete(request, body.id);
        }
      });

      test('POST with holdings sum != 1.0 returns 422 VALIDATION_ERROR', async ({ request }) => {
        const res = await request.post(`${BASE}/api/personas`, {
          data: {
            name: `E2E H-BadSum ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'moderate',
            investorType: 'retail',
            holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'TLT', weight: 0.4 }],
          },
        });
        expect(res.status()).toBe(422);
        const body = await res.json();
        expect(body.code).toBe('VALIDATION_ERROR');
        expect(body.message).toMatch(/1\.0/);
      });

      test('PUT with holdings: null clears field; subsequent GET has no holdings key', async ({ request }) => {
        const createRes = await request.post(`${BASE}/api/personas`, {
          data: {
            name: `E2E H-Clear ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'moderate',
            investorType: 'retail',
            holdings: [{ ticker: 'SPY', weight: 1.0 }],
          },
        });
        const created = await createRes.json();
        try {
          const putRes = await request.put(`${BASE}/api/personas/${created.id}`, {
            data: { holdings: null },
          });
          expect(putRes.status()).toBe(200);
          const getRes = await request.get(`${BASE}/api/personas/${created.id}`);
          const body = await getRes.json();
          expect(body.holdings).toBeUndefined();
        } finally {
          await safeDelete(request, created.id);
        }
      });
    });
    ```

    Step 2 — Create `tests/reports.spec.mjs` with defense-report PHLD-03 coverage. EXACT content:

    ```javascript
    import { test, expect } from '@playwright/test';

    const BASE = 'http://localhost:5000';
    const runId = Date.now();

    async function safeDelete(request, id) {
      if (!id) return;
      try { await request.delete(`${BASE}/api/personas/${id}`); } catch { /* ignore */ }
    }

    // ─── /api/defense-report — PHLD-03 + DEBT-02 E2E ─────────────────────────────

    test.describe('API: GET /api/defense-report (PHLD-03, DEBT-02)', () => {
      test('preset retail still returns PRESET_HOLDINGS.retail (no regression)', async ({ request }) => {
        const res = await request.get(`${BASE}/api/defense-report?persona=retail`);
        expect(res.status()).toBe(200);
        const body = await res.json();
        expect(body.holdingsSource).toBe('preset_holdings');
        expect(body.holdings.length).toBe(1);
        expect(body.holdings[0].ticker).toBe('CASH');
      });

      test('preset blackrock returns PRESET_HOLDINGS.blackrock', async ({ request }) => {
        const res = await request.get(`${BASE}/api/defense-report?persona=blackrock`);
        expect(res.status()).toBe(200);
        const body = await res.json();
        expect(body.holdingsSource).toBe('preset_holdings');
        const tickers = body.holdings.map(h => h.ticker);
        expect(tickers).toContain('SPY');
        expect(tickers).toContain('TLT');
      });

      test('PHLD-03: custom persona WITH explicit holdings uses persona.holdings', async ({ request }) => {
        const createRes = await request.post(`${BASE}/api/personas`, {
          data: {
            name: `E2E Report Custom ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'moderate',
            investorType: 'retail',
            holdings: [{ ticker: 'SPY', weight: 0.7 }, { ticker: 'GLD', weight: 0.3 }],
          },
        });
        const created = await createRes.json();
        try {
          const res = await request.get(`${BASE}/api/defense-report?persona=${created.id}`);
          expect(res.status()).toBe(200);
          const body = await res.json();
          expect(body.holdingsSource).toBe('persona_holdings');
          expect(body.holdings.length).toBe(2);
          expect(body.holdings[0].ticker).toBe('SPY');
          expect(body.holdings[0].weight).toBe(0.7);
          expect(body.holdings[1].ticker).toBe('GLD');
        } finally {
          await safeDelete(request, created.id);
        }
      });

      test('DEBT-02: custom persona WITHOUT holdings uses deployConfig fallback (NOT retail all-CASH)', async ({ request }) => {
        const createRes = await request.post(`${BASE}/api/personas`, {
          data: {
            name: `E2E Report NoHoldings ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'conservative',
            investorType: 'retail',
          },
        });
        const created = await createRes.json();
        try {
          const res = await request.get(`${BASE}/api/defense-report?persona=${created.id}`);
          expect(res.status()).toBe(200);
          const body = await res.json();
          expect(body.holdingsSource).toBe('deploy_config_fallback');
          const tickers = body.holdings.map(h => h.ticker);
          expect(tickers).toContain('SPY');
          expect(tickers).toContain('TLT');
          expect(body.holdings.length).toBeGreaterThan(1); // Not the old single-CASH retail fallback
        } finally {
          await safeDelete(request, created.id);
        }
      });
    });
    ```

    Step 3 — Run `npx playwright test tests/personas.spec.mjs tests/reports.spec.mjs` (requires a running server via `npm start`). All new tests must pass; existing tests in personas.spec.mjs must continue to pass unchanged.

    Step 4 — Commit with `test(09-03): E2E coverage for persona.holdings CRUD + defense-report 3-step precedence (PHLD-01/03, DEBT-02)`.
  </action>
  <verify>
    <automated>npx playwright test tests/personas.spec.mjs tests/reports.spec.mjs</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "PHLD-01 end-to-end" tests/personas.spec.mjs` returns 1 match.
    - `grep -n "VALIDATION_ERROR" tests/personas.spec.mjs` returns at least 3 matches (existing + the new BadSum test).
    - `tests/reports.spec.mjs` exists and `grep -n "holdingsSource" tests/reports.spec.mjs` returns at least 4 matches (one per test).
    - `npx playwright test tests/personas.spec.mjs tests/reports.spec.mjs` exits 0 when the server is running.
    - None of the pre-existing E2E tests in personas.spec.mjs regress.
  </acceptance_criteria>
  <done>E2E coverage proves persona.holdings CRUD works through HTTP and defense-report emits `holdingsSource` correctly across preset, explicit-holdings, and deploy-config-fallback cases.</done>
</task>

</tasks>

<verification>
- `npm run test:unit` passes end-to-end (schemas, personaStore, reportBuilder, forecastService, signalService, lmLexicon, and all other files).
- `npx playwright test tests/personas.spec.mjs tests/reports.spec.mjs tests/signals.spec.mjs` passes when the server is running (Plan 09-02's signals.spec.mjs extension remains green).
- `grep -rn "PRESET_HOLDINGS.retail" src/services/reportBuilder.js` returns 0 matches (DEBT-02 fix permanent).
- `grep -n "holdingsSource" src/services/reportBuilder.js` shows observability label in the return object.
- `grep -n "holdingsFromDeployConfig" src/services/reportBuilder.js src/routes/forecast.js` returns 2 matches (both consumers use the shared helper).
- `git log --oneline | head -5` shows commits following the commit-message prefixes specified in each task.
</verification>

<success_criteria>
- POST /api/personas accepts optional `holdings` with weight-sum 1.0 ± 0.01 validation (PHLD-01 service layer).
- PUT /api/personas/:id with `holdings: null` clears the field back to the fallback chain.
- GET /api/forecast/persona/:id uses `persona.holdings` when present (PHLD-02); `holdingsSource: 'persona_holdings'`.
- GET /api/defense-report?persona=cp_* uses `persona.holdings` when present; falls back to deployConfig-derived otherwise; NEVER silently falls back to retail's all-CASH (PHLD-03, DEBT-02).
- reportBuilder output includes `holdingsSource: 'persona_holdings' | 'preset_holdings' | 'deploy_config_fallback'`.
- `src/services/holdingsDerivation.js` is the single source of truth for deployConfig → holdings derivation (imported by both forecast.js and reportBuilder.js).
- Existing v2.0 preset behaviour preserved: retail → all-CASH, blackrock → blackrock preset, jpm → jpm preset.
- Atomic commit for DEBT-02: reportBuilder.js and reportBuilder.test.mjs updated in the same commit.
</success_criteria>

<output>
After completion, create `.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-03-SUMMARY.md` documenting:
- Files created: `src/services/holdingsDerivation.js`, `tests/reports.spec.mjs`
- Files modified: `src/services/personaStore.js`, `src/services/reportBuilder.js`, `src/routes/forecast.js`, `tests/personaStore.test.mjs`, `tests/reportBuilder.test.mjs`, `tests/personas.spec.mjs`
- Contract changes: reportBuilder output gains `holdingsSource` field; persona records gain optional `holdings` array.
- DEBT-02 closed atomically: reportBuilder.js:59 fix + test rewrite in same commit.
- Integration gap INT-MED-1 resolved: custom personas no longer inherit retail's all-CASH holdings.
- Open for downstream: Plan 09-04 (import/export) will consume the extended `createPersona` that now accepts holdings.
</output>
