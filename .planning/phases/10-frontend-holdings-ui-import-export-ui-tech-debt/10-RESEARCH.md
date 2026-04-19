# Phase 10: Frontend — Holdings UI, Import/Export UI, Tech Debt - Research

**Researched:** 2026-04-19
**Domain:** React 19 + Vite 8 SPA — controlled form component, file download/upload, TanStack Query cache invalidation, component refactor
**Confidence:** HIGH

## Summary

Phase 10 is frontend-only work that extends a well-established Phase 8 foundation (React 19 + Vite 8 + TanStack Query v5 + Zustand + CSS Modules + Vitest/Playwright). Every decision is already locked in CONTEXT.md and UI-SPEC.md (6/6 dimensions passed); research role is to surface the load-bearing *technical* details that govern correct implementation — state-key stability for the HoldingsEditor rows, FileReader/Blob-download timing, Zustand `persist` versioning for a new `holdings` answer key, TanStack Query mutation-invalidation test patterns, and Playwright `setInputFiles` / `waitForEvent('download')` idioms.

No new third-party libraries are needed. The versions installed (React 19.2.5, TanStack Query 5.99.1, Zustand 5.0.12, Zod 3.25.76, Vite 8.0.8, Vitest 4.1.4) are current as of 2026-04-19 and stable. The entire phase can be built with existing components (`<Modal>`, `<Button>`, `<DisclaimerBanner>`), the existing `apiFetch` wrapper, and existing test infrastructure.

**Primary recommendation:** Build `<HoldingsEditor>` as a fully controlled component (parent owns `value: Array<{ticker, weight}>` plus a parallel `keys: string[]` array for stable React reconciliation across add/remove), centralize weight-sum validation in a pure utility so identical gating logic runs in Vitest + UI + E2E, and use the proven TanStack Query invalidation pattern (`useQueryClient()` + `onSuccess` → `queryClient.invalidateQueries({queryKey: ['personas']})`) already documented for v5.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Holdings UI — Shared Editor + Wizard Step (PHLD-04, PHLD-05)**
- Shared component: new `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` — reused in BOTH the wizard step AND the Settings Edit modal. Single source of truth for holdings-row rendering + weight-sum validation.
- Props: `{ value, onChange, tickerWhitelist?, showValidation }` (controlled).
- Row shape: `[ticker input][weight input][remove button]`. Ticker text, uppercased on blur, max 10 chars, required. Weight number `min=0 max=1 step=0.01`, required. Add-row button "+ Add holding" below last row. Empty-state: one blank row + caption "Leave empty to auto-generate from risk profile".
- Weight-sum validation: live readout below rows. Amber when out of tolerance, green when within. Disable Save/Next when `Math.abs(totalWeight - 1.0) > 0.01` AND `value.length > 0`. Empty array is valid (triggers server fallback chain). Tolerance matches server (0.01) exactly.
- Row cap: 20 (defense-in-depth). "+ Add holding" disabled at cap with tooltip.
- v2.1 does NOT constrain tickers (free-text).

**Wizard Holdings Step (PHLD-04)**
- Step ID `'holdings'`. Inserted AFTER `preview`, BEFORE commit.
- Step file: `frontend/src/pages/Wizard/steps/StepHoldings.jsx`. Thin wrapper around `<HoldingsEditor />` with Back/Skip/Next.
- Default pre-population from `holdingsFromDeployConfig(answers)` — frontend mirror of `src/services/holdingsDerivation.js`.
- Skip vs. Next-with-empty-rows distinct semantics: Skip removes `answers.holdings` key (fallback chain); Next-with-empty-rows commits `holdings: []` (also falls back). Next-with-populated-rows commits `holdings: [...]`.
- `computeStepSequence` in `wizardSteps.js` appends `holdings` after `preview`. Always present in v2.1.
- `StepHoldingsSchema = z.array(z.object({ ticker: z.string().min(1).max(10), weight: z.number().min(0).max(1) })).optional()`.
- `mapAnswersToPersona` extension: pass through `answers.holdings` when present.
- Helper: `frontend/src/pages/Wizard/lib/holdingsDefaults.js` — mirrors backend derivation.

**Settings Panel — Holdings Display + Edit Modal (PHLD-05)**
- For custom personas (`cp_*`): show read-only holdings string (max 4 entries inline, `+N more` for 5+), `Holdings: auto — derived from risk profile.` when no holdings, plus `[ Edit holdings ]` button.
- Preset personas: NO Edit holdings button (backend returns 403 `PRESET_IMMUTABLE`).
- Edit modal body: `<HoldingsEditor value={persona.holdings ?? []} showValidation />`. Title "Edit holdings: {persona.name}". Footer: **Discard changes** + **Save holdings**.
- Save behavior: empty array → `PUT /api/personas/:id` body `{holdings: null}` (clears field). Non-empty with valid sum → `{holdings: value}`. On 200 → close modal + `queryClient.invalidateQueries({queryKey: ['personas']})`. On 4xx/5xx → red banner at top of modal, modal stays open.
- Modal wiring (state/mutation) lives in `SettingsTab.jsx`, NOT in HoldingsEditor.
- Modal widens to `max-width: 560px` for Edit holdings via new `size="wide"` prop on `<Modal>`.

**Import/Export UI (PIO-05)**
- New "Persona Portability" section in SettingsTab, ABOVE the existing Personas list. Two buttons side-by-side: **[ Export personas ]** (left, secondary) and **[ Import personas ]** (right, secondary).
- Export button: disabled when no custom personas with tooltip "No custom personas to export".
- Export flow: `GET /api/personas/export` → `response.blob()` → parse `Content-Disposition` header filename via regex `/filename="([^"]+)"/` (fallback `apds-personas-${date}.json`) → `URL.createObjectURL(blob)` → invisible `<a>` click → remove → `URL.revokeObjectURL(url)` after `setTimeout 50ms`.
- Import button: hidden `<input type="file" accept=".json,application/json">` triggered via ref.
- Import flow: `FileReader.readAsText(file)` → try/catch `JSON.parse` → `POST /api/personas/import` with parsed object → read `{imported, skipped, errors}` → open result modal → `queryClient.invalidateQueries({queryKey: ['personas']})`.
- Reset file input value after import: `inputRef.current.value = ''` (same-file re-selection).
- Network error handled as single-error-row case in result modal.

**Result Modal**
- Reuses `<Modal>`. Title "Import result".
- Summary: `Imported: N · Skipped: M` (middot U+00B7).
- Errors: `<details>` native disclosure — scrollable `<ul>` with `{index, name, reason}` rows. Max-height 280px with overflow.
- Success case (`errors.length === 0`): `✓ All N personas imported successfully.`
- Footer: single `Done` button.

**DEBT-01 — queryClient cache invalidation**
- Target: `frontend/src/pages/Wizard/WizardContainer.jsx` commitMutation.onSuccess (current line 114-118).
- Fix: `const queryClient = useQueryClient()`; then in `onSuccess`, add `queryClient.invalidateQueries({ queryKey: ['personas'] })` AFTER existing calls (`clearWizardDraft`, `setActivePersona`, `setCreatedPersona`).
- Integration test: Playwright `tests/dashboard.spec.mjs` extension asserts new persona appears in hero selector without page reload.

