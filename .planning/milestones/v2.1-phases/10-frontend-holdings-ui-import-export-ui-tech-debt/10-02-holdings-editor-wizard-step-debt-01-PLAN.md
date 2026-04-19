---
plan_id: "10-02"
plan: 2
phase: "10-frontend-holdings-ui-import-export-ui-tech-debt"
wave: 1
depends_on: []
requirements: ["PHLD-04", "DEBT-01"]
files_modified:
  - "frontend/src/icons/index.jsx"
  - "frontend/src/pages/Wizard/lib/wizardSteps.js"
  - "frontend/src/pages/Wizard/lib/wizardSchema.js"
  - "frontend/src/pages/Wizard/lib/mapAnswersToPersona.js"
  - "frontend/src/pages/Wizard/WizardContainer.jsx"
  - "frontend/src/pages/Wizard/steps/WizardPreview.jsx"
  - "frontend/src/store/appStore.js"
  - "tests/wizard.spec.mjs"
files_created:
  - "frontend/src/components/HoldingsEditor/HoldingsEditor.jsx"
  - "frontend/src/components/HoldingsEditor/HoldingsEditor.module.css"
  - "frontend/src/components/HoldingsEditor/HoldingsEditor.test.jsx"
  - "frontend/src/components/HoldingsEditor/weightSum.js"
  - "frontend/src/components/HoldingsEditor/weightSum.test.js"
  - "frontend/src/pages/Wizard/lib/holdingsDefaults.js"
  - "frontend/src/pages/Wizard/lib/holdingsDefaults.test.js"
  - "frontend/src/pages/Wizard/steps/StepHoldings.jsx"
  - "frontend/src/pages/Wizard/steps/StepHoldings.module.css"
  - "frontend/src/pages/Wizard/WizardContainer.test.jsx"
  - "tests/holdings.spec.mjs"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    # User-observable (INFO 8)
    - "User editing wizard holdings rows that sum to 0.95 sees the Next button disabled and an amber readout saying 'Weights sum to 0.95 (needs 1.00 ±0.01)'"
    - "User completing the wizard sees their newly created persona instantly appear in the dashboard hero selector without a browser reload (DEBT-01)"
    # Implementation-internal
    - "HoldingsEditor is a fully controlled component; parent owns value + parallel keys array; rows use crypto.randomUUID() for React key stability"
    - "HoldingsEditor emits onChange on every row edit/add/remove and never mutates input arrays"
    - "Weight-sum tolerance (0.01) is defined ONCE in weightSum.js and reused by HoldingsEditor, tests, and the Save/Next gating logic"
    - "Wizard step sequence includes a new 'holdings' step AFTER 'preview' and BEFORE commit; Skip semantics omit the holdings key from the commit body (server fallback), Next-with-rows forwards holdings array to the commit body"
    - "Commit trigger moves from WizardPreview's 'Create persona' button to StepHoldings' Next/Skip buttons — WizardPreview becomes a pure advance-to-next-step; commit body is built FRESH each time via mapAnswersToPersona(answers), never via intermediate stash fields on answers (BLOCKER 2 immutability fix)"
    - "mapAnswersToPersona conditionally spreads holdings: it includes {holdings: answers.holdings} only when answers.holdings is a non-null array, otherwise omits the key entirely"
    - "WIZARD_SCHEMA_VERSION (exported from wizardSchema.js) is the SINGLE source of truth for the draft-schema number; appStore.js imports the constant and uses it for the Zustand persist `version` field AND for the in-memory wizard.schemaVersion default, AND WizardContainer.jsx imports it for the setWizardDraft({schemaVersion: WIZARD_SCHEMA_VERSION}) call — no magic numbers anywhere (BLOCKER 1)"
    - "Zustand persist migrate function discards v1 drafts when rehydrating at v2 (sets wizard.draft=null) so the resume modal cannot surface a draft that predates the holdings answer key (BLOCKER 1)"
    - "WizardContainer.commitMutation.onSuccess invokes queryClient.invalidateQueries({queryKey: ['personas']}) so the dashboard hero + Settings list refresh without a page reload (DEBT-01)"
    - "Playwright E2E tests/holdings.spec.mjs verifies: wizard holdings step pre-populates from deployConfig, custom rows persist on the created persona, AND (DEBT-01) the new persona appears in the hero selector without a page reload"
    - "Playwright tests/wizard.spec.mjs Phase 8 spec is updated so any test that previously clicked 'Create persona' to trigger persona-creation now follows preview → holdings step → Next/Skip (no regression on the existing Phase 8 happy paths)"
  artifacts:
    - path: "frontend/src/components/HoldingsEditor/weightSum.js"
      provides: "Pure utility: computeWeightSum(holdings), isWeightSumValid(holdings), WEIGHT_SUM_TOLERANCE = 0.01"
      contains: "export const WEIGHT_SUM_TOLERANCE = 0.01"
    - path: "frontend/src/components/HoldingsEditor/HoldingsEditor.jsx"
      provides: "Controlled component: {value, onChange, keys, onKeysChange, showValidation} with MAX_ROWS=20 cap, crypto.randomUUID() key generation, live weight-sum readout with amber/green/muted states"
      contains: "crypto.randomUUID()"
    - path: "frontend/src/components/HoldingsEditor/HoldingsEditor.module.css"
      provides: "CSS Modules: grid-template-columns 1fr 120px 40px, .row .tickerInput .weightInput .removeButton .addButton .readoutValid .readoutInvalid .readoutMuted"
      contains: ".editor"
    - path: "frontend/src/components/HoldingsEditor/HoldingsEditor.test.jsx"
      provides: "Vitest: add/remove/edit rows, weight-sum readout transitions (green/amber/muted), disabled Add at cap, empty-state one-placeholder-row, crypto.randomUUID key stability on remove (focus test), immutable value contract"
      contains: "crypto.randomUUID"
    - path: "frontend/src/icons/index.jsx"
      provides: "IconX (20x20 SVG stroke-based × glyph) for row removal"
      contains: "export function IconX"
    - path: "frontend/src/pages/Wizard/lib/holdingsDefaults.js"
      provides: "holdingsFromDeployConfig(answers): Array<{ticker, weight}> — frontend mirror of src/services/holdingsDerivation.js using deployConfig template for the derived riskTolerance"
      contains: "export function holdingsFromDeployConfig"
    - path: "frontend/src/pages/Wizard/lib/holdingsDefaults.test.js"
      provides: "Vitest: conservative/moderate/aggressive risk produce expected tickers and weights; fold of intl into SPY mirrors backend"
      contains: "holdingsFromDeployConfig"
    - path: "frontend/src/pages/Wizard/lib/wizardSchema.js"
      provides: "New StepHoldingsSchema: z.array(z.object({ticker:z.string().min(1).max(10), weight:z.number().min(0).max(1)})).optional(); WIZARD_SCHEMA_VERSION bumped 1→2"
      contains: "export const StepHoldingsSchema"
    - path: "frontend/src/pages/Wizard/lib/wizardSteps.js"
      provides: "computeStepSequence appends {id:'holdings', schemaName:'StepHoldingsSchema'} AFTER 'preview' in both age-branches"
      contains: "id: 'holdings'"
    - path: "frontend/src/pages/Wizard/lib/mapAnswersToPersona.js"
      provides: "Build final persona body, spreading {...(answers.holdings ? {holdings: answers.holdings} : {})} so holdings flow to backend when present, omitted otherwise"
      contains: "answers.holdings"
    - path: "frontend/src/pages/Wizard/steps/StepHoldings.jsx"
      provides: "Thin wrapper: initializes value from holdingsFromDeployConfig(answers) on mount, renders HoldingsEditor with showValidation=true, Back/Skip/Next buttons; Next disabled when value.length>0 AND !isWeightSumValid; Skip calls onAnswer('holdings', undefined) to remove the key"
      contains: "holdingsFromDeployConfig"
    - path: "frontend/src/pages/Wizard/steps/StepHoldings.module.css"
      provides: "Step layout: heading, description, editorWrap, buttonRow"
      contains: ".buttonRow"
    - path: "frontend/src/pages/Wizard/WizardContainer.jsx"
      provides: "Imports useQueryClient + WIZARD_SCHEMA_VERSION + mapAnswersToPersona; registers StepHoldings in STEP_COMPONENTS and StepHoldingsSchema in STEP_SCHEMAS; commitMutation.onSuccess calls queryClient.invalidateQueries({queryKey:['personas']}) AFTER the existing clearWizardDraft/setActivePersona/setCreatedPersona calls; setWizardDraft is called with schemaVersion: WIZARD_SCHEMA_VERSION (no literal); WizardPreview.onCommit is rewired to `handleNext` (advance-only, no mutation); StepHoldings.onCommit is rewired to `handleCommit(mapAnswersToPersona(answers))` — NO __previewBody stash, NO delete body.x mutation (BLOCKER 2)"
      contains: "invalidateQueries({ queryKey: ['personas'] })"
    - path: "frontend/src/store/appStore.js"
      provides: "Imports WIZARD_SCHEMA_VERSION from wizardSchema.js; Zustand persist `version: WIZARD_SCHEMA_VERSION` AND the in-memory wizard.schemaVersion default use the constant (no literal `2`); migrate(persistedState, previousVersion) strips wizard.draft (sets to null) when previousVersion < WIZARD_SCHEMA_VERSION so stale v1 drafts cannot reappear in the resume modal (BLOCKER 1 fix — previously was a no-op both-branches-return-persistedState)"
      contains: "WIZARD_SCHEMA_VERSION"
    - path: "frontend/src/pages/Wizard/WizardContainer.test.jsx"
      provides: "Vitest: DEBT-01 — commitMutation.onSuccess triggers queryClient.invalidateQueries({queryKey:['personas']}); test via vi.spyOn(queryClient, 'invalidateQueries')"
      contains: "invalidateQueries"
    - path: "frontend/src/pages/Wizard/steps/WizardPreview.jsx"
      provides: "Button label changed from 'Create persona' → 'Next'; handleCommit removed — onCommit now receives nothing to commit; the 'Next' button invokes `onCommit({})` (treated as 'advance' by WizardContainer) — commit happens in StepHoldings instead (BLOCKER 2)"
      contains: "Next"
    - path: "tests/wizard.spec.mjs"
      provides: "Phase 8 wizard spec updated — any flow that previously ended at 'Create persona' now clicks 'Next' on preview, then 'Skip' (or 'Next' with default rows) on the holdings step (BLOCKER 2 flow change)"
      contains: "holdings"
    - path: "tests/holdings.spec.mjs"
      provides: "Playwright E2E: (a) wizard holdings step renders with pre-populated rows from deployConfig; (b) edit rows → create persona → API returns persona with matching holdings; (c) Skip → create persona → API returns persona without holdings (server fallback); (d) DEBT-01 — new persona name appears in hero selector WITHOUT page reload"
      contains: "invalidateQueries"
  key_links:
    - from: "frontend/src/components/HoldingsEditor/HoldingsEditor.jsx"
      to: "frontend/src/components/HoldingsEditor/weightSum.js"
      via: "named import"
      pattern: "import \\{ computeWeightSum, isWeightSumValid"
    - from: "frontend/src/pages/Wizard/steps/StepHoldings.jsx"
      to: "frontend/src/components/HoldingsEditor/HoldingsEditor.jsx"
      via: "named import"
      pattern: "import \\{ HoldingsEditor \\}"
    - from: "frontend/src/pages/Wizard/steps/StepHoldings.jsx"
      to: "frontend/src/pages/Wizard/lib/holdingsDefaults.js"
      via: "named import"
      pattern: "import \\{ holdingsFromDeployConfig \\}"
    - from: "frontend/src/pages/Wizard/WizardContainer.jsx"
      to: "@tanstack/react-query useQueryClient"
      via: "named import + invalidateQueries call"
      pattern: "invalidateQueries\\(\\s*\\{\\s*queryKey:\\s*\\['personas'\\]"
    - from: "frontend/src/pages/Wizard/steps/StepHoldings.jsx"
      to: "backend POST /api/personas with optional holdings field"
      via: "mapAnswersToPersona.js forwards answers.holdings into the commit body"
      pattern: "answers\\.holdings"
    - from: "frontend/src/components/HoldingsEditor/HoldingsEditor.jsx"
      to: "React reconciliation stability across add/remove"
      via: "crypto.randomUUID() generates stable keys on row creation (not on render)"
      pattern: "crypto\\.randomUUID\\(\\)"
