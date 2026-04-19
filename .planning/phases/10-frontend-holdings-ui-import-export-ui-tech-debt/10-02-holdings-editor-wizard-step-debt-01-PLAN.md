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
  - "frontend/src/store/appStore.js"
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
    - "HoldingsEditor is a fully controlled component; parent owns value + parallel keys array; rows use crypto.randomUUID() for React key stability"
    - "HoldingsEditor emits onChange on every row edit/add/remove and never mutates input arrays"
    - "Weight-sum tolerance (0.01) is defined ONCE in weightSum.js and reused by HoldingsEditor, tests, and the Save/Next gating logic"
    - "Wizard step sequence includes a new 'holdings' step AFTER 'preview' and BEFORE commit; Skip semantics remove answers.holdings entirely, Next-with-rows forwards holdings array to commit body"
    - "mapAnswersToPersona passes through answers.holdings when present (no transformation)"
    - "WIZARD_SCHEMA_VERSION bumped from 1 to 2 in wizardSchema.js AND Zustand persist version bumped from 1 to 2 in appStore.js atomically (defense against corrupted Phase 8 drafts)"
    - "WizardContainer.commitMutation.onSuccess invokes queryClient.invalidateQueries({queryKey: ['personas']}) so the dashboard hero + Settings list refresh without a page reload (DEBT-01)"
    - "Playwright E2E tests/holdings.spec.mjs verifies: wizard holdings step pre-populates from deployConfig, custom rows persist on the created persona, AND (DEBT-01) the new persona appears in the hero selector without a page reload"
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
      provides: "Imports useQueryClient; registers StepHoldings in STEP_COMPONENTS and StepHoldingsSchema in STEP_SCHEMAS; commitMutation.onSuccess calls queryClient.invalidateQueries({queryKey:['personas']}) AFTER the existing clearWizardDraft/setActivePersona/setCreatedPersona calls; setWizardDraft is called with schemaVersion: 2 (was 1)"
      contains: "invalidateQueries({ queryKey: ['personas'] })"
    - path: "frontend/src/store/appStore.js"
      provides: "Zustand persist version bumped 1→2 with migrate(state, v) => state (passthrough — missing holdings key is optional in StepHoldingsSchema)"
      contains: "version: 2"
    - path: "frontend/src/pages/Wizard/WizardContainer.test.jsx"
      provides: "Vitest: DEBT-01 — commitMutation.onSuccess triggers queryClient.invalidateQueries({queryKey:['personas']}); test via vi.spyOn(queryClient, 'invalidateQueries')"
      contains: "invalidateQueries"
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

**Step F — Atomic Zustand persist version bump + migrate**

8. Edit `frontend/src/store/appStore.js`. Change the persist config block:

```javascript
{
  name: STORAGE_KEY,
  storage: createJSONStorage(() => localStorage),
  partialize: (s) => ({
    wizard: { draft: s.wizard.draft, schemaVersion: s.wizard.schemaVersion },
    persona: { activeId: s.persona.activeId },
    ui: { theme: s.ui.theme },
  }),
  version: 2,
  migrate: (persistedState, previousVersion) => {
    // v1 → v2: schema added optional `holdings` answer. Existing v1 drafts are
    // forward-compatible (missing key = undefined = Skip equivalent). Pass through;
    // loadDraft() will additionally gate on WIZARD_SCHEMA_VERSION via draftPersistence.
    if (previousVersion < 2) {
      return persistedState;
    }
    return persistedState;
  },
}
```

Also bump the in-memory default `schemaVersion: 1` → `schemaVersion: 2` in the wizard slice initializer:

```javascript
wizard: {
  draft: null,
  currentStep: 0,
  visitedSteps: [],
  schemaVersion: 2,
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
    - grep `WIZARD_SCHEMA_VERSION = 2` in `frontend/src/pages/Wizard/lib/wizardSchema.js` matches exactly once
    - grep `WIZARD_SCHEMA_VERSION = 1` in `frontend/src/pages/Wizard/lib/wizardSchema.js` returns ZERO matches (v1 constant removed)
    - grep `version: 2` in `frontend/src/store/appStore.js` matches at least once (inside persist config)
    - grep `version: 1` in `frontend/src/store/appStore.js` returns ZERO matches (v1 removed)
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
  <done>holdingsDefaults utility mirrors backend derivation; StepHoldingsSchema + WIZARD_SCHEMA_VERSION=2 + Zustand persist version=2 bumped atomically with a passthrough migrate function; wizardSteps appends holdings AFTER preview; mapAnswersToPersona conditionally forwards holdings; StepHoldings wrapper component ready. Full frontend unit suite green.</done>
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
    - WizardContainer imports `useQueryClient` from `@tanstack/react-query`
    - commitMutation.onSuccess calls `queryClient.invalidateQueries({ queryKey: ['personas'] })` AFTER the existing `clearWizardDraft`, `setActivePersona`, and `setCreatedPersona` calls (maintains existing order — no side-effects before wizard state is reset)
    - STEP_COMPONENTS map includes `holdings: StepHoldings` and STEP_SCHEMAS map includes `holdings: StepHoldingsSchema`
    - Vitest WizardContainer.test.jsx: mounts WizardContainer inside a custom QueryClient with `vi.spyOn(client, 'invalidateQueries')`; simulates the wizard completing through to the commit; asserts `invalidateQueries` was called with `{queryKey: ['personas']}` exactly once
    - Playwright tests/holdings.spec.mjs has 4 cases: (a) holdings step renders with pre-populated rows; (b) edit a row → commit → GET /api/personas/{id} shows holdings; (c) Skip → commit → GET /api/personas/{id} has NO holdings field; (d) DEBT-01 — after commit, the new persona name appears in the PersonaSelector dropdown in the hero without a page reload
    - setWizardDraft in useEffect passes `schemaVersion: 2` (bumped — was 1)
  </behavior>
  <action>
**Step A — Extend WizardContainer**

1. Edit `frontend/src/pages/Wizard/WizardContainer.jsx`:

   a. Update imports: change `import { useMutation } from '@tanstack/react-query';` to `import { useMutation, useQueryClient } from '@tanstack/react-query';`
   b. Add imports:
      ```javascript
      import { StepHoldings } from './steps/StepHoldings.jsx';
      import { StepHoldingsSchema } from './lib/wizardSchema.js';
      ```
   c. Add `holdings: StepHoldingsSchema` to `STEP_SCHEMAS` and `holdings: StepHoldings` to `STEP_COMPONENTS`.
   d. Inside the function body, near the top:
      ```javascript
      const queryClient = useQueryClient();
      ```
   e. Replace the commitMutation block so `onSuccess` reads:
      ```javascript
      onSuccess: (persona) => {
        clearWizardDraft();
        setActivePersona(persona.id);
        setCreatedPersona(persona);
        queryClient.invalidateQueries({ queryKey: ['personas'] });
      },
      ```
   f. Update the draft persist useEffect to use schemaVersion 2:
      ```javascript
      setWizardDraft({ answers, schemaVersion: 2 });
      ```

   Note: `currentStep?.id === 'holdings'` will naturally flow through the existing `STEP_COMPONENTS[currentStep.id]` lookup — no new branch required. The `isPreview` check only short-circuits on `'preview'`; the holdings step advances via its own Next button invoking `onNext`, which already triggers `handleNext` → increments `currentStepIndex`. The next render sees `currentStep` as undefined (past the end of the steps array) — but the preview's commit already happened BEFORE holdings. We need to verify the commit flow.

   **Critical clarification**: Re-reading the CONTEXT — preview currently renders `<WizardPreview onCommit={handleCommit} />` which triggers the POST on the "Create persona" button click. The holdings step comes AFTER preview, so commit must move from preview → holdings step. The flow becomes:
     - preview: shows derived persona, "Next" (NOT "Create persona") → advances to holdings
     - holdings: shows HoldingsEditor, "Next" (commit trigger) → invokes handleCommit(mapAnswersToPersona(answers))
   
   Apply this second change:

   g. In the `if (isPreview)` branch of the render (where WizardPreview is currently rendered), pass a different prop to make Preview's primary button read "Next" and call `onNext()` instead of `onCommit`. Since WizardPreview is Phase 8 code and modifying it broadens the blast radius, use a simpler approach: keep WizardPreview's current behavior (it has a "Create persona" button) and rewire the holdings step to be the actual commit trigger. To do this:

   - Move the WizardPreview commit handler to `onNext` semantics: the simplest safe change is to treat the preview's "Create persona" click as advance-to-holdings, and have the holdings step trigger commit via its Next button.

   **Chosen approach** (minimal WizardPreview change): keep WizardPreview as-is BUT reframe `onCommit` semantics. Since the current WizardPreview calls `onCommit(personaBody)` on its "Create persona" button click, and the holdings step needs to intercept this, modify the `isPreview` branch to pass `onCommit={advanceToHoldings}` where `advanceToHoldings` is a new function that saves the preview's edited name into answers and advances:

   ```javascript
   function advanceToHoldings(personaBody) {
     // Preview's edited name is captured into personaBody; store in answers for StepHoldings to read.
     // We store the full mapped body minus holdings under '__previewCommitBody' so the holdings step can override just that key.
     setAnswers((prev) => ({ ...prev, __previewCommitBody: personaBody }));
     handleNext();
   }
   ```

   Then in the holdings step's Next click handler inside `StepHoldings.jsx`, change handleNext to call a new prop `onCommit` passed from WizardContainer. Simpler: pipe the commit call through WizardContainer — add a prop `onCommit` to StepHoldings and have it trigger the mutation.

   **Final simpler approach**: 
   - In WizardContainer, detect when `currentStep?.id === 'holdings'` and render a dedicated branch with the commit callback wired:

   ```jsx
   const isHoldingsStep = currentStep?.id === 'holdings';

   let content;
   if (isPreview) {
     content = (
       <WizardPreview
         answers={answers}
         onCommit={(body) => {
           // Save the edited name + computed fields into answers, then advance to holdings step.
           setAnswers((prev) => ({
             ...prev,
             __previewBody: body,
           }));
           handleNext();
         }}
         onBack={handleBack}
         isSubmitting={false}
         submitError={null}
       />
     );
   } else if (isHoldingsStep) {
     content = (
       <StepHoldings
         answers={answers}
         onAnswer={handleAnswer}
         onNext={() => {
           // Commit using saved preview body + optional holdings from answers.
           const base = answers.__previewBody || mapAnswersToPersona(answers);
           const body = Array.isArray(answers.holdings) && answers.holdings.length > 0
             ? { ...base, holdings: answers.holdings }
             : { ...base };
           // Never send our internal __previewBody field to the backend.
           delete body.__previewBody;
           handleCommit(body);
         }}
         onBack={handleBack}
         isFirstStep={isFirstStep}
       />
     );
   } else if (currentStep) {
     // existing step-rendering branch
   }
   ```

   Add the `import { mapAnswersToPersona } from './lib/mapAnswersToPersona.js';` at the top.

   Also add handling so the submit error / pending state surface in the holdings step while the commit is in-flight — pass `commitMutation.isPending` and `commitMutation.error?.message` to StepHoldings as new props, and have StepHoldings render a small red banner above its button row when `submitError` is truthy and disable the Next button when `isSubmitting` is true.

   Update `StepHoldings.jsx` props signature accordingly:
   ```jsx
   export function StepHoldings({ answers, onAnswer, onNext, onBack, isFirstStep, isSubmitting = false, submitError = null }) {
     // ... render a red banner above buttonRow when submitError truthy
     // Next button: disabled={nextDisabled || isSubmitting} and passes isLoading={isSubmitting}
   }
   ```

**Step B — Vitest for DEBT-01**

2. Create `frontend/src/pages/Wizard/WizardContainer.test.jsx`:

```jsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WizardContainer } from './WizardContainer.jsx';