**DEBT-03 — Disclaimer DRY**
- Add `variant="footer"` branch to `<DisclaimerBanner>` rendering exact string `Not investment advice. Consult a licensed financial advisor.` as `<p className={styles.footer}>`.
- Refactor `Footer.jsx` to use `<DisclaimerBanner variant="footer" />`. Delete `FOOTER_COPY` constant.
- DO NOT modify existing `compact` (`Not investment advice.`) or `full` variants — those are locked by Phase 8 tests (signal cards, News tab, VersionBanner).
- Tests: Vitest asserts exact copy of footer variant; Playwright `tests/dashboard.spec.mjs` regression asserts footer text unchanged.
- New `.footer` CSS class in `DisclaimerBanner.module.css`: `font-size: 12px; color: var(--text-muted); margin: 0;` — matches current `Footer.module.css .footer p` byte-for-byte.

**Design System & Styling**
- CSS Modules (Phase 8 pattern). No new tokens.
- Button variants: `primary` for Save/Import/Export primary, `secondary` for Cancel/Skip, `secondary` for "+ Add holding".
- Destructive color only on remove-row icon hover/focus; neutral `--text-muted` at rest.
- Validation states: amber `--stress-elevated` for out-of-tolerance, green `--stress-calm` when valid, muted `--text-muted` when empty.

**Testing Strategy**
- Vitest unit: `HoldingsEditor.test.jsx`, `holdingsDefaults.test.js`, `WizardContainer.test.jsx` (invalidateQueries assertion), `DisclaimerBanner.test.jsx` (footer variant).
- Playwright E2E: new `tests/holdings.spec.mjs` (wizard + Settings Edit), new `tests/importExport.spec.mjs` (Export download + Import file upload + result modal + list refresh), extend `tests/dashboard.spec.mjs` (DEBT-01 cache invalidation test + footer regression), existing `tests/e2e.spec.mjs` regression gate.

### Claude's Discretion

- Exact layout of holdings rows — use CSS grid for alignment.
- Input validation messaging wording — iterate per UI-SPEC copy contract.
- Modal width for HoldingsEditor — 560px `size="wide"` prop per UI-SPEC.
- Ticker input normalization on blur (uppercase + trim).
- Order of Import/Export buttons — Export left, Import right.
- Import result modal dismiss UX — allow click-outside + explicit Done.
- Cap HoldingsEditor rows at 20.
- Settings Export button disabled with tooltip when 0 custom personas exist.

### Deferred Ideas (OUT OF SCOPE)

- Ticker autocomplete (v2.2+).
- Drag-and-drop import file.
- CSV/YAML export formats.
- Per-persona holdings history (undo/versioning).
- Compare-personas holdings overlay.
- Mobile-responsive holdings editor.
- Replacing `holdingsFromDeployConfig` duplication with a shared package (v2.2+).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PHLD-04 | Wizard preview offers an optional "Customize holdings" step before commit — user can edit ticker+weight allocations or accept default deployConfig-derived holdings | HoldingsEditor component architecture (§1), Wizard step extension (§2), Zustand persist version bump (§3), Zod schema extension (§4) |
| PHLD-05 | Persona Settings panel shows current holdings; Edit button opens HoldingsEditor modal | Settings Edit modal state machine (§5), `<Modal>` size prop extension (§6), optimistic-vs-invalidation pattern (§5) |
| PIO-05 | Settings tab adds "Export personas" + "Import personas" buttons; export downloads the file; import opens file picker → uploads → shows result modal | Export download pattern (§7), Import file handling (§8), Content-Disposition parsing (§7), FileReader error handling (§8) |
| DEBT-01 | WizardContainer.commitMutation.onSuccess calls `queryClient.invalidateQueries({queryKey:['personas']})` — newly created persona appears in dashboard immediately without page refresh | DEBT-01 integration (§9), test pattern for invalidateQueries assertion (§12) |
| DEBT-03 | Footer.jsx renders `<DisclaimerBanner variant="footer" />` instead of inline copy; single source of truth for disclaimer text | DEBT-03 refactor (§10), preserving existing variant behavior (§10) |

Note on DEBT-03: REQUIREMENTS.md line 38 says "variant='compact'", but CONTEXT.md + UI-SPEC.md both lock a NEW `footer` variant (not reuse of `compact`) because `compact` renders a shorter string used by signal cards + VersionBanner. The locked decision overrides the REQUIREMENTS.md wording — planner should follow the locked decision.

</phase_requirements>

## Project Constraints (from CLAUDE.md)

- **Tech stack locked:** Node.js/Express + ES modules. No TypeScript migration. Phase 10 is frontend-only — no backend changes. All backend Phase 9 endpoints (`/api/personas/export`, `/api/personas/import`, `PUT /api/personas/:id` with optional `holdings`) treated as stable contract.
- **Frontend tech:** React 19 + Vite 8 + CSS Modules + TanStack Query v5 + Zustand + Zod + Vitest + Playwright (all installed; see frontend/package.json).
- **Code style:** 2-space indent, ES modules, `.jsx` for components, `.js` for pure logic, `.test.jsx`/`.test.js` for unit tests, `.spec.mjs` for Playwright. Immutable updates (spread operator, never `.push`). Optional chaining `?.` and nullish `??`. Try-catch on async. `console.error` / `console.warn` only (no `console.log` in production paths).
- **Naming:** camelCase functions/variables, UPPER_SNAKE_CASE constants, PascalCase components, camelCase file names for modules (already Phase 8 convention — `Button.jsx`, `Modal.jsx`, etc.).
- **Testing:** TDD (Vitest first, then implement, then verify coverage — target ≥80%). Use RTL queries, `userEvent` over `fireEvent`, `getByRole` preferred.
- **GSD Workflow:** All file changes via GSD commands. This RESEARCH feeds the planner; planner creates PLAN.md files; executor executes via `/gsd:execute-phase`.
- **Security:** No hardcoded secrets. Input validation at boundaries (Zod schemas extended). React 19 JSX escaping prevents XSS on controlled inputs (already enforced P-WZ-3 in Phase 8).

## Standard Stack

### Core (already installed, verified via `npm view` on 2026-04-19)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react | 19.2.5 | UI library | Already used in Phase 8 |
| react-dom | 19.2.5 | DOM renderer | Pairs with React 19 |
| @tanstack/react-query | 5.99.1 | Server state + cache | Phase 8 pattern; `useMutation` + `useQueryClient` + `invalidateQueries` documented |
| zustand | 5.0.12 | Client state (Zustand store) | Phase 8 pattern; persist middleware with versioned migration |
| zod | 3.25.76 | Schema validation | Phase 8 + Phase 9 pattern; `z.array(z.object({...})).optional()` for StepHoldingsSchema |
| vitest | 4.1.4 | Unit test runner | Phase 8 pattern; `vi.fn()`, `vi.useFakeTimers()`, `vi.spyOn()` |
| @testing-library/react | 16.3.2 | Component testing | Phase 8 pattern; `render`, `screen`, `getByRole` |
| @testing-library/jest-dom | 6.9.1 | DOM assertions | Phase 8 pattern; `toBeInTheDocument`, `toHaveAttribute` |
| @playwright/test | latest | E2E test runner | Already in project; `setInputFiles`, `waitForEvent('download')` |