---

<objective>
**Scope decision (WARNING 3 from checker):** This plan touches 17 files and could theoretically split into 10-02a (HoldingsEditor core + weightSum) and 10-02b (Wizard holdings step + DEBT-01 invalidation). We keep it as a SINGLE plan because: (1) the Wizard step is the only in-repo consumer of HoldingsEditor within this phase (Settings Edit modal is plan 10-03, downstream), so a split would add a wave dependency without freeing parallelism; (2) the schema-version bump (WIZARD_SCHEMA_VERSION + Zustand persist version) MUST be atomic with the StepHoldings introduction — splitting it across two plans risks a broken intermediate state where the draft shape includes `answers.holdings` but the persist version is unchanged; (3) DEBT-01's `queryClient.invalidateQueries` fix is a 3-line change colocated with the commit-flow rework (BLOCKER 2) and must land with it to stay coherent. A hypothetical 10-02b would self-conflict on WizardContainer.jsx + appStore.js, which defeats the parallelism goal of splitting.

Deliver the `<HoldingsEditor>` shared component, the new Wizard `holdings` step (PHLD-04), and the DEBT-01 `queryClient.invalidateQueries({queryKey:['personas']})` fix. This plan creates the wizard-side consumer of the Phase 9 optional `persona.holdings` field. The Settings Edit Modal and Import/Export UI (plan 10-03) depend on the `<HoldingsEditor>` component created here.

Purpose: Users deserve to see and customize the allocations behind their computed persona BEFORE committing, and newly created personas must appear in the dashboard instantly. The `<HoldingsEditor>` is a shared primitive (also used by plan 10-03 Settings modal), so it lives in `frontend/src/components/` not inside the wizard tree. A companion `weightSum.js` utility locks the tolerance constant (0.01) in one place so it cannot drift between UI gating and server validation.

Output: New `<HoldingsEditor>` component + pure `weightSum.js` utility + Vitest suites; new wizard step `StepHoldings` with default pre-population from `holdingsFromDeployConfig`; wizardSchema extended with `StepHoldingsSchema`; WIZARD_SCHEMA_VERSION + Zustand persist version atomically bumped 1→2; mapAnswersToPersona forwards holdings; WizardContainer wired with `useQueryClient` and invalidation; Vitest + Playwright E2E coverage.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md
@frontend/src/pages/Wizard/WizardContainer.jsx
@frontend/src/pages/Wizard/lib/wizardSteps.js
@frontend/src/pages/Wizard/lib/wizardSchema.js
@frontend/src/pages/Wizard/lib/mapAnswersToPersona.js
@frontend/src/pages/Wizard/lib/draftPersistence.js
@frontend/src/store/appStore.js
@frontend/src/icons/index.jsx
@frontend/src/components/Button/Button.jsx
@frontend/src/components/Modal/Modal.jsx
@frontend/src/lib/apiClient.js
@frontend/src/lib/hooks/useApi.js
@src/services/holdingsDerivation.js

<interfaces>
<!-- Current WIZARD_SCHEMA_VERSION (frontend/src/pages/Wizard/lib/wizardSchema.js:11) -->
```javascript
export const WIZARD_SCHEMA_VERSION = 1;
```

<!-- Current Zustand persist config (frontend/src/store/appStore.js:61-70) -->
```javascript
{
  name: STORAGE_KEY,
  storage: createJSONStorage(() => localStorage),
  partialize: (s) => ({
    wizard: { draft: s.wizard.draft, schemaVersion: s.wizard.schemaVersion },
    persona: { activeId: s.persona.activeId },
    ui: { theme: s.ui.theme },
  }),
  version: 1,
}
```

<!-- Current WizardContainer.commitMutation (frontend/src/pages/Wizard/WizardContainer.jsx:107-119) -->
```javascript
const commitMutation = useMutation({
  mutationFn: (body) =>
    apiFetch('/api/personas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  onSuccess: (persona) => {
    clearWizardDraft();
    setActivePersona(persona.id);
    setCreatedPersona(persona);
  },
});
```

<!-- Current computeStepSequence (frontend/src/pages/Wizard/lib/wizardSteps.js:29-40) -->
```javascript
export function computeStepSequence(answers = {}) {
  if (answers.age === '18-29') {
    const steps = [...BASE_STEPS];
    const goalIdx = steps.findIndex((s) => s.id === 'goal');
    return [
      ...steps.slice(0, goalIdx + 1),
      { id: 'retirementHorizon', schemaName: 'StepRetirementHorizonSchema' },
      ...steps.slice(goalIdx + 1),
    ];
  }
  return [...BASE_STEPS];
}
// BASE_STEPS currently ends with { id: 'preview', schemaName: null }
```

<!-- Current mapAnswersToPersona signature (frontend/src/pages/Wizard/lib/mapAnswersToPersona.js:80-86) -->
```javascript
export function mapAnswersToPersona(answers) {
  const riskTolerance = deriveRiskTolerance(answers);
  const investorType = deriveInvestorType(answers);
  const capital = deriveCapital(answers);
  const name = deriveName({ goal: answers.goal, riskTolerance });
  return { name, capital, riskTolerance, investorType };
}
```

<!-- Backend holdingsFromDeployConfig (src/services/holdingsDerivation.js) — the frontend mirror must produce IDENTICAL output for same deployConfig -->
```javascript
export function holdingsFromDeployConfig(deployConfig) {
  const { equityTarget = 0, bondTarget = 0, goldTarget = 0, cashTarget = 0, intlTarget = 0 } = deployConfig || {};
  const total = equityTarget + bondTarget + goldTarget + cashTarget + intlTarget;
  if (total === 0) throw new ValidationError(...);
  const holdings = [];
  if (equityTarget > 0) holdings.push({ ticker: 'SPY',  weight: equityTarget / total });
  if (bondTarget > 0)   holdings.push({ ticker: 'TLT',  weight: bondTarget   / total });
  if (goldTarget > 0)   holdings.push({ ticker: 'GLD',  weight: goldTarget   / total });
  if (cashTarget > 0)   holdings.push({ ticker: 'CASH', weight: cashTarget   / total });
  if (intlTarget > 0)   holdings.push({ ticker: 'SPY',  weight: intlTarget   / total });
  // Collapse duplicates from intl→SPY fold
  const collapsed = [];
  for (const h of holdings) {
    const existing = collapsed.find(c => c.ticker === h.ticker);
    if (existing) existing.weight += h.weight;
    else collapsed.push({ ...h });
  }
  return collapsed;
}
```

<!-- DEPLOY_TEMPLATES_PREVIEW used by WizardPreview.jsx (values the frontend mirror must use) -->
```javascript
const DEPLOY_TEMPLATES_PREVIEW = {
  conservative: { equity: 0.30, bond: 0.50, gold: 0.10, cash: 0.10, intl: 0.00 },
  moderate:     { equity: 0.55, bond: 0.30, gold: 0.05, cash: 0.05, intl: 0.05 },
  aggressive:   { equity: 0.75, bond: 0.10, gold: 0.05, cash: 0.00, intl: 0.10 },
};
// Wizard mirror maps these to deployConfig field names expected by holdingsFromDeployConfig:
// equity → equityTarget, bond → bondTarget, gold → goldTarget, cash → cashTarget, intl → intlTarget.
```

<!-- TanStack Query v5 usePersonas (frontend/src/lib/hooks/useApi.js:35-41) — the query key DEBT-01 must invalidate -->
```javascript
export function usePersonas() {
  return useQuery({
    queryKey: ['personas'],
    queryFn: () => apiFetch('/api/personas'),
    staleTime: 10 * 60_000,
  });
}
```

<!-- Modal component already used by WizardContainer for the resume-draft dialog; Button supports variant='primary'|'secondary'|'destructive' with isLoading prop -->
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Build HoldingsEditor with weightSum utility, IconX, Vitest suite</name>
  <read_first>
    - frontend/src/components/Button/Button.jsx (variant + isLoading + disabled API)
    - frontend/src/icons/index.jsx (commonProps helper pattern and existing stroke-based 20x20 icon conventions)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md (§ HoldingsEditor component state matrix, § Color > Validation states)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md (§ Pattern 1 controlled component with parallel key array, § Pattern 2 weight-sum memoization, § Pitfall 1 stale key on remove, § Pitfall 9 CSS Modules naming)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md (§ Holdings UI — Shared Editor + Wizard Step)
  </read_first>
  <behavior>
    - `weightSum.js`: computeWeightSum([]) === 0; computeWeightSum([{weight:0.5},{weight:0.5}]) === 1.0; isWeightSumValid([]) === true (empty is valid per fallback semantics); isWeightSumValid([{weight:1.01}]) === true (within tolerance); isWeightSumValid([{weight:1.02}]) === false; WEIGHT_SUM_TOLERANCE exported and equals 0.01
    - HoldingsEditor controlled-component contract: given value=[], onChange={fn}, clicking "+ Add holding" fires onChange with a [{ticker:'',weight:0}] array AND onKeysChange with a [uuid] array
    - Adding 2 rows, editing row 0's ticker to 'SPY', removing row 0, the remaining row MUST NOT contain row 0's ticker or weight (verifies immutability + stable keys)
    - Pre-populated with [{ticker:'SPY',weight:0.60},{ticker:'TLT',weight:0.40}] and showValidation=true: readout renders "Weights sum to 1.00 ✓" in green (styles.readoutValid)
    - Editing weight to 0.5 so sum=0.90: readout renders "Weights sum to 0.90 (needs 1.00 ±0.01)" with amber class (styles.readoutInvalid)
    - Empty state (value=[]): one placeholder row rendered with disabled inputs + readout muted "Weights sum to 0.00 — leave empty to use risk-profile default"
    - Add-holding button disabled at 20-row cap with title "Maximum 20 holdings reached"
    - Each row has `role="group"` with `aria-label="Holding row {n}"`; weight input has `aria-invalid=true` when weight < 0 or > 1; ticker input has `aria-invalid=true` when empty or whitespace-only
    - Remove button is an `<button type="button">` with `aria-label="Remove {ticker} row"` (or `Remove row {n}` if ticker empty)
  </behavior>
  <action>
**Step A — Write pure utility + tests (RED)**

1. Create `frontend/src/components/HoldingsEditor/weightSum.test.js`:

```javascript
import { describe, it, expect } from 'vitest';
import { computeWeightSum, isWeightSumValid, WEIGHT_SUM_TOLERANCE } from './weightSum.js';

describe('weightSum', () => {
  it('WEIGHT_SUM_TOLERANCE matches backend tolerance of 0.01', () => {
    expect(WEIGHT_SUM_TOLERANCE).toBe(0.01);
  });

  it('computeWeightSum returns 0 for empty array', () => {
    expect(computeWeightSum([])).toBe(0);
    expect(computeWeightSum(null)).toBe(0);
    expect(computeWeightSum(undefined)).toBe(0);
  });

  it('computeWeightSum sums numeric weights', () => {
    expect(computeWeightSum([{ weight: 0.4 }, { weight: 0.6 }])).toBeCloseTo(1.0);
    expect(computeWeightSum([{ weight: 0.3 }, { weight: 0.3 }, { weight: 0.3 }])).toBeCloseTo(0.9);
  });

  it('computeWeightSum coerces non-numeric weights to 0', () => {
    expect(computeWeightSum([{ weight: '0.5' }, { weight: 0.5 }])).toBe(1.0);
    expect(computeWeightSum([{ weight: NaN }, { weight: 0.5 }])).toBe(0.5);
    expect(computeWeightSum([{ weight: null }, { weight: 0.5 }])).toBe(0.5);
  });

  it('isWeightSumValid accepts empty array (fallback semantics)', () => {
    expect(isWeightSumValid([])).toBe(true);
    expect(isWeightSumValid(null)).toBe(true);
  });

  it('isWeightSumValid accepts sums within tolerance of 1.0', () => {
    expect(isWeightSumValid([{ weight: 1.0 }])).toBe(true);
    expect(isWeightSumValid([{ weight: 0.99 }])).toBe(true);
    expect(isWeightSumValid([{ weight: 1.01 }])).toBe(true);
  });

  it('isWeightSumValid rejects sums outside tolerance', () => {
    expect(isWeightSumValid([{ weight: 0.98 }])).toBe(false);
    expect(isWeightSumValid([{ weight: 1.02 }])).toBe(false);
    expect(isWeightSumValid([{ weight: 0.5 }, { weight: 0.3 }])).toBe(false);
  });
});
```

Run `cd frontend && npm test -- weightSum.test --run` — MUST FAIL (weightSum.js does not exist).

2. Create `frontend/src/components/HoldingsEditor/weightSum.js`:

```javascript
/*
 * weightSum — shared pure utility for HoldingsEditor.
 *
 * Tolerance (0.01) matches backend schema src/schemas/holdingSchema.js
 * exactly so UI gating cannot pass a payload that server validation rejects.
 */

export const WEIGHT_SUM_TOLERANCE = 0.01;

/**
 * @param {Array<{weight: number}>} holdings
 * @returns {number}
 */
export function computeWeightSum(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return 0;
  return holdings.reduce((sum, h) => sum + (Number(h?.weight) || 0), 0);
}

/**
 * Empty array is valid (triggers backend fallback chain).
 * Non-empty must sum to 1.0 ± WEIGHT_SUM_TOLERANCE.
 *
 * @param {Array<{weight: number}>} holdings
 * @returns {boolean}
 */
export function isWeightSumValid(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return true;
  return Math.abs(computeWeightSum(holdings) - 1.0) <= WEIGHT_SUM_TOLERANCE;
}
```

Re-run tests — ALL 7 PASS.

**Step B — Add IconX icon**

3. Append to `frontend/src/icons/index.jsx` — add `IconX` using the same stroke-based 20x20 pattern:

```jsx
export function IconX({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M5 5l10 10M15 5L5 15"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
```

**Step C — Write HoldingsEditor tests (RED)**

4. Create `frontend/src/components/HoldingsEditor/HoldingsEditor.test.jsx` covering the behavior list above. Use `@testing-library/react` render + `userEvent` from `@testing-library/user-event`. Assert role="group", aria-invalid, readout text + class. Example skeleton:

```jsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { HoldingsEditor } from './HoldingsEditor.jsx';

// Harness: controlled-component wrapper for tests
function Harness({ initial = [], initialKeys = [] }) {
  const [value, setValue] = useState(initial);
  const [keys, setKeys] = useState(initialKeys);
  return (
    <HoldingsEditor
      value={value}
      onChange={setValue}
      keys={keys}
      onKeysChange={setKeys}
      showValidation={true}
    />
  );
}

describe('HoldingsEditor', () => {
  it('empty state renders one placeholder row with muted readout', () => { /* ... */ });
  it('adds a row when "+ Add holding" is clicked', async () => { /* ... */ });
  it('readout is green when sum within tolerance', () => { /* ... */ });
  it('readout is amber when sum outside tolerance', () => { /* ... */ });
  it('removes a row via remove button without mutating untouched rows', async () => { /* ... */ });
  it('disables Add button at 20-row cap', () => { /* ... */ });
  it('weight input has aria-invalid when value > 1', () => { /* ... */ });
  it('ticker input has aria-invalid when empty', () => { /* ... */ });
  it('row has role="group" and aria-label', () => { /* ... */ });
  it('onChange is called with a NEW array (immutability)', async () => { /* ... */ });
});
```

Run `cd frontend && npm test -- HoldingsEditor.test --run` — MUST FAIL (component does not exist).

**Step D — Implement HoldingsEditor (GREEN)**

5. Create `frontend/src/components/HoldingsEditor/HoldingsEditor.module.css`:

```css
.editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.headerRow {
  display: grid;
  grid-template-columns: 1fr 120px 40px;
  gap: var(--space-2);
  font-size: 14px;
  font-weight: 500;
  color: var(--text-muted);
}

.headerLabel {
  text-align: left;
}

.row {
  display: grid;
  grid-template-columns: 1fr 120px 40px;
  gap: var(--space-2);
  align-items: center;
}

.tickerInput,
.weightInput {
  height: 40px;
  padding: 0 var(--space-3);
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
}

.weightInput {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.tickerInput[aria-invalid="true"],
.weightInput[aria-invalid="true"] {
  border-color: var(--stress-elevated);
}

.removeButton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--text-muted);
  cursor: pointer;
}

.removeButton:hover,
.removeButton:focus-visible {
  color: var(--destructive);
  border-color: var(--border);
  outline: none;
}

.removeButton:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.addButton {
  width: 100%;
}

.readoutValid {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--stress-calm);
  font-variant-numeric: tabular-nums;
}

.readoutInvalid {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--stress-elevated);
  font-variant-numeric: tabular-nums;
}

.readoutMuted {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.capHelper {
  margin: 0;
  font-size: 12px;
  color: var(--text-muted);
}
```

6. Create `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx`:

```jsx
import { useMemo } from 'react';
import { Button } from '../Button/Button.jsx';
import { IconX } from '../../icons/index.jsx';
import { computeWeightSum, isWeightSumValid, WEIGHT_SUM_TOLERANCE } from './weightSum.js';
import styles from './HoldingsEditor.module.css';

const MAX_ROWS = 20;

/*
 * HoldingsEditor — controlled component for editing [{ticker, weight}] arrays.
 *
 * Parent owns `value` + a parallel `keys` array (crypto.randomUUID() per row) for
 * React reconciliation stability across add/remove. Do NOT use idx as React key.
 *
 * Empty value is valid: the parent MAY pass [] (and empty keys []) to indicate
 * "use backend fallback chain" — the editor renders a single placeholder row with
 * disabled inputs and a muted readout. Any user interaction (+ Add holding) fires
 * onChange/onKeysChange with a single fresh row + its UUID.
 *
 * Consumers: Wizard StepHoldings (plan 10-02), Settings Edit modal (plan 10-03).
 */
export function HoldingsEditor({
  value,
  onChange,
  keys,
  onKeysChange,
  showValidation = true,
}) {
  const hasRows = Array.isArray(value) && value.length > 0;
  const total = useMemo(() => computeWeightSum(value), [value]);
  const valid = useMemo(() => isWeightSumValid(value), [value]);
  const atCap = hasRows && value.length >= MAX_ROWS;

  function updateRow(idx, patch) {
    if (!hasRows) return;
    onChange([
      ...value.slice(0, idx),
      { ...value[idx], ...patch },
      ...value.slice(idx + 1),
    ]);
  }

  function addRow() {
    if (atCap) return;
    const nextValue = hasRows ? [...value, { ticker: '', weight: 0 }] : [{ ticker: '', weight: 0 }];
    const nextKeys = hasRows ? [...keys, crypto.randomUUID()] : [crypto.randomUUID()];
    onChange(nextValue);
    onKeysChange(nextKeys);
  }

  function removeRow(idx) {
    if (!hasRows) return;
    onChange([...value.slice(0, idx), ...value.slice(idx + 1)]);
    onKeysChange([...keys.slice(0, idx), ...keys.slice(idx + 1)]);
  }

  // For the empty state: render a single disabled placeholder row.
  const displayRows = hasRows ? value : [{ ticker: '', weight: 0 }];
  const displayKeys = hasRows ? keys : ['__empty_placeholder__'];

  const readoutClass = !hasRows
    ? styles.readoutMuted
    : valid
      ? styles.readoutValid
      : styles.readoutInvalid;

  const readoutText = !hasRows
    ? `Weights sum to 0.00 — leave empty to use risk-profile default`
    : valid
      ? `Weights sum to ${total.toFixed(2)} ✓`
      : `Weights sum to ${total.toFixed(2)} (needs 1.00 ±${WEIGHT_SUM_TOLERANCE.toFixed(2)})`;

  return (
    <div className={styles.editor}>
      <div className={styles.headerRow} aria-hidden="true">
        <span className={styles.headerLabel}>Ticker</span>
        <span className={styles.headerLabel} style={{ textAlign: 'right' }}>Weight</span>
        <span />
      </div>
      {displayRows.map((row, idx) => {
        const tickerTrimmed = String(row.ticker || '').trim();
        const tickerInvalid = hasRows && tickerTrimmed === '';
        const weightNum = Number(row.weight);
        const weightInvalid = hasRows && (Number.isNaN(weightNum) || weightNum < 0 || weightNum > 1);
        const removeLabel = tickerTrimmed
          ? `Remove ${tickerTrimmed} row`
          : `Remove row ${idx + 1}`;
        return (
          <div
            key={displayKeys[idx]}
            className={styles.row}
            role="group"
            aria-label={`Holding row ${idx + 1}`}
          >
            <input
              type="text"
              maxLength={10}
              value={row.ticker}
              onChange={(e) => updateRow(idx, { ticker: e.target.value })}
              onBlur={(e) => updateRow(idx, { ticker: e.target.value.trim().toUpperCase() })}
              aria-label={`Ticker for row ${idx + 1}`}
              aria-invalid={tickerInvalid ? 'true' : undefined}
              className={styles.tickerInput}
              disabled={!hasRows}
            />
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              inputMode="decimal"
              value={row.weight}
              onChange={(e) => updateRow(idx, { weight: Number(e.target.value) })}
              aria-label={`Weight for row ${idx + 1}`}
              aria-invalid={weightInvalid ? 'true' : undefined}
              className={styles.weightInput}
              disabled={!hasRows}
            />
            <button
              type="button"
              onClick={() => removeRow(idx)}
              aria-label={removeLabel}
              className={styles.removeButton}
              disabled={!hasRows}
            >
              <IconX size={20} />
            </button>
          </div>
        );
      })}
      <Button
        variant="secondary"
        onClick={addRow}
        disabled={atCap}
        className={styles.addButton}
        title={atCap ? 'Maximum 20 holdings reached' : undefined}
      >
        + Add holding
      </Button>
      {atCap && <p className={styles.capHelper}>Maximum 20 holdings reached</p>}
      {showValidation && (
        <p className={readoutClass} aria-live="polite">
          {readoutText}
        </p>
      )}
    </div>
  );
}
```