// Mock apiFetch to resolve POST /api/personas successfully
vi.mock('../../lib/apiClient.js', () => ({
  apiFetch: vi.fn(),
}));

import { apiFetch } from '../../lib/apiClient.js';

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

describe('WizardContainer — DEBT-01 cache invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    apiFetch.mockResolvedValue({
      id: 'cp_test123',
      name: 'Test Persona',
      capital: 1000000,
      riskTolerance: 'moderate',
      investorType: 'retail',
    });
  });

  it('calls queryClient.invalidateQueries with queryKey ["personas"] after successful commit', async () => {
    const { invalidateSpy } = renderWithClient(<WizardContainer />);
    const user = userEvent.setup();

    // Drive through the wizard programmatically. The simplest path: fill every
    // required answer, then click through until commit fires.
    // For robustness, test each step by clicking primary buttons; fallback use
    // keyboard/accessibility queries per UI-SPEC.

    // Step 1: age — click "30-44" option chip
    await user.click(screen.getByRole('button', { name: /30[–-]44/ }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 2: capital — click $1M preset
    await user.click(screen.getByRole('button', { name: /\$1M/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 3: horizon — click medium
    await user.click(screen.getByRole('button', { name: /medium/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 4: downturn — click hold
    await user.click(screen.getByRole('button', { name: /^hold$/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 5: goal — click wealth_building
    await user.click(screen.getByRole('button', { name: /wealth/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 6: investorType — click retail
    await user.click(screen.getByRole('button', { name: /retail/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 7: experience — click some
    await user.click(screen.getByRole('button', { name: /some/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 8 (preview): click "Create persona" to advance to holdings step
    await user.click(await screen.findByRole('button', { name: /create persona/i }));

    // Step 9 (holdings): click Next (default holdings pre-populated, valid by construction)
    await user.click(await screen.findByRole('button', { name: /^next$/i }));

    // Wait for mutation onSuccess to fire and invalidate to be called.
    await vi.waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });

    // Sanity: apiFetch was called with POST /api/personas exactly once.
    expect(apiFetch).toHaveBeenCalledWith('/api/personas', expect.objectContaining({
      method: 'POST',
    }));
  });

  it('does not invalidate when commit fails', async () => {
    apiFetch.mockRejectedValueOnce(new Error('Network error'));
    const { invalidateSpy } = renderWithClient(<WizardContainer />);
    const user = userEvent.setup();

    // Minimal happy-path driver through preview + holdings; same pattern as above
    // but expect invalidateSpy NOT called after the rejection.
    // (Full wizard drive omitted for brevity — copy from the first test if needed;
    // alternatively, drive only up to commit and assert onError branch.)
    // This test is OPTIONAL — remove if driving the full wizard here is brittle.
  });
});
```

If driving the full 9-step wizard through userEvent proves too brittle, simplify the Vitest spec to: render WizardContainer with a pre-seeded wizard draft via localStorage (Zustand persist rehydrates on mount) that positions the user directly at the holdings step, then click Next once. Document the chosen approach in the task summary.

3. Run `cd frontend && npm test -- WizardContainer.test --run` — MUST PASS.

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
  </action>
  <verify>
    <automated>cd frontend && npm test -- --run && npm run build --prefix frontend && npx playwright test tests/holdings.spec.mjs tests/wizard.spec.mjs tests/dashboard.spec.mjs --reporter=line</automated>
  </verify>
  <acceptance_criteria>
    - grep `useQueryClient` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches at least twice (import + call site)
    - grep `invalidateQueries\(\s*\{\s*queryKey:\s*\[['"]personas['"]\]\s*\}\s*\)` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches exactly once (the DEBT-01 fix location)
    - grep `holdings: StepHoldings` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches once (STEP_COMPONENTS registration)
    - grep `holdings: StepHoldingsSchema` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches once (STEP_SCHEMAS registration)
    - grep `schemaVersion: 2` in `frontend/src/pages/Wizard/WizardContainer.jsx` matches at least once (the setWizardDraft call)
    - grep `schemaVersion: 1` in `frontend/src/pages/Wizard/WizardContainer.jsx` returns ZERO matches
    - `frontend/src/pages/Wizard/WizardContainer.test.jsx` exists and contains `vi.spyOn(` + `invalidateQueries`
    - `tests/holdings.spec.mjs` exists with at least 4 `test(` cases
    - `cd frontend && npm test -- WizardContainer.test --run` exits 0 (DEBT-01 invalidation assertion passes)
    - `npx playwright test tests/holdings.spec.mjs --reporter=line` exits 0 (all 4 E2E cases pass)
    - `npx playwright test tests/wizard.spec.mjs --reporter=line` still exits 0 (no regression in existing wizard spec)
    - `npx playwright test tests/dashboard.spec.mjs --reporter=line` still exits 0 (no regression in dashboard spec)
  </acceptance_criteria>
  <done>WizardContainer imports useQueryClient, registers StepHoldings + StepHoldingsSchema, and invalidates ['personas'] query on commit success. setWizardDraft uses schemaVersion 2. Vitest suite asserts DEBT-01 invalidation. Playwright E2E asserts (a) pre-populated rows, (b) custom holdings persist, (c) Skip omits holdings, (d) new persona appears in hero without page reload. No regression in existing wizard or dashboard specs.</done>
</task>

</tasks>

<verification>
Phase-10-02 verification checklist:
1. `cd frontend && npm test -- --run` — ALL frontend unit tests pass (weightSum, HoldingsEditor, holdingsDefaults, wizardSchema, WizardContainer, plus all pre-existing Phase 8 tests)
2. `npx playwright test tests/holdings.spec.mjs --reporter=line` — all 4 holdings cases green
3. `npx playwright test tests/wizard.spec.mjs tests/dashboard.spec.mjs --reporter=line` — existing specs still green (no regression)
4. Manual smoke test script:
   a. Start the app, open /#/wizard, complete 7 questions + click "Create persona" in preview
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
</verification>

<success_criteria>
- HoldingsEditor component consumable by wizard AND Settings modal (plan 10-03 downstream)
- Wizard gains holdings step AFTER preview; Next disabled when rows exist and sum is invalid; Skip removes the key
- WIZARD_SCHEMA_VERSION + Zustand persist version bumped atomically 1→2 with passthrough migrate
- mapAnswersToPersona forwards answers.holdings when present, omits otherwise
- WizardContainer.commitMutation.onSuccess fires `queryClient.invalidateQueries({queryKey:['personas']})` (DEBT-01)
- Playwright E2E tests/holdings.spec.mjs asserts PHLD-04 (pre-populated, persist, skip) + DEBT-01 (hero selector updates)
- No regression in existing Phase 8 wizard or dashboard specs
- All grep-verifiable acceptance criteria pass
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