### Supporting (already installed)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vite | 8.0.8 | Build/dev server | Already configured; Phase 10 adds no new config |
| @vitejs/plugin-react | 6.0.1 | React JSX transform | Already configured; NOTE: `.test.jsx` required (Oxc parser disables JSX in `.js`) |
| jsdom | 24.1.1 | Test environment | Provides `localStorage`, `fetch`, `FileReader`, `URL` in Vitest |

### Alternatives Considered (and rejected)

| Instead of | Could Use | Tradeoff — Why We Don't Use |
|------------|-----------|------------------------------|
| Custom HoldingsEditor | react-hook-form v7 (already in package.json as dep) | CONTEXT.md already locks controlled component via `value`/`onChange` props. RHF adds form-lifecycle complexity (`useFieldArray`, `register`, `watch`) when a simple controlled array is sufficient and matches Phase 8 patterns. RHF is useful for large cross-field validation; this editor needs only weight-sum computation. |
| `content-disposition` npm package | regex `/filename="([^"]+)"/` | Backend sends the filename in ASCII-only format `filename="apds-personas-YYYY-MM-DD.json"` (verified in `src/routes/personasImportExport.js:41`) — no RFC 5987 `filename*=UTF-8''...` encoding needed. A 3KB dep is overkill. |
| Custom blob library | Native `URL.createObjectURL` + `<a>` click | Standard SPA download pattern. Works in all supported browsers. No library needed. |
| Mantine / React Aria NumberInput | Native `<input type="number">` with blur normalization | Phase 8 convention is lean inline components. A full NumberInput dep (~40KB) is overkill for 2 fields × 20 rows. Native input handles `min`/`max`/`step`/`inputMode="decimal"` adequately. |
| nanoid/uuid for row keys | `crypto.randomUUID()` (available in all modern browsers + jsdom 24+) | Zero deps, `crypto.randomUUID()` is a Web API available in all browsers since 2023 and in Node 19+/jsdom 22+. One-liner for stable keys on add. |

**No new dependencies required for Phase 10.** All work uses existing deps.

**Version verification:** All versions above confirmed current via `npm view [pkg] version` on 2026-04-19. package.json lockfile aligns.

## Architecture Patterns

### Recommended Directory Structure

```
frontend/src/
├── components/
│   ├── HoldingsEditor/          # NEW
│   │   ├── HoldingsEditor.jsx
│   │   ├── HoldingsEditor.module.css
│   │   └── HoldingsEditor.test.jsx
│   ├── DisclaimerBanner/        # EXTEND — add `footer` variant
│   │   ├── DisclaimerBanner.jsx
│   │   ├── DisclaimerBanner.module.css
│   │   └── DisclaimerBanner.test.jsx  # NEW
│   └── Modal/                   # EXTEND — add `size="wide"` prop
│       ├── Modal.jsx
│       └── Modal.module.css
├── icons/
│   └── index.jsx                # EXTEND — add IconX
├── pages/
│   ├── Dashboard/
│   │   ├── Footer.jsx           # REFACTOR — use DisclaimerBanner
│   │   ├── Footer.module.css    # SIMPLIFY — drop `.footer p`
│   │   └── tabs/
│   │       ├── SettingsTab.jsx  # EXTEND — Persona Portability + Edit modal + holdings display
│   │       └── SettingsTab.module.css  # NEW (or extend Tabs.module.css)
│   └── Wizard/
│       ├── WizardContainer.jsx  # EXTEND — useQueryClient + StepHoldings + invalidateQueries
│       ├── WizardContainer.test.jsx   # NEW
│       ├── steps/
│       │   ├── StepHoldings.jsx # NEW
│       │   └── StepHoldings.module.css  # NEW (or inline via StepLayout)
│       └── lib/
│           ├── wizardSteps.js   # EXTEND — append `holdings`
│           ├── wizardSchema.js  # EXTEND — StepHoldingsSchema + WIZARD_SCHEMA_VERSION bump
│           ├── mapAnswersToPersona.js  # EXTEND — pass through holdings
│           ├── holdingsDefaults.js     # NEW — holdingsFromDeployConfig
│           └── holdingsDefaults.test.js  # NEW
```

### Pattern 1: Controlled Component with Parallel Key Array

**What:** HoldingsEditor is fully controlled — parent owns the `value: Array<{ticker, weight}>`. For React reconciliation stability across row add/remove, the parent also owns a **parallel `keys: string[]` array** generated via `crypto.randomUUID()` when a row is added. This is the single biggest correctness gotcha (see Pitfalls).

**When to use:** Any editable list where rows can be added/removed/reordered AND inputs within rows preserve focus/uncontrolled-child state.

**Example pattern:**
```jsx
// Source: React 19 docs — keys must be stable across renders for dynamic lists
// https://react.dev/learn/rendering-lists#where-to-get-your-key

// Parent state (e.g., SettingsTab.jsx Edit modal wiring OR StepHoldings.jsx)
const [value, setValue] = useState(initialHoldings);
const [keys, setKeys] = useState(() =>
  initialHoldings.map(() => crypto.randomUUID())
);

function addRow() {
  setValue((prev) => [...prev, { ticker: '', weight: 0 }]);
  setKeys((prev) => [...prev, crypto.randomUUID()]);
}
function removeRow(idx) {
  setValue((prev) => [...prev.slice(0, idx), ...prev.slice(idx + 1)]);
  setKeys((prev) => [...prev.slice(0, idx), ...prev.slice(idx + 1)]);
}
function updateRow(idx, patch) {
  setValue((prev) => [
    ...prev.slice(0, idx),
    { ...prev[idx], ...patch },
    ...prev.slice(idx + 1),
  ]);
  // keys array unchanged — row's identity preserved
}

// In render:
{value.map((row, idx) => (
  <HoldingRow key={keys[idx]} row={row} idx={idx} onUpdate={updateRow} onRemove={removeRow} />
))}
```

**DO NOT** use `idx` as React key — removing row 0 would cause row 1's input to be reused with row 2's data, blurring focus and breaking controlled semantics.

**DO NOT** use `ticker` as key — it's empty string on new rows (collision) and user-editable (changes during session).

### Pattern 2: Weight-Sum Computation (memoized, pure)

**What:** Centralize the weight-sum check in a pure utility so UI, tests, and schema share identical logic.

```jsx
// frontend/src/components/HoldingsEditor/weightSum.js
export const WEIGHT_SUM_TOLERANCE = 0.01;

export function computeWeightSum(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return 0;
  return holdings.reduce((sum, h) => sum + (Number(h.weight) || 0), 0);
}

export function isWeightSumValid(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return true; // empty = valid (fallback)
  return Math.abs(computeWeightSum(holdings) - 1.0) <= WEIGHT_SUM_TOLERANCE;
}

// In HoldingsEditor.jsx:
import { useMemo } from 'react';
import { computeWeightSum, isWeightSumValid } from './weightSum.js';

const total = useMemo(() => computeWeightSum(value), [value]);
const valid = useMemo(() => isWeightSumValid(value), [value]);
```