Re-run `cd frontend && npm test -- HoldingsEditor.test --run` — ALL TESTS PASS.
  </action>
  <verify>
    <automated>cd frontend && npm test -- weightSum.test HoldingsEditor.test --run</automated>
  </verify>
  <acceptance_criteria>
    - grep `export const WEIGHT_SUM_TOLERANCE = 0\.01` in `frontend/src/components/HoldingsEditor/weightSum.js` matches once
    - grep `crypto\.randomUUID\(\)` in `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` matches at least twice (one for add-from-empty path, one for append-to-existing)
    - grep `key=\{displayKeys\[idx\]\}` or `key=\{keys\[idx\]\}` in `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` matches at least once (NO `key=\{idx\}` and NO `key=\{row\.ticker` allowed)
    - grep `const MAX_ROWS = 20` in `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` matches once
    - grep `export function IconX` in `frontend/src/icons/index.jsx` matches once
    - grep `role="group"` in `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` matches once
    - grep `aria-live="polite"` in `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` matches once
    - `cd frontend && npm test -- weightSum.test --run` exits 0 (all 7 weightSum cases pass)
    - `cd frontend && npm test -- HoldingsEditor.test --run` exits 0 (all 10 HoldingsEditor cases pass)
    - HoldingsEditor.test.jsx contains at least 10 `it(` cases
  </acceptance_criteria>
  <done>HoldingsEditor is a controlled component with parallel-keys contract, immutable onChange, live validation readout, 20-row cap, ARIA semantics, and a complete Vitest suite. weightSum utility is shared. IconX icon available. No index-based React keys. Ready for consumption by the wizard step and Settings modal.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Wizard plumbing — holdingsDefaults, schema + version bumps, step sequence, StepHoldings component</name>
  <read_first>
    - frontend/src/pages/Wizard/lib/wizardSchema.js (current WIZARD_SCHEMA_VERSION + per-step schemas)
    - frontend/src/pages/Wizard/lib/wizardSteps.js (current BASE_STEPS and computeStepSequence)
    - frontend/src/pages/Wizard/lib/mapAnswersToPersona.js (deriveRiskTolerance signature + mapAnswersToPersona return shape)
    - frontend/src/pages/Wizard/lib/draftPersistence.js (how WIZARD_SCHEMA_VERSION is consumed by loadDraft / isResumableDraft)
    - frontend/src/pages/Wizard/steps/WizardPreview.jsx (DEPLOY_TEMPLATES_PREVIEW source-of-truth numbers)
    - frontend/src/pages/Wizard/steps/StepAge.jsx (existing step pattern — button row styling)
    - frontend/src/store/appStore.js (persist version & partialize — the atomic bump target)
    - src/services/holdingsDerivation.js (backend logic we mirror)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md (§ StepHoldings, § Wizard step heading/button row layout)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md (§ Pitfall 6 Zustand version bump)
  </read_first>
  <behavior>
    - `holdingsFromDeployConfig({riskTolerance:'conservative'})` returns rows whose weights sum to 1.0 within 0.01 and include tickers from {SPY, TLT, GLD, CASH} matching the conservative template (30% equity, 50% bond, 10% gold, 10% cash, 0% intl)
    - `holdingsFromDeployConfig({riskTolerance:'moderate'})` folds 5% intl into SPY so SPY weight becomes 0.55+0.05=0.60 (mirroring backend collapse logic)
    - `holdingsFromDeployConfig({riskTolerance:'aggressive'})` folds 10% intl into SPY making SPY weight 0.85; includes TLT 0.10, GLD 0.05 (no CASH since cashTarget=0)
    - `holdingsFromDeployConfig({riskTolerance:'unknown'})` or missing returns `[]` (safe fallback — UI then shows empty editor)
    - `StepHoldingsSchema.safeParse({holdings: undefined}).success === true` (optional)
    - `StepHoldingsSchema.safeParse({holdings: []}).success === true` (empty valid)
    - `StepHoldingsSchema.safeParse({holdings: [{ticker:'SPY', weight:0.5}]}).success === true`
    - `StepHoldingsSchema.safeParse({holdings: [{ticker:'', weight:0.5}]}).success === false` (empty ticker)
    - `StepHoldingsSchema.safeParse({holdings: [{ticker:'SPY', weight:1.5}]}).success === false` (weight > 1)
    - `computeStepSequence({age:'30-44'})` returns array whose LAST entry has `id: 'holdings'` and whose second-to-last entry has `id: 'preview'`
    - `computeStepSequence({age:'18-29'})` also ends with preview → holdings (age-branched retirementHorizon inserted earlier; holdings is still the final step)
    - `mapAnswersToPersona({...answers, holdings: [{ticker:'SPY',weight:1.0}]})` return value CONTAINS `holdings: [{ticker:'SPY', weight:1.0}]`
    - `mapAnswersToPersona(answers)` WITHOUT `answers.holdings` returns an object that does NOT have a `holdings` key (verify via `'holdings' in result === false`)
    - `WIZARD_SCHEMA_VERSION === 2` (bumped from 1)
    - `appStore.js` imports `WIZARD_SCHEMA_VERSION` from `wizardSchema.js` and uses it BOTH for `persist({ version: WIZARD_SCHEMA_VERSION })` AND for the in-memory `wizard.schemaVersion` default — NO literal `2` appears in appStore.js (BLOCKER 1 constant-use requirement)
    - Zustand persist `migrate(persistedState, previousVersion)` strips `wizard.draft` (sets it to null) when `previousVersion < WIZARD_SCHEMA_VERSION` AND a draft exists; when `previousVersion >= WIZARD_SCHEMA_VERSION` the persistedState is returned unchanged (NOT a both-branches-return-same no-op)
  </behavior>
  <action>
**Step A — Write tests FIRST (RED)**

1. Create `frontend/src/pages/Wizard/lib/holdingsDefaults.test.js`:

```javascript
import { describe, it, expect } from 'vitest';
import { holdingsFromDeployConfig } from './holdingsDefaults.js';

describe('holdingsFromDeployConfig', () => {
  it('returns [] for missing or unknown riskTolerance', () => {
    expect(holdingsFromDeployConfig({})).toEqual([]);
    expect(holdingsFromDeployConfig({ riskTolerance: 'unknown' })).toEqual([]);
    expect(holdingsFromDeployConfig(null)).toEqual([]);
    expect(holdingsFromDeployConfig(undefined)).toEqual([]);
  });

  it('conservative: SPY 0.30, TLT 0.50, GLD 0.10, CASH 0.10 (no intl)', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'conservative' });
    expect(h).toHaveLength(4);
    expect(h.find((x) => x.ticker === 'SPY').weight).toBeCloseTo(0.30, 2);
    expect(h.find((x) => x.ticker === 'TLT').weight).toBeCloseTo(0.50, 2);
    expect(h.find((x) => x.ticker === 'GLD').weight).toBeCloseTo(0.10, 2);
    expect(h.find((x) => x.ticker === 'CASH').weight).toBeCloseTo(0.10, 2);
    const sum = h.reduce((a, x) => a + x.weight, 0);
    expect(sum).toBeCloseTo(1.0, 2);
  });

  it('moderate: folds 5% intl into SPY (0.55+0.05=0.60)', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'moderate' });
    expect(h.find((x) => x.ticker === 'SPY').weight).toBeCloseTo(0.60, 2);
    expect(h.find((x) => x.ticker === 'TLT').weight).toBeCloseTo(0.30, 2);
    expect(h.find((x) => x.ticker === 'GLD').weight).toBeCloseTo(0.05, 2);
    expect(h.find((x) => x.ticker === 'CASH').weight).toBeCloseTo(0.05, 2);
    const sum = h.reduce((a, x) => a + x.weight, 0);
    expect(sum).toBeCloseTo(1.0, 2);
  });

  it('aggressive: folds 10% intl into SPY (0.75+0.10=0.85); NO cash', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'aggressive' });
    expect(h.find((x) => x.ticker === 'SPY').weight).toBeCloseTo(0.85, 2);
    expect(h.find((x) => x.ticker === 'TLT').weight).toBeCloseTo(0.10, 2);
    expect(h.find((x) => x.ticker === 'GLD').weight).toBeCloseTo(0.05, 2);
    expect(h.find((x) => x.ticker === 'CASH')).toBeUndefined();
    const sum = h.reduce((a, x) => a + x.weight, 0);
    expect(sum).toBeCloseTo(1.0, 2);
  });

  it('does not duplicate SPY rows after intl fold', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'moderate' });
    const spyRows = h.filter((x) => x.ticker === 'SPY');
    expect(spyRows).toHaveLength(1);
  });
});
```

2. Extend `frontend/src/pages/Wizard/lib/wizardSchema.test.js` (existing file — ADD cases; do NOT remove existing cases) OR create `frontend/src/pages/Wizard/lib/wizardSchema.holdings.test.js` if simpler. Assert: `WIZARD_SCHEMA_VERSION === 2`, plus the 5 `StepHoldingsSchema.safeParse` behavior cases above.

3. Run `cd frontend && npm test -- holdingsDefaults.test wizardSchema --run` — MUST FAIL.

**Step B — Implement holdingsDefaults (GREEN)**

4. Create `frontend/src/pages/Wizard/lib/holdingsDefaults.js`. Mirror the backend logic exactly but derive deployConfig fields from the riskTolerance template:

```javascript
/*
 * holdingsDefaults — frontend mirror of src/services/holdingsDerivation.js.
 *
 * Given a wizard-derived riskTolerance, return the synthetic holdings array
 * the backend WOULD compute if the user committed without customizing.
 * Presenting this in the UI lets users edit the suggested allocation instead
 * of starting from a blank form.
 *
 * IMPORTANT: the field names here MUST match backend DEPLOY_TEMPLATES keys.
 * If v2.2+ extracts the derivation into a shared build-time package, this
 * mirror can be replaced.
 */

const DEPLOY_TEMPLATES = {
  conservative: { equityTarget: 0.30, bondTarget: 0.50, goldTarget: 0.10, cashTarget: 0.10, intlTarget: 0.00 },
  moderate:     { equityTarget: 0.55, bondTarget: 0.30, goldTarget: 0.05, cashTarget: 0.05, intlTarget: 0.05 },
  aggressive:   { equityTarget: 0.75, bondTarget: 0.10, goldTarget: 0.05, cashTarget: 0.00, intlTarget: 0.10 },
};

/**
 * @param {{ riskTolerance?: 'conservative'|'moderate'|'aggressive' }} answersOrConfig
 * @returns {Array<{ticker: string, weight: number}>}
 */
export function holdingsFromDeployConfig(answersOrConfig) {
  if (!answersOrConfig || typeof answersOrConfig !== 'object') return [];
  const deployConfig = DEPLOY_TEMPLATES[answersOrConfig.riskTolerance];
  if (!deployConfig) return [];

  const {
    equityTarget = 0,
    bondTarget = 0,
    goldTarget = 0,
    cashTarget = 0,
    intlTarget = 0,
  } = deployConfig;

  const total = equityTarget + bondTarget + goldTarget + cashTarget + intlTarget;
  if (total === 0) return [];

  const holdings = [];
  if (equityTarget > 0) holdings.push({ ticker: 'SPY',  weight: equityTarget / total });
  if (bondTarget > 0)   holdings.push({ ticker: 'TLT',  weight: bondTarget   / total });
  if (goldTarget > 0)   holdings.push({ ticker: 'GLD',  weight: goldTarget   / total });
  if (cashTarget > 0)   holdings.push({ ticker: 'CASH', weight: cashTarget   / total });
  if (intlTarget > 0)   holdings.push({ ticker: 'SPY',  weight: intlTarget   / total });

  // Collapse duplicate tickers from the intl→SPY fold (mirrors backend).
  const collapsed = [];
  for (const h of holdings) {
    const existing = collapsed.find((c) => c.ticker === h.ticker);
    if (existing) existing.weight += h.weight;
    else collapsed.push({ ...h });
  }
  return collapsed;
}
```

**Step C — Extend wizardSchema + bump version atomically**

5. Edit `frontend/src/pages/Wizard/lib/wizardSchema.js`:
   - Change `export const WIZARD_SCHEMA_VERSION = 1;` → `export const WIZARD_SCHEMA_VERSION = 2;`
   - Append new schema:

```javascript
// ─── StepHoldings (PHLD-04 — optional wizard customization) ─────────────────
export const StepHoldingsSchema = z.object({
  holdings: z
    .array(
      z.object({
        ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
        weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
      })
    )
    .optional(),
});
```