**Why `useMemo`:** weight sum is recomputed on every keystroke; without memoization the readout + disabled-state computation runs inline. Low-cost computation (20 rows max), so `useMemo` is mostly a signaling choice — the bigger win is that memoized value passes referentially to the parent's "Next disabled?" prop.

**Tolerance constant (0.01):** EXACTLY matches server-side `Math.abs(totalWeight - 1.0) > 0.01` in `src/schemas/holdingSchema.js` (verified via Phase 9 tests). This prevents the trap of client-side 0.001 tolerance passing UI gating but failing server validation with 422.

### Pattern 3: TanStack Query v5 Mutation + Invalidation

**What:** When a mutation succeeds, invalidate the parent query so UI reflects the new data without a page reload.

**Verified pattern** (from TanStack Query v5 official docs):
```jsx
import { useMutation, useQueryClient } from '@tanstack/react-query';

function WizardContainer() {
  const queryClient = useQueryClient();

  const commitMutation = useMutation({
    mutationFn: (body) =>
      apiFetch('/api/personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: (persona) => {
      // existing work
      clearWizardDraft();
      setActivePersona(persona.id);
      setCreatedPersona(persona);
      // NEW for DEBT-01:
      queryClient.invalidateQueries({ queryKey: ['personas'] });
    },
  });
  // ...
}
```

**Invalidation semantics (v5):** `invalidateQueries({queryKey: ['personas']})` marks ALL queries with that key as stale AND triggers an immediate refetch for any mount that currently observes the query. Since `usePersonas()` (in `frontend/src/lib/hooks/useApi.js:35-41`) uses `queryKey: ['personas']` with `staleTime: 10 * 60_000`, invalidation forces an immediate refetch despite the 10-min stale window — exactly what DEBT-01 requires.

### Pattern 4: Blob Download with Cleanup Timing

**What:** Standard SPA pattern for forcing a file download from a fetch response.

```jsx
async function handleExport() {
  try {
    const response = await fetch('/api/personas/export', {
      headers: { 'Accept': 'application/json' },
    });
    if (!response.ok) throw new Error(`Export failed: ${response.status}`);

    // Parse filename from Content-Disposition; fallback to date-suffixed default.
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `apds-personas-${new Date().toISOString().slice(0, 10)}.json`;

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // 50ms delay before revoke — lets the browser complete the download
    // initiation before invalidating the blob URL.
    setTimeout(() => URL.revokeObjectURL(url), 50);
  } catch (err) {
    console.error('Export failed:', err);
    // Surface via toast or inline error per UI-SPEC copywriting contract
  }
}
```

**Source:** MDN — URL.createObjectURL / revokeObjectURL. Firefox has a documented memory-leak quirk when revoking too early on downloads (Bugzilla 939510) — 50ms is the established safe delay.

### Pattern 5: FileReader Promise Wrapper

**What:** Promisified FileReader with error handling.

```jsx
function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsText(file);
  });
}

async function handleImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const text = await readFileAsText(file);
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      setResultModal({
        open: true,
        summary: { imported: 0, skipped: 0, errors: [{ index: 0, name: null, reason: 'File is not valid JSON.' }] },
      });
      return;
    }
    const summary = await apiFetch('/api/personas/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed),
    });
    setResultModal({ open: true, summary });
    queryClient.invalidateQueries({ queryKey: ['personas'] });
  } catch (err) {
    setResultModal({
      open: true,
      summary: { imported: 0, skipped: 0, errors: [{ index: 0, name: null, reason: `Network error: ${err.message}` }] },
    });
  } finally {
    // Reset so same-file re-upload triggers change event
    event.target.value = '';
  }
}
```

**Source:** MDN — FileReader.readAsText.

### Anti-Patterns to Avoid

- **Using row index as React `key`:** breaks focus on add/remove (see Pitfall 1).
- **Storing row keys inside row objects:** mutates `value` (immutability rule); parallel `keys` array is cleaner.
- **Uncontrolled inputs with defaultValue:** lets browser manage state — breaks blur-normalize and weight-sum recomputation.
- **`Array.reduce` on weight sum without `useMemo`:** not a perf bug here (20 rows) but passes new reference to parent on every render — breaks downstream memoization.
- **`window.confirm()` for "discard changes":** CONTEXT.md locks "Discard changes" as a Button label in modal footer, not a browser dialog.
- **Mixing `fetch` and `apiFetch`:** use `apiFetch` wrapper for everything except Export (which needs raw `Response` access for `blob()` and `Content-Disposition` header — `apiFetch` always parses to JSON and only exposes parsed body, not response object or headers).
- **Returning `{holdings: undefined}` vs. `{holdings: null}`:** CONTEXT.md § Save behavior locks null for clearing. `undefined` would drop the key and preserve existing holdings due to Zod `.optional()` semantics. Use `null` to trigger nullable-schema clearing on backend.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Row-key generation | counter / `Date.now()` / index | `crypto.randomUUID()` | Native Web API (browsers since 2023, jsdom 22+), zero deps, cryptographically unique, stable across rerenders. |
| Weight-sum tolerance check | Ad-hoc `abs(sum - 1)` in multiple places | Shared `isWeightSumValid()` utility + single `WEIGHT_SUM_TOLERANCE = 0.01` constant | DRY. Tests + UI + Edit modal all reference same logic; drift between them is the #1 bug source. |
| Content-Disposition parsing | String-split / multi-regex / RFC 5987 full parse | Simple regex `/filename="([^"]+)"/` | Backend filename is ASCII-only (verified). Full RFC 6266 parse (the `content-disposition` npm pkg) is overkill. |
| Blob download plumbing | iframe hack / data URL | `URL.createObjectURL` + `<a download>` | Standard since Firefox 7 / Chrome 8. Works in all targets. Single pattern. |
| File upload JSON read | XMLHttpRequest / multipart/form-data | `FileReader.readAsText` + `JSON.parse` + `fetch` with JSON body | Backend expects JSON body on `/api/personas/import`, not multipart. Simpler on both sides. |
| TanStack Query test pattern for mutation | Testing the actual HTTP roundtrip | Mock `apiFetch` / wrap in `QueryClientProvider` with fresh `QueryClient` + spy on `invalidateQueries` | TanStack Query docs GitHub discussion #4391 shows the `queryClient.invalidateQueries = vi.fn()` spy pattern works for asserting invalidation call without HTTP. |
| Playwright file upload | Writing temp files to disk | `FileChooser.setFiles({ name, mimeType, buffer })` or `input.setInputFiles({ ... })` | In-memory buffer — no fixture file maintenance. Official Playwright API. |
| Playwright download capture | Scraping network traffic | `const downloadPromise = page.waitForEvent('download'); await click; const download = await downloadPromise` | Official Playwright Download API. Gives `download.suggestedFilename()` for assertion. |
| Zustand migrate for `holdings` key | Custom storage rewriter | `persist({version: 2, migrate})` in appStore.js | Zustand persist middleware has first-class versioned migration: on version mismatch, `migrate(persistedState, previousVersion)` returns the new shape. |

**Key insight:** This phase has no "complex" primitive to build. Every problem has an established zero-dep pattern. Complexity lives entirely in state orchestration (Edit modal ↔ HoldingsEditor ↔ TanStack Query ↔ Backend nullable schema), which is why Pattern 1 (controlled-component-with-parallel-keys) is load-bearing.

## Runtime State Inventory

> Phase 10 is frontend-only feature work, not a rename or migration. However, the Zustand persist schema and localStorage state WILL evolve, which is a form of runtime state that must be handled.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Zustand persist key `apds-app-v1` in localStorage, `state.wizard.draft` now may contain `answers.holdings` array. Existing Phase 8 drafts have no `holdings` key — backward-compatible (missing key = undefined = same as Skip). | Code edit: increment `WIZARD_SCHEMA_VERSION` in `wizardSchema.js` from 1 → 2 AND update Zustand persist `version` from 1 → 2 AND provide `migrate(persistedState, v)` that drops `holdings` answer for v < 2 drafts (defense-in-depth; the key just needs to not choke `StepHoldingsSchema.optional()` if a stale draft shape arrives). |
| Live service config | None — Phase 10 modifies no external service config. Backend routes (`/api/personas/export`, `/api/personas/import`, `PUT /api/personas/:id`) are Phase 9 stable. | None. |
| OS-registered state | None. | None. |
| Secrets/env vars | None — no new env vars. Existing `USE_LEGACY_SPA` from Phase 8 unaffected. `NEWSAPI_KEY` backend-only (not relevant). | None. |
| Build artifacts | `frontend/dist/` — existing bundle must be rebuilt after Phase 10 changes. `public/assets/index-D8xg3hvy.js` (legacy) is unaffected; Phase 8 SPA flip already completed. | Run `npm run build` after Phase 10 before any production deploy. CI should already gate on this. |

**Critical:** The Zustand `version` bump is real runtime state that affects EXISTING USERS. A user with a half-complete wizard draft from Phase 8 (v1 schema) should NOT see a "resume" prompt that crashes because `computeStepSequence` now tries to render a `holdings` step with undefined value. The migrate function must either (a) clear the draft on version mismatch (simpler, already the default behavior of `loadDraft()` via `isResumableDraft` + `schemaVersion` check) or (b) pass through the existing answers unchanged (backward-compat, since missing `holdings` = Skip).

Recommended: Keep the existing `loadDraft()` schemaVersion check pattern (discards mismatched drafts) but update BOTH constants consistently:
- `frontend/src/pages/Wizard/lib/wizardSchema.js`: `export const WIZARD_SCHEMA_VERSION = 2`
- `frontend/src/store/appStore.js`: persist `version: 2` and add a `migrate` fn that returns `persistedState` unchanged for v1 → v2 (all old fields are still valid; new `holdings` is optional).

## Common Pitfalls

### Pitfall 1: Stale React Key on Row Add/Remove (HIGH RISK)

**What goes wrong:** Using `idx` as React `key` in the HoldingsEditor row map. When user removes row 0, React reuses row 1's DOM for row 0 but keeps row 1's focus state, scroll position, and uncontrolled-input internals. Visible symptom: removing a row causes the input you're NOT editing to lose focus, or the wrong row's ticker text appears to "move".

**Why it happens:** React reconciles by key. Indexes shift after removal; the same key now points to a different logical row.

**How to avoid:** Parallel `keys: string[]` state array managed alongside `value`. Generate UUIDs on row creation (not on render). Delete keys in sync with rows.

**Warning signs:** Test like "user removes middle row, focus should move to remaining rows correctly" — if your key strategy is wrong, this test fails silently in jsdom (no focus events fire on re-reconciled elements).

### Pitfall 2: FileReader onload Runs Async After Event Handler Returns (HIGH RISK)

**What goes wrong:** Writing `handleImport(event)` as a synchronous function that calls `reader.readAsText(file)` and returns. The import POST never fires because `reader.onload` hadn't been attached before returning OR because the parent function's closure state drifted by the time onload ran.

**Why it happens:** FileReader API is callback-based and asynchronous. `readAsText` dispatches read completion to the event loop.

**How to avoid:** Promisify FileReader (see Pattern 5 above). Use `await readFileAsText(file)` inside an `async handleImport`.

**Warning signs:** Manual testing shows "nothing happens" on file select. Playwright test times out waiting for result modal.

### Pitfall 3: `URL.revokeObjectURL` Called Too Early Aborts Download (MEDIUM RISK)

**What goes wrong:** Revoking the blob URL immediately after `a.click()` aborts the download in some browsers (Firefox is the worst offender per Bugzilla 939510). User clicks Export → nothing downloads.

**Why it happens:** The click dispatches the download initiation asynchronously. Revoking the URL synchronously invalidates the blob before the browser finishes fetching it.

**How to avoid:** `setTimeout(() => URL.revokeObjectURL(url), 50)`. 50ms is the established safe delay (40ms works in Chrome, 50ms covers Firefox, well under human perceptual threshold).

**Warning signs:** E2E `waitForEvent('download')` succeeds but the downloaded file is empty or the download dialog never appears in Firefox.

### Pitfall 4: React 19 form action + controlled inputs conflict (MEDIUM RISK)

**What goes wrong:** React 19 introduced native `<form action={fn}>` + `useActionState`. If the HoldingsEditor row is wrapped in a form that submits on Enter, the Enter keypress in a ticker or weight input may dispatch the action handler instead of simply committing the blur-normalize. UI-SPEC explicitly states "Enter in ticker or weight field: does NOT submit the parent form (prevents accidental save mid-edit)."

**Why it happens:** Default browser behavior: Enter inside a form submits the form.

**How to avoid:** Either (a) don't wrap HoldingsEditor in a `<form>` at all (the Edit modal / wizard step are NOT forms — they're div containers with Save/Next buttons of `type="button"`, which is already the Phase 8 Button component default — verified in Button.jsx:9-15), or (b) add `onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}` on the row-container.

**Warning signs:** Playwright test "user presses Enter in ticker input" advances to next wizard step prematurely.

### Pitfall 5: Modal Focus Trap Interferes with HoldingsEditor Inputs (MEDIUM RISK)

**What goes wrong:** Existing `<Modal>` (frontend/src/components/Modal/Modal.jsx:20-35) queries `dialog.querySelector('button, [href], input, ...')` for first-focusable on mount AND installs a global Escape keydown listener. When HoldingsEditor's first ticker input has focus and the user presses Escape to clear (common habit), the entire modal closes and loses edits.

**Why it happens:** Escape handler at document level can't distinguish "clear input" from "close modal".

**How to avoid:** Accept the existing Modal behavior — Escape closes the modal and discards edits. UI-SPEC explicitly states this ("Escape closes via existing Modal keybinding — discards edits, standard destructive-ish pattern"). Modal pre-population ensures the discard returns to a safe state (server-saved data unchanged). No code change needed, but document this in the wizard-holdings Playwright spec so it's expected behavior.

**Warning signs:** User feedback "I hit Esc to undo a typo and lost all my changes" — matches the spec's intended behavior.