Do NOT add `holdings` to the master `AnswersSchema` — it is optional and step-level validation suffices (consistent with existing optional step patterns).

**Step D — Extend step sequence**

6. Edit `frontend/src/pages/Wizard/lib/wizardSteps.js` — append `holdings` step to `BASE_STEPS` so it comes AFTER `preview`:

```javascript
export const BASE_STEPS = [
  { id: 'age', schemaName: 'StepAgeSchema' },
  { id: 'capital', schemaName: 'StepCapitalSchema' },
  { id: 'horizon', schemaName: 'StepHorizonSchema' },
  { id: 'downturn', schemaName: 'StepDownturnSchema' },
  { id: 'goal', schemaName: 'StepGoalSchema' },
  { id: 'investorType', schemaName: 'StepInvestorTypeSchema' },
  { id: 'experience', schemaName: 'StepExperienceSchema' },
  { id: 'preview', schemaName: null },
  { id: 'holdings', schemaName: 'StepHoldingsSchema' },
];
```

The age-branched `computeStepSequence` already uses `slice`-then-splice on `goal`, so the `holdings` step stays at the end in both branches. No change to the `computeStepSequence` function body is required — verify by inspection.

**Step E — Extend mapAnswersToPersona**

7. Edit `frontend/src/pages/Wizard/lib/mapAnswersToPersona.js`:

```javascript
export function mapAnswersToPersona(answers) {
  const riskTolerance = deriveRiskTolerance(answers);
  const investorType = deriveInvestorType(answers);
  const capital = deriveCapital(answers);
  const name = deriveName({ goal: answers.goal, riskTolerance });
  return {
    name,
    capital,
    riskTolerance,
    investorType,
    ...(Array.isArray(answers.holdings) ? { holdings: answers.holdings } : {}),
  };
}
```

Note: the conditional spread adds `holdings` only when it is a non-null array. Empty array passes through verbatim (backend treats `[]` and absent equivalently for fallback — that detail is managed at commit-path gating, not here).

**Step F — Atomic Zustand persist version bump + real migrate (BLOCKER 1 fix)**