### Pitfall 6: Zustand localStorage Schema Version Mismatch Crashes Wizard (HIGH RISK)

**What goes wrong:** User has a Phase 8 wizard draft (v1 schema) in localStorage. After deploying Phase 10, the wizard tries to restore the draft, step sequence now includes `holdings`, and the StepHoldings component renders with `answers.holdings === undefined` → HoldingsEditor value `= []` → OK.

BUT if WIZARD_SCHEMA_VERSION is bumped and the migrate function is wrong, OR if the bump is missed entirely, stale drafts can still "resume" and then corrupt the submitted persona body.

**Why it happens:** Zustand persist doesn't auto-detect shape drift; only `version` triggers migration.

**How to avoid:** Atomic bump of BOTH:
- `WIZARD_SCHEMA_VERSION` in `wizardSchema.js` (used by `loadDraft()` + `isResumableDraft()` — see `draftPersistence.js:13, 32`)
- Zustand `persist({version: 2, migrate})` in `appStore.js:69`

Test in Vitest: seed localStorage with a v1 draft, mount app, assert draft is not auto-resumed (resume modal rejects v1 via `isResumableDraft` returning false).

**Warning signs:** Playwright test "user with old draft sees clean wizard state after deploy" fails; existing wizard draft persistence E2E test starts flaking.

### Pitfall 7: Content-Disposition Header Case Sensitivity (LOW RISK)

**What goes wrong:** `response.headers.get('content-disposition')` works in all browsers (HTTP headers are case-insensitive per RFC). BUT test mocks (e.g., `global.fetch.mockResolvedValueOnce({ headers: new Headers({'content-disposition': '...'}) })`) require `Headers` instance, not plain object.

**Why it happens:** Plain `{...}.get(key)` doesn't exist; tests using plain objects instead of Headers will throw `TypeError: response.headers.get is not a function`.

**How to avoid:** In Vitest mocks, use `new Headers({...})` not `{...}`. OR wrap with `response.headers?.get?.('content-disposition') || ''` — safe-navigation guards.

**Warning signs:** Vitest unit test for handleExport throws `TypeError: Cannot read property 'get' of undefined` in mock.

### Pitfall 8: Empty-Array vs. Null Semantics for Clearing Holdings (MEDIUM RISK)

**What goes wrong:** Backend has TWO distinct states for the `holdings` field:
- `null` → explicitly cleared (Phase 9 personaUpdateSchema with `.nullable()`)
- `undefined` → not provided; existing value preserved

CONTEXT.md § Settings > Save behavior locks: empty `value.length === 0` on Save → send `PUT /api/personas/:id` body `{holdings: null}` to CLEAR the field.

If implementation accidentally sends `{holdings: []}` (empty array), backend Zod validates it as "weight sum != 1.0 ± 0.01" because an empty array's sum is 0 — may return 422 instead of clearing.

**Why it happens:** JavaScript developers habitually reach for `[]` as "empty list". But `holdings: null` and `holdings: []` are legally distinct in the backend schema.

**How to avoid:** In the Save handler: `body = value.length === 0 ? { holdings: null } : { holdings: value }`. Verify against Phase 9 tests (`tests/personaStore.test.js`) showing null clears, empty array may reject.

**Warning signs:** "Empty Save should clear holdings" Playwright test fails with 422 response.

### Pitfall 9: CSS Modules Class Name Collisions Across Files (LOW RISK)

**What goes wrong:** HoldingsEditor.module.css and existing StepLayout.module.css both define `.heading`, `.buttonRow`, etc. CSS Modules hashes class names per-file so this is normally safe, BUT if StepHoldings.jsx imports BOTH:
```jsx
import stepLayoutStyles from './StepLayout.module.css';
import styles from './StepHoldings.module.css';
```
and then uses `className={stepLayoutStyles.buttonRow}` vs. `className={styles.buttonRow}`, the styles apply per the imported object. No actual collision risk — but developers may mix them incorrectly.

**How to avoid:** Name-space rule: never use `.heading`, `.buttonRow`, `.description` in new CSS modules. Use `.holdingsHeader`, `.rowGrid`, `.removeButton`, `.weightInput` etc. — specific to the component.

**Warning signs:** Vitest test passes but production UI looks wrong because two modules fought over the intended look.

### Pitfall 10: Playwright `setInputFiles` Doesn't Respect `hidden` Attribute (LOW RISK)

**What goes wrong:** UI-SPEC specifies `<input type="file" hidden>` for the Import button (styled via a separate "Import personas" Button that calls `inputRef.current.click()`). Playwright's `page.locator('input[type="file"]').setInputFiles(...)` may fail with "element is not visible" because the locator sees `hidden`.

**Why it happens:** Playwright default waits for actionability, which includes visibility.

**How to avoid:** Use `{ force: true }` OR programmatically trigger the file chooser event via:
```js
const fileChooserPromise = page.waitForEvent('filechooser');
await page.getByRole('button', { name: 'Import personas' }).click();
const fileChooser = await fileChooserPromise;
await fileChooser.setFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({personas: []})) });
```

This is the canonical pattern for hidden inputs triggered via programmatic `.click()`.

**Warning signs:** Import E2E test: "TimeoutError: Element is not visible" on `setInputFiles`.

## Code Examples

### Example 1: HoldingsEditor Minimum Viable Structure

```jsx
// Source: Phase 8 patterns (Button.jsx, Modal.jsx) + React 19 controlled-component docs
import { useMemo } from 'react';
import { Button } from '../Button/Button.jsx';
import { IconX } from '../../icons/index.jsx';
import { computeWeightSum, isWeightSumValid, WEIGHT_SUM_TOLERANCE } from './weightSum.js';
import styles from './HoldingsEditor.module.css';

const MAX_ROWS = 20;

export function HoldingsEditor({ value, onChange, keys, onKeysChange, showValidation = true }) {
  const total = useMemo(() => computeWeightSum(value), [value]);
  const valid = useMemo(() => isWeightSumValid(value), [value]);

  function updateRow(idx, patch) {
    onChange([...value.slice(0, idx), { ...value[idx], ...patch }, ...value.slice(idx + 1)]);
  }
  function addRow() {
    if (value.length >= MAX_ROWS) return;
    onChange([...value, { ticker: '', weight: 0 }]);
    onKeysChange([...keys, crypto.randomUUID()]);
  }
  function removeRow(idx) {
    onChange([...value.slice(0, idx), ...value.slice(idx + 1)]);
    onKeysChange([...keys.slice(0, idx), ...keys.slice(idx + 1)]);
  }

  const rows = value.length > 0 ? value : [{ ticker: '', weight: 0 }];
  const displayKeys = value.length > 0 ? keys : ['empty-placeholder'];

  return (
    <div className={styles.editor}>
      <div className={styles.headerRow}>
        <span className={styles.headerLabel}>Ticker</span>
        <span className={styles.headerLabel}>Weight</span>
        <span />
      </div>
      {rows.map((row, idx) => (
        <div key={displayKeys[idx]} className={styles.row} role="group" aria-label={`Holding row ${idx + 1}`}>
          <input
            type="text"
            maxLength={10}
            value={row.ticker}
            onChange={(e) => updateRow(idx, { ticker: e.target.value })}
            onBlur={(e) => updateRow(idx, { ticker: e.target.value.trim().toUpperCase() })}
            aria-label={`Ticker for row ${idx + 1}`}
            aria-invalid={row.ticker.trim() === ''}
            className={styles.tickerInput}
            disabled={value.length === 0}
          />
          <input
            type="number"
            min="0"
            max="1"
            step="0.01"
            inputMode="decimal"
            value={row.weight}
            onChange={(e) => updateRow(idx, { weight: Number(e.target.value) || 0 })}
            aria-label={`Weight for row ${idx + 1}`}
            aria-invalid={row.weight < 0 || row.weight > 1}
            className={styles.weightInput}
            disabled={value.length === 0}
          />
          <button
            type="button"
            onClick={() => removeRow(idx)}
            aria-label={`Remove ${row.ticker || `row ${idx + 1}`}`}
            className={styles.removeButton}
            disabled={value.length === 0}
          >
            <IconX size={20} />
          </button>
        </div>
      ))}
      <Button
        variant="secondary"
        onClick={addRow}
        disabled={value.length >= MAX_ROWS}
        className={styles.addButton}
      >
        + Add holding
      </Button>
      {showValidation && (
        <p
          className={
            value.length === 0
              ? styles.readoutMuted
              : valid
                ? styles.readoutValid
                : styles.readoutInvalid
          }
          aria-live="polite"
        >
          {value.length === 0
            ? `Weights sum to 0.00 — leave empty to use risk-profile default`
            : valid
              ? `Weights sum to 1.00 ✓`
              : `Weights sum to ${total.toFixed(2)} (needs 1.00 ±${WEIGHT_SUM_TOLERANCE.toFixed(2)})`}
        </p>
      )}
    </div>
  );
}
```

**Notes:** The minimal sketch above takes `value`, `onChange`, AND a parallel `keys`/`onKeysChange` pair because React key stability is critical. If the planner prefers hiding the keys-management detail from callers, the editor could own the keys internally via `useState(() => value.map(() => crypto.randomUUID()))` — but then any parent-driven reset (e.g., mounting the Edit modal with different persona's holdings) needs a `key` prop on the editor to force remount. Either design works; the locked CONTEXT.md does not specify.

### Example 2: SettingsTab Export Handler

```jsx
// Source: MDN URL.createObjectURL + common SPA pattern
async function handleExport() {
  setExportState('downloading');
  try {
    const response = await fetch('/api/personas/export', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Export failed: ${response.status}`);
    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `apds-personas-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 50);
    setExportState('idle');
  } catch (err) {
    console.error('Export failed:', err);
    setExportState('idle');
    setExportError(err.message);
  }
}
```

### Example 3: Vitest Test — Asserting `invalidateQueries` Call on Mutation Success

```jsx
// Source: TanStack Query GitHub Discussion #4391 pattern
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WizardContainer } from './WizardContainer.jsx';

function renderWithClient(ui) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  return {
    client,
    invalidateSpy,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

describe('WizardContainer DEBT-01', () => {
  it('invalidates [personas] queryKey on successful commit', async () => {
    // Mock apiFetch to succeed
    vi.mock('../../lib/apiClient.js', () => ({
      apiFetch: vi.fn().mockResolvedValue({ id: 'cp_test', name: 'Test' }),
    }));

    const { invalidateSpy } = renderWithClient(<WizardContainer />);
    // ... drive wizard through to commit ...
    await userEvent.click(screen.getByRole('button', { name: /Create persona/i }));

    // Assert invalidation
    await vi.waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });
  });
});
```

### Example 4: Playwright — Import File Upload

```js
// Source: Playwright FileChooser API
test('Import persona file → result modal shows summary', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('tab', { name: 'Settings' }).click();

  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import personas' }).click();
  const fileChooser = await fileChooserPromise;

  const envelope = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    count: 1,
    personas: [{ name: `E2E Import ${Date.now()}`, capital: 1000000, riskTolerance: 'moderate', investorType: 'retail' }],
  };
  await fileChooser.setFiles({
    name: 'test-personas.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(envelope)),
  });

  await expect(page.getByRole('heading', { name: 'Import result' })).toBeVisible();
  await expect(page.getByText(/Imported: 1/)).toBeVisible();
  await expect(page.getByText(/Skipped: 0/)).toBeVisible();
});
```

### Example 5: Playwright — Export Download Capture