8. Edit `frontend/src/store/appStore.js`. Two changes:

   a. **Import the version constant** so the literal `2` never appears in this file:

   ```javascript
   import { WIZARD_SCHEMA_VERSION } from '../pages/Wizard/lib/wizardSchema.js';
   ```

   b. **Replace the persist config block** with a version that uses the constant AND a real migrate that strips stale drafts (NOT a no-op both-branches-return-persistedState — that was the checker's BLOCKER 1):

   ```javascript
   {
     name: STORAGE_KEY,
     storage: createJSONStorage(() => localStorage),
     partialize: (s) => ({
       wizard: { draft: s.wizard.draft, schemaVersion: s.wizard.schemaVersion },
       persona: { activeId: s.persona.activeId },
       ui: { theme: s.ui.theme },
     }),
     version: WIZARD_SCHEMA_VERSION,
     migrate: (persistedState, previousVersion) => {
       // v1 → v2: schema added optional `holdings` answer. Drafts authored under v1
       // predate that answer key AND predate the new step sequence. Rather than try
       // to transform them, we DISCARD v1 drafts on rehydrate so the resume modal
       // cannot surface a partially-filled wizard that would be inconsistent with
       // the v2 sequence. Other persisted slices (persona.activeId, ui.theme) survive.
       if (previousVersion < WIZARD_SCHEMA_VERSION && persistedState?.wizard?.draft) {
         return {
           ...persistedState,
           wizard: {
             ...persistedState.wizard,
             draft: null,
             schemaVersion: WIZARD_SCHEMA_VERSION,
           },
         };
       }
       return persistedState;
     },
   }
   ```

   c. **Bump the in-memory default** in the wizard slice initializer to use the constant (not a literal `2`):

   ```javascript
   wizard: {
     draft: null,
     currentStep: 0,
     visitedSteps: [],
     schemaVersion: WIZARD_SCHEMA_VERSION,
   },
   ```

**Step G — Create StepHoldings**

9. Create `frontend/src/pages/Wizard/steps/StepHoldings.module.css`:

```css
.step {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.heading {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  margin: 0;
  color: var(--text-primary);
}

.description {
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  color: var(--text-muted);
}

.editorWrap {
  margin-top: var(--space-2);
}

.buttonRow {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-5);
}

.leftGroup {
  display: flex;
  gap: var(--space-3);
}
```

10. Create `frontend/src/pages/Wizard/steps/StepHoldings.jsx`:

```jsx
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../components/Button/Button.jsx';
import { HoldingsEditor } from '../../../components/HoldingsEditor/HoldingsEditor.jsx';
import { isWeightSumValid } from '../../../components/HoldingsEditor/weightSum.js';
import { holdingsFromDeployConfig } from '../lib/holdingsDefaults.js';
import { deriveRiskTolerance } from '../lib/mapAnswersToPersona.js';
import styles from './StepHoldings.module.css';

/*
 * StepHoldings — optional Wizard step placed AFTER preview, BEFORE commit.
 *
 * On mount: pre-populate rows from holdingsFromDeployConfig(answers) so the user
 * sees their computed default and can accept/edit/skip. Skip removes the key
 * entirely (server fallback chain fires). Next-with-rows commits them as-is.
 * Next is disabled when rows exist AND weight-sum is out of tolerance.
 */
export function StepHoldings({ answers, onAnswer, onNext, onBack, isFirstStep }) {
  const riskTolerance = useMemo(() => deriveRiskTolerance(answers), [answers]);

  // Initial value: persisted answers.holdings if present, else pre-populated default.
  const [value, setValue] = useState(() => {
    if (Array.isArray(answers.holdings)) return answers.holdings;
    return holdingsFromDeployConfig({ riskTolerance });
  });
  const [keys, setKeys] = useState(() => value.map(() => crypto.randomUUID()));

  // Persist user edits into wizard answers state on every change.
  useEffect(() => {
    onAnswer('holdings', value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const nextDisabled = value.length > 0 && !isWeightSumValid(value);

  function handleSkip() {
    // Remove the holdings key entirely → backend uses fallback chain.
    onAnswer('holdings', undefined);
    onNext();
  }

  function handleNext() {
    onNext();
  }

  return (
    <div className={styles.step}>
      <h2 className={styles.heading}>Customize your holdings</h2>
      <p className={styles.description}>
        Optional — we have suggested allocations based on your risk profile. Edit or skip to accept them.
      </p>
      <div className={styles.editorWrap}>
        <HoldingsEditor
          value={value}
          onChange={setValue}
          keys={keys}
          onKeysChange={setKeys}
          showValidation={true}
        />
      </div>
      <div className={styles.buttonRow}>
        <div className={styles.leftGroup}>
          {!isFirstStep && (
            <Button variant="secondary" onClick={onBack}>
              Back
            </Button>
          )}
          <Button variant="secondary" onClick={handleSkip}>
            Skip
          </Button>
        </div>
        <Button variant="primary" onClick={handleNext} disabled={nextDisabled}>
          Next
        </Button>
      </div>
    </div>
  );
}
```

Re-run `cd frontend && npm test -- holdingsDefaults.test wizardSchema --run` — ALL NEW TESTS PASS. Also re-run the full suite to confirm no regression: `cd frontend && npm test -- --run`.
  </action>
  <verify>
    <automated>cd frontend && npm test -- --run</automated>
  </verify>
  <acceptance_criteria>
    # WIZARD_SCHEMA_VERSION single source of truth (BLOCKER 1)
    - grep `WIZARD_SCHEMA_VERSION = 2` in `frontend/src/pages/Wizard/lib/wizardSchema.js` matches exactly once
    - grep `WIZARD_SCHEMA_VERSION = 1` in `frontend/src/pages/Wizard/lib/wizardSchema.js` returns ZERO matches (v1 constant removed)
    - grep `import \{ WIZARD_SCHEMA_VERSION \}` in `frontend/src/store/appStore.js` matches exactly once
    - grep `version: WIZARD_SCHEMA_VERSION` in `frontend/src/store/appStore.js` matches at least once (persist config)
    - grep `schemaVersion: WIZARD_SCHEMA_VERSION` in `frontend/src/store/appStore.js` matches at least once (in-memory default)
    - grep `version: 2` in `frontend/src/store/appStore.js` returns ZERO matches (literal replaced by constant)
    - grep `version: 1` in `frontend/src/store/appStore.js` returns ZERO matches (v1 removed)
    - grep `schemaVersion: 2` in `frontend/src/` returns ZERO matches (no hardcoded 2 anywhere — BLOCKER 1 hard gate)
    - grep `schemaVersion: WIZARD_SCHEMA_VERSION` in `frontend/src/` matches at least 2 times (appStore default + at least one more call site — typically WizardContainer.setWizardDraft)
    # Migrate is not a no-op (BLOCKER 1)
    - `frontend/src/store/appStore.js` migrate function: when grepping the file, verify the migrate block contains BOTH a conditional on `previousVersion < WIZARD_SCHEMA_VERSION` AND a branch that sets `draft: null` — NOT two identical return statements.
    - grep `draft: null` in `frontend/src/store/appStore.js` matches at least twice (existing clearWizardDraft path + new migrate path)
    # Schema / steps / mapping (unchanged)
    - grep `export const StepHoldingsSchema` in `frontend/src/pages/Wizard/lib/wizardSchema.js` matches once
    - grep `id: 'holdings'` in `frontend/src/pages/Wizard/lib/wizardSteps.js` matches at least once (inside BASE_STEPS)
    - The LAST entry in BASE_STEPS (wizardSteps.js) has `id: 'holdings'` — verify by reading the file
    - grep `holdings: answers.holdings` or `\.\.\.(Array\.isArray\(answers\.holdings\) \? \{ holdings: answers\.holdings \}` in `frontend/src/pages/Wizard/lib/mapAnswersToPersona.js` matches once
    - grep `export function holdingsFromDeployConfig` in `frontend/src/pages/Wizard/lib/holdingsDefaults.js` matches once
    - `frontend/src/pages/Wizard/steps/StepHoldings.jsx` exists and imports HoldingsEditor + holdingsFromDeployConfig + isWeightSumValid
    - `frontend/src/pages/Wizard/steps/StepHoldings.module.css` exists with `.step`, `.heading`, `.buttonRow` classes
    - `cd frontend && npm test -- --run` exits 0 (full frontend suite green — no regression in existing wizardSchema.test, draftPersistence.test, mapAnswersToPersona.test)
    - holdingsDefaults.test.js contains at least 5 `it(` cases
  </acceptance_criteria>
  <done>holdingsDefaults utility mirrors backend derivation; StepHoldingsSchema + WIZARD_SCHEMA_VERSION bumped to 2 in wizardSchema.js; appStore.js imports WIZARD_SCHEMA_VERSION and uses it for both the persist `version` and the in-memory default (no hardcoded 2 anywhere); migrate function DISCARDS v1 drafts when rehydrating at v2 (not a no-op); wizardSteps appends holdings AFTER preview; mapAnswersToPersona conditionally forwards holdings; StepHoldings wrapper component ready. Full frontend unit suite green.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Wire WizardContainer (DEBT-01 invalidateQueries + register StepHoldings) + Vitest + Playwright E2E</name>
  <read_first>
    - frontend/src/pages/Wizard/WizardContainer.jsx (lines 1-50 imports, lines 50-70 STEP_SCHEMAS + STEP_COMPONENTS maps, lines 107-119 commitMutation, lines 92-98 draft persist block using schemaVersion)
    - frontend/src/pages/Wizard/steps/WizardPreview.jsx (how handleCommit currently calls onCommit with mapAnswersToPersona output)
    - tests/wizard.spec.mjs (existing Playwright wizard spec — pattern for "complete wizard flow" test)
    - tests/dashboard.spec.mjs (existing dashboard spec — pattern for persona-selector assertions)
    - frontend/src/lib/hooks/useApi.js (usePersonas queryKey=['personas'] — THE key that must be invalidated)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md (§ Pattern 3 TanStack Query v5 Mutation + Invalidation, § Example 3 Vitest test for invalidateQueries, § Example 4+5 Playwright patterns)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md (§ DEBT-01 — queryClient cache invalidation)
  </read_first>
  <behavior>
    - WizardContainer imports `useQueryClient` from `@tanstack/react-query`, `mapAnswersToPersona`, `StepHoldings`, `StepHoldingsSchema`, AND `WIZARD_SCHEMA_VERSION`
    - commitMutation.onSuccess calls `queryClient.invalidateQueries({ queryKey: ['personas'] })` AFTER the existing `clearWizardDraft`, `setActivePersona`, and `setCreatedPersona` calls (maintains existing order — no side-effects before wizard state is reset)
    - STEP_COMPONENTS map includes `holdings: StepHoldings` and STEP_SCHEMAS map includes `holdings: StepHoldingsSchema`
    - Commit flow under the new design (BLOCKER 2): WizardPreview's primary button is "Next" (not "Create persona") and calls `onNext` (advance-only). StepHoldings' Next/Skip buttons are the commit trigger — they call `onCommit()` which fires `handleCommit(mapAnswersToPersona(answers))`. Commit body is built FRESH via the pure mapper; no intermediate stash on answers.
    - `answers` never contains any `__`-prefixed keys (no `__previewBody`, no `__previewCommitBody`). `delete body.x` does NOT appear in WizardContainer.jsx.
    - WizardPreview writes the edited name back to answers via `onAnswer('name', finalName)` before advancing; `mapAnswersToPersona` reads `answers.name` and prefers it over the derived default.
    - `setWizardDraft` in the persist useEffect passes `schemaVersion: WIZARD_SCHEMA_VERSION` (imported constant, not literal 2)
    - Vitest WizardContainer.test.jsx uses the pre-seeded-localStorage approach (INFO 7): seeds a complete wizard draft, clicks Resume draft, then advances via Next clicks to the holdings step and asserts (a) invalidateQueries fires, (b) commit body includes holdings when pre-seeded with them, (c) Skip on holdings step omits the holdings key AND no `__`-prefixed keys leak into the commit body.
    - Playwright tests/holdings.spec.mjs has 4 cases: (a) holdings step renders with pre-populated rows; (b) edit a row → commit → GET /api/personas/{id} shows holdings; (c) Skip → commit → GET /api/personas/{id} has NO holdings field; (d) DEBT-01 — after commit, the new persona name appears in the PersonaSelector dropdown in the hero without a page reload
    - Playwright tests/wizard.spec.mjs (Phase 8 spec) is UPDATED: every place that previously clicked "Create persona" to trigger persona-creation now clicks "Next" on the preview then "Skip" (or "Next" with defaults) on the holdings step, preserving the end-state assertions (WizardSuccess visible)
  </behavior>
  <action>
**Step A — Rewire commit flow WITHOUT mutation or internal stash (BLOCKER 2 fix)**

The checker flagged the previous approach (stash `__previewBody` on `answers`, then `delete body.__previewBody`) as violating CLAUDE.md immutability AND polluting the persisted Zustand state (partialize serializes answers to localStorage). Replacement design — strictly immutable, no internal stash:

**Contract under the new design:**
- **WizardPreview** stops being the commit point. Its primary button becomes plain `Next` (semantically: advance to the holdings step). The preview's edited persona name is written back to `answers` via `onAnswer('name', editedName)` — a normal answer key, NOT a stash. The `onCommit` prop is renamed / repurposed to `onNext` — no mutation-producing callback.
- **StepHoldings** is the commit point. Its Next / Skip buttons invoke `onCommit(mapAnswersToPersona(answers))` — the commit body is built FRESH from answers each click via the pure mapper. `mapAnswersToPersona` is the SINGLE source of truth for commit-body construction; it conditionally spreads `holdings: answers.holdings` when that key is a non-null array.
- **WizardContainer** holds `handleCommit` and wires it into StepHoldings. The preview branch calls `handleNext` (advance-only). NO `answers` key starts with `__` (the previous design's `__previewBody` stash is ELIMINATED). NO `delete body.x` anywhere.

Concrete WizardContainer.jsx edits:

1. **Imports (top of file):**

   ```javascript
   import { useMutation, useQueryClient } from '@tanstack/react-query';
   import { mapAnswersToPersona } from './lib/mapAnswersToPersona.js';
   import { StepHoldings } from './steps/StepHoldings.jsx';
   import {
     // existing schemas...
     StepHoldingsSchema,
     WIZARD_SCHEMA_VERSION,
   } from './lib/wizardSchema.js';
   ```

2. **STEP_SCHEMAS + STEP_COMPONENTS registration:**

   ```javascript
   const STEP_SCHEMAS = {
     // ... existing entries ...
     holdings: StepHoldingsSchema,
   };

   const STEP_COMPONENTS = {
     // ... existing entries ...
     holdings: StepHoldings,
   };
   ```

3. **Inside `WizardContainer()`, near the top:**

   ```javascript
   const queryClient = useQueryClient();
   ```

4. **commitMutation.onSuccess** — add the invalidation call (DEBT-01):

   ```javascript
   const commitMutation = useMutation({
     mutationFn: (body) =>
       apiFetch('/api/personas', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(body),
       }),
     onSuccess: (persona) => {
       clearWizardDraft();
       setActivePersona(persona.id);
       setCreatedPersona(persona);
       queryClient.invalidateQueries({ queryKey: ['personas'] });
     },
   });
   ```

5. **Draft-persist useEffect** — use the WIZARD_SCHEMA_VERSION constant (BLOCKER 1):

   ```javascript
   useEffect(() => {
     if (Object.keys(answers).length > 0) {
       setWizardDraft({ answers, schemaVersion: WIZARD_SCHEMA_VERSION });
     }
   }, [answers, setWizardDraft]);
   ```

6. **Render branches — clean commit-flow rewrite (no __previewBody stash):**

   ```jsx
   const isHoldingsStep = currentStep?.id === 'holdings';

   let content;
   if (isPreview) {
     // Preview just ADVANCES to holdings. No commit happens here.
     content = (
       <WizardPreview
         answers={answers}
         onAnswer={handleAnswer}
         onNext={handleNext}
         onBack={handleBack}
       />
     );
   } else if (isHoldingsStep) {
     // Holdings step is the commit point. Body is built fresh + immutably from answers.
     content = (
       <StepHoldings
         answers={answers}
         onAnswer={handleAnswer}
         onCommit={() => handleCommit(mapAnswersToPersona(answers))}
         onBack={handleBack}
         isFirstStep={isFirstStep}
         isSubmitting={commitMutation.isPending}
         submitError={commitMutation.error?.message || null}
       />
     );
   } else if (currentStep) {
     // existing generic step branch — unchanged
     const StepComponent = STEP_COMPONENTS[currentStep.id];
     content = StepComponent ? (
       <StepComponent
         answers={answers}
         onAnswer={handleAnswer}
         onNext={handleNext}
         onBack={handleBack}
         validationError={validationError}
         isFirstStep={isFirstStep}
       />
     ) : null;
   }
   ```

   Note: the StepHoldings component (introduced in Task 2 Step G) takes an `onCommit` prop, not an `onNext`. Its Next button calls `onCommit()`; its Skip button ALSO calls `onCommit()` (having first cleared `answers.holdings` via `onAnswer('holdings', undefined)`). The commit body is derived from fresh `answers` each time via `mapAnswersToPersona(answers)` — pure, immutable.

**Companion edits to WizardPreview.jsx (BLOCKER 2 — button label change + onCommit removal):**

7. Edit `frontend/src/pages/Wizard/steps/WizardPreview.jsx`:

   a. Remove the `isSubmitting`, `submitError`, `onCommit` props; add `onAnswer` + `onNext`.
   b. Replace `handleCommit` with a simpler `handleNext`:

      ```jsx
      function handleNext() {
        const finalName = editedName.trim() || derived.name;
        // Persist the edited name back into answers so mapAnswersToPersona picks it up
        // when StepHoldings later builds the commit body. No __previewBody stash.
        onAnswer('name', finalName);
        onNext();
      }
      ```
   c. Change the primary button:

      **Before** (Phase 8):
      ```jsx
      <Button
        variant="primary"
        onClick={handleCommit}
        disabled={isSubmitting || !editedName.trim()}
      >
        {isSubmitting ? 'Creating...' : 'Create persona'}
      </Button>
      ```

      **After** (Phase 10):
      ```jsx
      <Button
        variant="primary"
        onClick={handleNext}
        disabled={!editedName.trim()}
      >
        Next
      </Button>
      ```
   d. Remove the `{submitError && <p role="alert">…</p>}` block — error surfacing now lives in StepHoldings (since commit fires from there).

**Companion edits to mapAnswersToPersona.js (BLOCKER 2 — name passthrough + conditional holdings):**

8. Update `mapAnswersToPersona` so the preview's edited name (if present in answers) wins over the derived name, AND holdings are conditionally spread. Replace the existing function body with:

   ```javascript
   export function mapAnswersToPersona(answers) {
     const riskTolerance = deriveRiskTolerance(answers);
     const investorType = deriveInvestorType(answers);
     const capital = deriveCapital(answers);
     // Prefer an explicit edited name from the preview step; fall back to the derived default.
     const derivedName = deriveName({ goal: answers.goal, riskTolerance });
     const name = typeof answers.name === 'string' && answers.name.trim()
       ? answers.name.trim()
       : derivedName;
     return {
       name,
       capital,
       riskTolerance,
       investorType,
       ...(Array.isArray(answers.holdings) ? { holdings: answers.holdings } : {}),
     };
   }
   ```

   Note: this supersedes the simpler conditional-spread form from Task 2 Step E. Apply both edits in one pass (Task 2 Step E writes the initial conditional-spread form; Task 3 Step A here adds the name-preference layer on top).

**Companion edits to StepHoldings.jsx (BLOCKER 2 — commit semantics + error surfacing):**

9. Update StepHoldings.jsx props + handlers. Replace the signature from Task 2 Step G with:

   ```jsx
   export function StepHoldings({
     answers,
     onAnswer,
     onCommit,
     onBack,
     isFirstStep,
     isSubmitting = false,
     submitError = null,
   }) {
     // ... useState/useMemo for value + keys (same as Task 2 Step G) ...

     function handleSkip() {
       // Clear holdings answer so mapAnswersToPersona omits the key.
       onAnswer('holdings', undefined);
       onCommit();
     }

     function handleNext() {
       onCommit();
     }

     // Next is disabled if (a) in-flight commit, OR (b) rows present + invalid sum.
     const nextDisabled = isSubmitting || (value.length > 0 && !isWeightSumValid(value));

     return (
       <div className={styles.step}>
         <h2 className={styles.heading}>Customize your holdings</h2>
         <p className={styles.description}>
           Optional — we have suggested allocations based on your risk profile. Edit or skip to accept them.
         </p>
         <div className={styles.editorWrap}>
           <HoldingsEditor
             value={value}
             onChange={setValue}
             keys={keys}
             onKeysChange={setKeys}
             showValidation={true}
           />
         </div>
         {submitError && (
           <p role="alert" aria-live="polite" className={styles.inlineError}>
             Could not create persona. {submitError}
           </p>
         )}
         <div className={styles.buttonRow}>
           <div className={styles.leftGroup}>
             {!isFirstStep && (
               <Button variant="secondary" onClick={onBack} disabled={isSubmitting}>
                 Back
               </Button>
             )}
             <Button variant="secondary" onClick={handleSkip} disabled={isSubmitting}>
               Skip
             </Button>
           </div>
           <Button
             variant="primary"
             onClick={handleNext}
             disabled={nextDisabled}
             isLoading={isSubmitting}
           >
             Next
           </Button>
         </div>
       </div>
     );
   }
   ```

   Add a matching `.inlineError` CSS Modules class to `StepHoldings.module.css` (small red banner — mirror the existing `.inlineError` pattern from StepLayout.module.css if available, or use the same amber-red tokens).

**Why this design is checker-safe:**
- No `__`-prefixed keys on `answers` — no stash pollution.
- No `delete body.x` anywhere — immutability preserved.
- `mapAnswersToPersona(answers)` is called at commit time AND only at commit time — no pre-mapping stored in state.
- Phase 8 `tests/wizard.spec.mjs` needs ONE edit (see Step D below) to follow the new flow: click "Next" on preview → click "Skip" or "Next" on the holdings step. Both existing commit assertions continue to work.

**Step B — Vitest for DEBT-01 (pre-seeded draft approach — INFO 7 simplification)**

Previously this step offered two approaches and left the choice to the executor. Per checker INFO 7, we now adopt the pre-seeded-localStorage approach as the PRIMARY strategy — it is cleaner, faster, and avoids fragility from label-drift across 9 wizard steps.

2. Create `frontend/src/pages/Wizard/WizardContainer.test.jsx`:

```jsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WIZARD_SCHEMA_VERSION } from './lib/wizardSchema.js';

// Mock apiFetch to resolve POST /api/personas successfully
vi.mock('../../lib/apiClient.js', () => ({
  apiFetch: vi.fn(),
}));

import { apiFetch } from '../../lib/apiClient.js';
import { WizardContainer } from './WizardContainer.jsx';

function seedWizardDraft(answers) {
  // Hydrate Zustand-persisted wizard draft BEFORE the component mounts. The
  // Zustand persist middleware rehydrates synchronously on first store access,
  // so by the time WizardContainer renders its first step, the draft is loaded.
  const STORAGE_KEY = 'apds-app-v1';
  const payload = {
    state: {
      wizard: { draft: { answers, schemaVersion: WIZARD_SCHEMA_VERSION }, schemaVersion: WIZARD_SCHEMA_VERSION },
      persona: { activeId: null },
      ui: { theme: 'dark' },
    },
    version: WIZARD_SCHEMA_VERSION,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function renderWithClient(ui) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  return {
    client,
    invalidateSpy,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

// A complete, schema-valid answer map that positions the user at the holdings step.
const COMPLETE_ANSWERS = {
  age: '30-44',
  capital: 1_000_000,
  horizon: 'medium',
  downturn: 'hold',
  goal: 'wealth_building',
  investorType: 'retail',
  experience: 'some',
  name: 'Test Persona',  // set by WizardPreview handleNext
};

describe('WizardContainer — DEBT-01 cache invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('calls queryClient.invalidateQueries with queryKey ["personas"] after successful commit', async () => {
    apiFetch.mockResolvedValue({
      id: 'cp_test123',
      name: 'Test Persona',
      capital: 1_000_000,
      riskTolerance: 'moderate',
      investorType: 'retail',
    });
    seedWizardDraft(COMPLETE_ANSWERS);
    const { invalidateSpy } = renderWithClient(<WizardContainer />);
    const user = userEvent.setup();

    // The resume-draft modal opens on mount because a resumable draft exists.
    // Click "Resume draft" to populate answers + continue.
    await user.click(await screen.findByRole('button', { name: /resume draft/i }));

    // Navigate: the wizard currently renders whatever step is at index 0 of
    // the computed sequence. To land on the holdings step, fast-forward by
    // simulating "Next" clicks through each step. With every answer pre-filled,
    // each step's onNext → handleNext → validation passes → advance.
    // The step sequence is: age, capital, horizon, downturn, goal, investorType,
    // experience, preview, holdings (9 steps). We click Next 8 times total —
    // 7 for the question steps + 1 for preview → holdings.
    for (let i = 0; i < 8; i++) {
      await user.click(await screen.findByRole('button', { name: /^next$/i }));
    }

    // We are now on the holdings step. Default rows are valid (sum === 1.0).
    // Click the PRIMARY Next button (not the Skip secondary) to commit.
    await user.click(await screen.findByRole('button', { name: /^next$/i }));

    // Wait for mutation onSuccess + invalidation.
    await vi.waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });

    // Sanity: POST /api/personas was called.
    expect(apiFetch).toHaveBeenCalledWith('/api/personas', expect.objectContaining({
      method: 'POST',
    }));

    // Verify commit body shape (includes name + capital + riskTolerance + investorType + holdings)
    const postCall = apiFetch.mock.calls.find((c) => c[0] === '/api/personas');
    const body = JSON.parse(postCall[1].body);
    expect(body.name).toBe('Test Persona');
    expect(body.capital).toBe(1_000_000);
    expect(body.investorType).toBe('retail');
    // Holdings may or may not be present depending on whether StepHoldings
    // pre-populated from the deploy config. Either shape is acceptable here.
  });

  it('commit body contains holdings when wizard pre-populated them', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_abc', name: 'Test' });
    seedWizardDraft({ ...COMPLETE_ANSWERS, holdings: [{ ticker: 'SPY', weight: 1.0 }] });
    renderWithClient(<WizardContainer />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /resume draft/i }));
    for (let i = 0; i < 8; i++) {
      await user.click(await screen.findByRole('button', { name: /^next$/i }));
    }
    await user.click(await screen.findByRole('button', { name: /^next$/i }));

    await vi.waitFor(() => {
      const postCall = apiFetch.mock.calls.find((c) => c[0] === '/api/personas');
      expect(postCall).toBeDefined();
      const body = JSON.parse(postCall[1].body);
      expect(body.holdings).toEqual([{ ticker: 'SPY', weight: 1.0 }]);
    });
  });

  it('Skip button omits holdings from commit body (BLOCKER 2 — clean flow)', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_skip', name: 'Test' });
    seedWizardDraft({ ...COMPLETE_ANSWERS, holdings: [{ ticker: 'SPY', weight: 1.0 }] });
    renderWithClient(<WizardContainer />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /resume draft/i }));
    for (let i = 0; i < 8; i++) {
      await user.click(await screen.findByRole('button', { name: /^next$/i }));
    }
    // Click SKIP instead of NEXT on the holdings step.
    await user.click(await screen.findByRole('button', { name: /^skip$/i }));

    await vi.waitFor(() => {
      const postCall = apiFetch.mock.calls.find((c) => c[0] === '/api/personas');
      expect(postCall).toBeDefined();
      const body = JSON.parse(postCall[1].body);
      expect('holdings' in body).toBe(false);
      // NO __previewBody, NO __prefixed keys — strict anti-stash invariant.
      expect(Object.keys(body).some((k) => k.startsWith('__'))).toBe(false);
    });
  });
});
```

3. Run `cd frontend && npm test -- WizardContainer.test --run` — MUST PASS.

**Notes:**
- The pre-seeded-draft approach leverages the existing Zustand resume-draft flow; no need to click through each question manually.
- The loop of 8 Next-clicks works because every answer is pre-filled, so schema validation at every step passes.
- The third test explicitly guards against any `__`-prefixed stash leaking into the commit body — this is the BLOCKER 2 invariant.

**Step C — Playwright E2E tests/holdings.spec.mjs**

4. Create `tests/holdings.spec.mjs`:

```javascript
import { test, expect, request } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:5000';

/*
 * tests/holdings.spec.mjs — Wizard holdings step + DEBT-01 invalidation.
 *
 * Covers:
 *   (a) Holdings step renders with pre-populated rows after preview
 *   (b) Custom holdings persist on the created persona
 *   (c) Skip creates a persona WITHOUT a holdings field (server fallback chain)
 *   (d) DEBT-01 — new persona appears in hero selector WITHOUT page reload
 */

test.describe('Wizard holdings step', () => {
  async function driveThroughPreview(page) {
    await page.goto('/#/wizard');
    // Click through the 7 questions — use chip/button text queries that match
    // the existing wizard step labels.
    await page.getByRole('button', { name: /30[–-]44/ }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /\$1M/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /^medium$/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /^hold$/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /wealth/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /^retail$/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /^some$/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    // Preview step — click "Create persona" to advance to holdings
    await page.getByRole('button', { name: /create persona/i }).click();
    // Now on holdings step
    await expect(page.getByRole('heading', { name: /Customize your holdings/i })).toBeVisible();
  }

  test('(a) renders pre-populated rows for moderate risk profile', async ({ page }) => {
    await driveThroughPreview(page);
    // Moderate = SPY (0.60 after intl fold), TLT (0.30), GLD (0.05), CASH (0.05)
    await expect(page.getByLabel(/ticker for row 1/i)).toHaveValue(/SPY/i);
    const sumReadout = page.getByText(/weights sum to 1\.00/i);
    await expect(sumReadout).toBeVisible();
  });

  test('(b) custom holdings persist on created persona', async ({ page }) => {
    await driveThroughPreview(page);
    // Edit row 1 weight from 0.60 → 0.70 and row 2 from 0.30 → 0.20
    const row1Weight = page.getByLabel(/weight for row 1/i);
    await row1Weight.fill('0.70');
    const row2Weight = page.getByLabel(/weight for row 2/i);
    await row2Weight.fill('0.20');
    // Sum readout now 1.00 (0.70 + 0.20 + 0.05 + 0.05 = 1.00) — Next enabled
    await page.getByRole('button', { name: /^next$/i }).click();
    // Success state — wait for the success heading
    await expect(page.getByText(/persona created|success/i).first()).toBeVisible({ timeout: 10000 });

    // Verify via API — fetch the latest cp_* persona and check holdings
    const api = await request.newContext({ baseURL: BASE });
    const list = await api.get('/api/personas');
    const personas = await list.json();
    const mine = personas.filter((p) => String(p.id).startsWith('cp_')).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const latest = mine[0];
    expect(latest.holdings).toBeDefined();
    expect(Array.isArray(latest.holdings)).toBe(true);
    const spy = latest.holdings.find((h) => h.ticker === 'SPY');
    expect(spy.weight).toBeCloseTo(0.70, 2);
  });

  test('(c) Skip creates persona with no holdings field', async ({ page }) => {
    await driveThroughPreview(page);
    await page.getByRole('button', { name: /^skip$/i }).click();
    await expect(page.getByText(/persona created|success/i).first()).toBeVisible({ timeout: 10000 });
    const api = await request.newContext({ baseURL: BASE });
    const list = await api.get('/api/personas');
    const personas = await list.json();
    const mine = personas.filter((p) => String(p.id).startsWith('cp_')).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const latest = mine[0];
    expect(latest.holdings).toBeUndefined();
  });

  test('(d) DEBT-01 — new persona appears in hero selector WITHOUT page reload', async ({ page }) => {
    await driveThroughPreview(page);
    // Use the Next default (pre-populated rows)
    await page.getByRole('button', { name: /^next$/i }).click();
    // Wait for success state — success screen has a "View persona" / "Go to dashboard" button
    // Click through to dashboard (do NOT reload the page)
    await page.getByRole('button', { name: /dashboard|view|done/i }).first().click();
    // The PersonaSelector in the hero should now contain the new persona name.
    // Verify persona selector options contain a "My * Wealth Building Portfolio" entry.
    await expect(page.getByRole('button', { name: /My (Conservative|Moderate|Aggressive) Wealth Building Portfolio/i })).toBeVisible({ timeout: 5000 });
  });
});
```

5. Run: `npm run build --prefix frontend && npm start &` (start server in background), then `npx playwright test tests/holdings.spec.mjs --reporter=line`. If the server is already running on 5000, skip the build step. Ensure tests exit 0.

Note: If the wizard button labels differ slightly from the ones in this spec (e.g. investorType label is "Individual" not "Retail"), the executor MUST adjust the selectors to match the actual UI. Run the existing `tests/wizard.spec.mjs` once to confirm the label conventions and mirror them.

**Step D — Update Phase 8 `tests/wizard.spec.mjs` for the new commit flow (BLOCKER 2 — non-negotiable)**

The Phase 8 wizard spec was written against a flow where clicking "Create persona" on the preview triggered persona creation. Under the new design, that button is relabeled "Next" and clicking it advances to the holdings step — creation now happens when the user clicks Next or Skip on the holdings step. Any Phase 8 test that asserts persona-creation based on the preview button must be updated.

6. Audit `tests/wizard.spec.mjs` by running a grep FIRST:

   ```bash
   grep -n -E "(Create persona|onCommit|create.*success)" tests/wizard.spec.mjs
   ```

   Every line that:
   - clicks `getByRole('button', { name: /create persona/i })`, OR
   - asserts a success banner / `WizardSuccess` view IMMEDIATELY after the preview button click,

   must be updated to follow the new sequence:

   **OLD flow (Phase 8):**
   ```javascript
   // ... click through all 7 questions ...
   await page.getByRole('button', { name: /create persona/i }).click();
   await expect(page.getByText(/persona created|success/i)).toBeVisible();
   ```

   **NEW flow (Phase 10):**
   ```javascript
   // ... click through all 7 questions ...
   // Preview step: click Next (was "Create persona") — advances to holdings
   await page.getByRole('button', { name: /^next$/i }).click();
   // Holdings step: either Skip (server fallback) OR Next (with default rows)
   // For a minimal regression change, use Skip:
   await page.getByRole('button', { name: /^skip$/i }).click();
   await expect(page.getByText(/persona created|success/i)).toBeVisible();
   ```

   If Phase 8 had specific assertions about the preview button label `Create persona`, those assertions must be relaxed or updated to `Next`.

7. Make the minimal set of edits required to keep the Phase 8 spec green under the new flow. Do NOT rewrite tests that do not depend on the preview button — those continue to pass unchanged.

8. Re-run the full Playwright suite to confirm no regression:

   ```bash
   npx playwright test tests/wizard.spec.mjs --reporter=line
   ```

   MUST exit 0. If cases fail for reasons OTHER than the preview-button-label change, treat them as real regressions (do not band-aid).

   Commit the wizard-spec changes with their own commit message: `test(10-02): update wizard spec for BLOCKER 2 commit-flow rework`.
  </action>
  <verify>
    <automated>cd frontend && npm test -- --run && npm run build --prefix frontend && npx playwright test tests/holdings.spec.mjs tests/wizard.spec.mjs tests/dashboard.spec.mjs --reporter=line</automated>
  </verify>
  <acceptance_criteria>
    # DEBT-01 invalidation (unchanged)
    - grep `useQueryClient` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches at least twice (import + call site)
    - grep `invalidateQueries\(\s*\{\s*queryKey:\s*\[['"]personas['"]\]\s*\}\s*\)` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches exactly once (the DEBT-01 fix location)
    # Step registration (unchanged)
    - grep `holdings: StepHoldings` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches once (STEP_COMPONENTS registration)
    - grep `holdings: StepHoldingsSchema` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches once (STEP_SCHEMAS registration)
    # BLOCKER 1 — constant use (NOT literal 2)
    - grep `schemaVersion: WIZARD_SCHEMA_VERSION` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches at least once (the setWizardDraft call)
    - grep `schemaVersion: 2` in `frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches
    - grep `schemaVersion: 1` in `frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches
    - grep `import.*WIZARD_SCHEMA_VERSION` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches exactly once
    # BLOCKER 2 — no mutation, no stash (HARD gates)
    - grep `delete body\.` in `frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches
    - grep `__previewBody` in `frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches
    - grep `__previewBody` in `frontend/src/` returns ZERO matches (anti-stash invariant — nowhere in the codebase)
    - grep `__` in `frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches for any double-underscore-prefixed property access on `answers`
    - grep `mapAnswersToPersona(answers)` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches at least once (the StepHoldings onCommit call)
    # WizardPreview button label change (BLOCKER 2)
    - grep `Create persona` in `frontend/src/pages/Wizard/steps/WizardPreview.jsx` returns ZERO matches (button label replaced)
    - `frontend/src/pages/Wizard/steps/WizardPreview.jsx` primary Button text resolves to `Next` (verify by reading the file)
    - grep `onCommit` in `frontend/src/pages/Wizard/steps/WizardPreview.jsx` returns ZERO matches (prop removed)
    - grep `onNext` in `frontend/src/pages/Wizard/steps/WizardPreview.jsx` matches at least once
    # Phase 8 wizard spec updated (BLOCKER 2)
    - grep `Create persona` in `tests/wizard.spec.mjs` returns ZERO matches (all click-through flows updated)
    - grep `holdings` in `tests/wizard.spec.mjs` matches at least once (new commit-flow step covered)
    - git diff tests/wizard.spec.mjs shows AT LEAST one hunk (file was not left unchanged)
    # Test files exist + pass
    - `frontend/src/pages/Wizard/WizardContainer.test.jsx` exists and contains `vi.spyOn(` + `invalidateQueries`
    - `frontend/src/pages/Wizard/WizardContainer.test.jsx` contains at least 3 `it(` cases (invalidate, with-holdings, skip-without-holdings with `__`-prefix guard)
    - `tests/holdings.spec.mjs` exists with at least 4 `test(` cases
    - `cd frontend && npm test -- WizardContainer.test --run` exits 0 (DEBT-01 invalidation assertion passes)
    - `npx playwright test tests/holdings.spec.mjs --reporter=line` exits 0 (all 4 E2E cases pass)
    - `npx playwright test tests/wizard.spec.mjs --reporter=line` exits 0 (Phase 8 spec updated AND green)
    - `npx playwright test tests/dashboard.spec.mjs --reporter=line` still exits 0 (no regression in dashboard spec)
  </acceptance_criteria>
  <done>WizardContainer imports useQueryClient + WIZARD_SCHEMA_VERSION + mapAnswersToPersona, registers StepHoldings + StepHoldingsSchema, and invalidates ['personas'] query on commit success. setWizardDraft uses schemaVersion: WIZARD_SCHEMA_VERSION (not a literal). Commit flow is rewired cleanly (BLOCKER 2): WizardPreview's button is 'Next' and advances; StepHoldings' Next/Skip is the commit point via `handleCommit(mapAnswersToPersona(answers))` — no __previewBody stash, no delete body.x mutation. Phase 8 tests/wizard.spec.mjs is updated to follow the new flow. Vitest suite uses pre-seeded-draft approach (INFO 7) and asserts DEBT-01 invalidation + commit-body shape + no-stash invariant. Playwright holdings E2E asserts (a) pre-populated rows, (b) custom holdings persist, (c) Skip omits holdings, (d) new persona appears in hero without page reload. No regression in existing wizard or dashboard specs.</done>
</task>

</tasks>

<verification>
Phase-10-02 verification checklist:
1. `cd frontend && npm test -- --run` — ALL frontend unit tests pass (weightSum, HoldingsEditor, holdingsDefaults, wizardSchema, WizardContainer, plus all pre-existing Phase 8 tests)
2. `npx playwright test tests/holdings.spec.mjs --reporter=line` — all 4 holdings cases green
3. `npx playwright test tests/wizard.spec.mjs tests/dashboard.spec.mjs --reporter=line` — existing specs still green (no regression; wizard.spec.mjs UPDATED to follow new commit flow)
4. Manual smoke test script:
   a. Start the app, open /#/wizard, complete 7 questions + click "Next" in preview (button was "Create persona", now "Next")
   b. Verify holdings step appears with rows pre-populated for your computed risk tolerance
   c. Edit a weight so sum drifts away from 1.0 — Next button disables, readout turns amber
   d. Restore to 1.0 — Next re-enables, readout turns green
   e. Skip instead — verify the created persona has no holdings via API GET /api/personas
   f. Create a new persona → observe hero selector updates WITHOUT a reload
5. Grep invariants (run from repo root):
   - `grep -rn "version: 1" frontend/src/` matches ONLY non-persist-config lines (e.g. component code version strings)
   - `grep -n "crypto.randomUUID" frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` — matches (row-key stability is load-bearing)
   - `grep -n "invalidateQueries" frontend/src/pages/Wizard/WizardContainer.jsx` — matches once (DEBT-01)
   - `grep -n "WIZARD_SCHEMA_VERSION = 2" frontend/src/pages/Wizard/lib/wizardSchema.js` — matches once
   - **BLOCKER 1 hard gates:** `grep -rn "schemaVersion: 2" frontend/src/` returns ZERO matches; `grep -rn "schemaVersion: WIZARD_SCHEMA_VERSION" frontend/src/` matches at least 2 times; `grep -n "version: 2" frontend/src/store/appStore.js` returns ZERO matches; `grep -n "version: WIZARD_SCHEMA_VERSION" frontend/src/store/appStore.js` matches at least once
   - **BLOCKER 2 hard gates:** `grep -rn "__previewBody" frontend/src/` returns ZERO matches; `grep -n "delete body\." frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches; `grep -n "Create persona" frontend/src/pages/Wizard/steps/WizardPreview.jsx` returns ZERO matches; `grep -n "Create persona" tests/wizard.spec.mjs` returns ZERO matches
</verification>

<success_criteria>
- HoldingsEditor component consumable by wizard AND Settings modal (plan 10-03 downstream)
- Wizard gains holdings step AFTER preview; Next disabled when rows exist and sum is invalid; Skip removes the key
- WIZARD_SCHEMA_VERSION + Zustand persist version bumped atomically 1→2 via IMPORTED CONSTANT (never a hardcoded 2) with a REAL migrate that discards v1 drafts (BLOCKER 1)
- Commit flow is cleanly rewired (BLOCKER 2): WizardPreview advances to holdings; StepHoldings Next/Skip commits via `handleCommit(mapAnswersToPersona(answers))`; no `__previewBody` stash anywhere; no `delete body.*` mutation anywhere
- mapAnswersToPersona forwards answers.holdings when present, omits otherwise; ALSO prefers answers.name (set by preview) over the derived default
- WizardContainer.commitMutation.onSuccess fires `queryClient.invalidateQueries({queryKey:['personas']})` (DEBT-01)
- tests/wizard.spec.mjs is updated to the new flow (click "Next" on preview → "Skip" or "Next" on holdings) and remains green
- Playwright E2E tests/holdings.spec.mjs asserts PHLD-04 (pre-populated, persist, skip) + DEBT-01 (hero selector updates)
- No regression in existing Phase 8 dashboard spec
- All grep-verifiable acceptance criteria pass (BLOCKER 1 constant-use AND BLOCKER 2 no-stash invariants included)
</success_criteria>

<output>
After completion, create `.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-02-holdings-editor-wizard-step-debt-01-SUMMARY.md` with:
- Tasks executed (Task 1 + Task 2 + Task 3)
- Git commits (RED/GREEN cycles for each TDD task)
- Files touched and LOC delta
- Test counts: weightSum (N cases), HoldingsEditor (N cases), holdingsDefaults (N cases), WizardContainer (N cases), Playwright holdings.spec.mjs (4 cases)
- Mapping to PHLD-04 + DEBT-01 requirements
- Key decisions (e.g. component-owned vs caller-owned row keys — chose caller-owned per CONTEXT)
- Any deviations (e.g. userEvent-driven Vitest proved brittle → used localStorage-seeded draft approach)
</output>