```js
// Source: Playwright waitForEvent('download') pattern
test('Export personas triggers JSON file download', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('tab', { name: 'Settings' }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export personas' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/apds-personas-\d{4}-\d{2}-\d{2}\.json/);
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const content = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  expect(content).toHaveProperty('schemaVersion');
  expect(content).toHaveProperty('personas');
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `React.createRef` / uncontrolled inputs for forms | Controlled components with parent state | React hooks era (2019+) | Mandatory for Phase 10 — weight-sum validation requires synchronous access to all row values. |
| Polyfilled UUID libs (uuid/nanoid) | `crypto.randomUUID()` native | Browsers Jan 2023, jsdom 22 (Sept 2023) | Zero-dep stable row keys. Target browsers support it. |
| `v4` TanStack Query invalidation via `queryClient.invalidateQueries(['key'])` (positional) | `v5` object syntax: `invalidateQueries({ queryKey: ['key'] })` | TanStack Query v5 (2023) | Already v5 in project (5.99.1). |
| `react-query` (legacy) | `@tanstack/react-query` | v4 rename (2022) | Already correct. |
| Class components | Function components + hooks | React 16.8 (2019) | Standard throughout Phase 8. |
| `useTransition` / `useOptimistic` (React 19 new) | Optional tooling for Save optimistic UX | React 19 (2024) | Not required — CONTEXT.md locks invalidation-only, not optimistic update. Use if convenient but not mandatory. |
| Recharts v2 | Recharts v3 | 2024 | Already v3.8.1 in project. Phase 10 adds no charts. |
| Zustand v4 `persist` | Zustand v5 `persist` with first-class `migrate` | Zustand v5 (2024) | Already v5 in project. Migration pattern for `WIZARD_SCHEMA_VERSION` bump is well-documented. |
| Vitest v1 | Vitest v4 with browser mode | 2026 | Already v4 in project. Browser mode not needed for Phase 10 (jsdom sufficient). |

**Deprecated/outdated:**

- `useQuery(['key'], fn)` positional syntax — use `useQuery({queryKey: ['key'], queryFn: fn})`.
- `onSuccess`/`onError` on `useQuery` (removed in v5) — mutations still support them (this is what we use for the wizard commit).
- `document.execCommand('copy')` / deprecated Clipboard polyfills — not relevant here.
- Direct DOM event listeners without removal — Phase 8 Modal.jsx already uses the correct `addEventListener`/`removeEventListener` pattern for Escape.

## Open Questions

### 1. Should HoldingsEditor internally own its row keys, or require callers to pass them in?

**What we know:**
- Parallel key-array pattern is the correct React idiom.
- UI-SPEC gives no explicit contract ("HoldingsEditor props" lists `value`, `onChange`, `tickerWhitelist?`, `showValidation` — NO `keys` prop).
- Caller-owned keys simplify testability (deterministic); component-owned keys simplify API surface.

**What's unclear:** CONTEXT.md is silent on this implementation detail.

**Recommendation:** Component-owned keys via `useState(() => value.map(() => crypto.randomUUID()))` + a `useEffect` that syncs keys length with value length on parent-driven value changes (e.g., Edit modal first mount populates from `persona.holdings`). Wrap the editor with an implicit `key` prop at call site if the parent needs a full remount (e.g., "Edit holdings for a different persona" switches in the same Settings session). Simpler props API; only 5 LOC of internal state plumbing.

Planner may choose caller-owned if testing ergonomics win; either works correctly. Document the choice in the task description.

### 2. Should the Edit modal Save use optimistic update or pure invalidation?

**What we know:**
- CONTEXT.md locks "On 200 → `queryClient.invalidateQueries({queryKey: ['personas']})`" — invalidation.
- Optimistic update would show the new holdings instantly and roll back on error. Requires `onMutate` + `onError` with snapshot.
- The Save latency in practice is 50-200ms (local file write). Perceived instantly with just invalidation + spinner.

**What's unclear:** Is "instant" UX required? CONTEXT.md does not specify — leans toward invalidation-only.

**Recommendation:** Invalidation-only for Phase 10 per the locked decision. Optimistic update adds ~30 LOC of snapshot/rollback plumbing for marginal UX gain on <200ms latency. Can revisit in v2.2 if UX feedback suggests the spinner feels slow.

### 3. Are there mock file fixtures to reuse for import E2E, or should we generate inline?

**What we know:**
- Phase 9 import/export E2E (`tests/personaImportExport.spec.mjs`) generates envelopes inline via `request.get(`${BASE}/api/personas/export`)` then feeds it back to import.
- No `tests/fixtures/` directory exists.

**Recommendation:** Follow Phase 9 pattern — generate envelopes inline with `JSON.stringify({personas: [...]})` passed to `fileChooser.setFiles({ buffer })`. Zero fixture-maintenance overhead. Export E2E can similarly verify the downloaded JSON body by reading the Playwright download stream.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest + Playwright | ✓ | v18+ (engines field) | — |
| npm | Dependency management | ✓ | — | — |
| React | UI | ✓ | 19.2.5 | — |
| TanStack Query v5 | cache invalidation | ✓ | 5.99.1 | — |
| Zustand v5 | Persist middleware | ✓ | 5.0.12 | — |
| Zod | StepHoldingsSchema | ✓ | 3.25.76 | — |
| Vitest | Unit tests | ✓ | 4.1.4 | — |
| @testing-library/react | Unit tests | ✓ | 16.3.2 | — |
| Playwright | E2E tests | ✓ | (in root node_modules) | — |
| jsdom | Vitest env for DOM/localStorage/FileReader/URL | ✓ | 24.1.1 | — |
| `crypto.randomUUID()` | Stable row keys | ✓ | Native Web API, Node 19+, jsdom 22+ | Fallback: `Math.random().toString(36)` (weaker but functional) |
| FileReader | Import file read | ✓ | Native Web API, jsdom 24 supported | No fallback needed |
| URL.createObjectURL | Export download | ✓ | Native Web API | No fallback needed |
| Backend endpoints | Runtime integration | ✓ | Phase 9 shipped (GET /api/personas/export, POST /api/personas/import, PUT /api/personas/:id with nullable holdings) | — |

**Missing dependencies with no fallback:** None.
**Missing dependencies with fallback:** None.

## Sources

### Primary (HIGH confidence)

- **CLAUDE.md** (project instructions, 2026-04-19) — ES modules, 2-space indent, immutable updates, testing, no `console.log` in prod.
- **frontend/package.json** (verified 2026-04-19) — versions of React 19.2.5, TanStack Query 5.99.1, Zustand 5.0.12, Zod 3.25.76, Vite 8.0.8, Vitest 4.1.4, @testing-library/react 16.3.2.
- **npm view** (verified 2026-04-19) — latest versions of react, @tanstack/react-query, zustand, zod all match what's installed (registry current).
- **Phase 8 CONTEXT.md** (2026-04-18) — established React 19 + Vite 8 + CSS Modules + TanStack Query v5 + Zustand patterns.
- **Phase 10 CONTEXT.md** (2026-04-19, user decisions, smart-discuss `--auto` mode) — all locked decisions.
- **Phase 10 UI-SPEC.md** (2026-04-19, 6/6 dimensions passed) — component state matrices, copy contract, color tokens.
- **src/routes/personasImportExport.js** (Phase 9 shipped) — exact Content-Disposition header format `filename="apds-personas-YYYY-MM-DD.json"`.
- **src/services/holdingsDerivation.js** (Phase 9 shipped) — exact mirror for frontend `holdingsFromDeployConfig` helper.
- **src/schemas/personaSchema.js** (Phase 9 shipped — personaUpdateSchema `.nullable()` on holdings) — confirms `{holdings: null}` contract for clearing.
- **TanStack Query v5 official docs** (tanstack.com/query/v5) — Mutations, Invalidations from Mutations, Query Invalidation guides.
- **Playwright official docs** (playwright.dev/docs/downloads, /docs/api/class-download, /docs/api/class-filechooser) — Download event, setFiles, waitForEvent('download').
- **MDN Web Docs** (developer.mozilla.org) — URL.createObjectURL, URL.revokeObjectURL, FileReader, Content-Disposition, crypto.randomUUID.

### Secondary (MEDIUM confidence)

- **Playwright Download testing tutorials** (Checkly, BrowserStack — 2026) — confirm `waitForEvent('download')` + `suggestedFilename()` + `createReadStream()` pattern still current.
- **Zustand persist migration guides** (pmnd.rs official docs + 2026 community articles) — versioned migration pattern with `version` + `migrate`.
- **TanStack Query GitHub Discussion #4391** — pattern for asserting `invalidateQueries` was called in tests via `vi.spyOn(queryClient, 'invalidateQueries')`.
- **Mozilla Bugzilla 939510** — historical evidence for the `URL.revokeObjectURL` timing issue on downloads. 50ms delay is the established safe value.

### Tertiary (LOW confidence)

- **Content-disposition npm package** — mentioned as alternative but not needed; backend sends ASCII-only. If Phase 11+ adds non-ASCII persona names, may need revisit.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions verified via npm registry on research date.
- Architecture patterns: HIGH — extends Phase 8's established pattern set; no new tech.
- Pitfalls: HIGH — #1 (key stability), #2 (FileReader async), #3 (revoke timing), #6 (Zustand version bump), #8 (null vs empty array) are well-documented in React/Web API sources and cross-verified against the existing codebase.
- Code examples: HIGH — all snippets derive from Phase 8 patterns + MDN/official docs. No speculative syntax.
- Open questions: MEDIUM — three small design choices (§1 keys owner, §2 optimistic vs. invalidation, §3 fixtures) — none block planning, all have defensible defaults.

**Research date:** 2026-04-19
**Valid until:** 2026-05-19 (30 days — stable stack, well-covered patterns; revisit only if TanStack Query v6 or React 20 releases intervene)

## RESEARCH COMPLETE
