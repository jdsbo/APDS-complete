# Phase 10: Frontend — Holdings UI, Import/Export UI, Tech Debt - Context

**Gathered:** 2026-04-19
**Status:** Ready for planning
**Mode:** Smart discuss (autonomous `--auto` — all grey areas accepted with recommended defaults)

<domain>
## Phase Boundary

Users interact with Phase 9's new backend capabilities through the React + Vite SPA. Delivers: (1) an optional "Customize holdings" wizard step that persists ticker+weight allocations with the new persona, (2) a Settings panel holdings display + Edit modal powered by a shared `<HoldingsEditor />` component, (3) Settings Export/Import persona buttons with a result summary modal, (4) immediate dashboard persona-list refresh after wizard commit via `queryClient.invalidateQueries`, (5) Footer disclaimer copy centralized in the existing `<DisclaimerBanner />` (new `footer` variant preserves exact current copy). Handles 5 requirements: PHLD-04, PHLD-05, PIO-05, DEBT-01, DEBT-03. Out of scope: any backend work (finished in Phase 9), signalSource display (already surfaced via Phase 9 envelope — no UI work needed in v2.1).

</domain>

<decisions>
## Implementation Decisions

### Holdings UI — Shared Editor + Wizard Step (PHLD-04, PHLD-05)

- **Shared component**: new `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` — reused BOTH in the wizard as a step AND in Settings via `<Modal>` body. Single source of truth for holdings-row rendering + weight-sum validation.
- **HoldingsEditor props**:
  - `value: Array<{ticker: string, weight: number}>` — current rows (controlled)
  - `onChange: (newValue) => void` — called on any row edit/add/remove
  - `tickerWhitelist?: string[]` — optional constraint (default: no constraint; accepts any ticker). For v2.1 we DO NOT constrain tickers — users can type anything. This matches portfolio holdings behavior.
  - `showValidation: boolean` — when true, surfaces the weight-sum warning inline below the rows
- **Row shape**:
  ```
  [ ticker input ][ weight input ][ remove button ]
  ```
  - Ticker input: text input, uppercased on blur, max 10 chars, required
  - Weight input: number input, `min=0 max=1 step=0.01`, required
  - Add-row button below the last row: "+ Add holding"
  - Empty-state: if `value` is empty, show one blank row ready for input + CTA text "Leave empty to auto-generate from risk profile" (so empty commit = fallback chain)
- **Weight-sum validation (UI feedback)**:
  - Compute `totalWeight = value.reduce((sum, h) => sum + h.weight, 0)` on every change
  - Show live readout below rows: "Weights sum to: 0.95 (needs 1.00 ±0.01)" — colored amber when out of tolerance, green when within
  - Disable Save/Next button when `Math.abs(totalWeight - 1.0) > 0.01` AND `value.length > 0` — users may submit an EMPTY array (triggers server fallback chain), but cannot submit rows that don't sum to 1.0
  - Match the exact server-side tolerance (0.01) to prevent 422 mismatch round-trips

### Wizard Holdings Step (PHLD-04)

- **Step placement**: new step `holdings` inserted AFTER `preview` and BEFORE the commit transition. Users review the computed persona preview, THEN optionally customize holdings, THEN submit. Rationale: preview shows the computed investorType/riskTolerance/deployConfig; that context is useful when editing holdings.
- **Step ID**: `'holdings'` (camelCase, matches existing step ID pattern like `'retirementHorizon'`)
- **Step file**: `frontend/src/pages/Wizard/steps/StepHoldings.jsx` — thin wrapper around `<HoldingsEditor />` + Back/Skip/Next buttons
- **Default pre-population**: When the step first renders, populate rows from `holdingsFromDeployConfig(answers)` — the SAME derivation the backend uses when holdings are absent. Users see their computed default, can accept it (Next), edit it (modify rows + Next), or skip it (Skip button — submits with `holdings: undefined`, server falls back to deployConfig).
- **Skip semantics**: "Skip" button is distinct from "Next with empty rows". Skip → remove `holdings` key from answers (equivalent to never touching the step). Next with edited rows → include `holdings: [...]` in commit payload.
- **computeStepSequence extension**: update `frontend/src/pages/Wizard/lib/wizardSteps.js` to append `holdings` after `preview`. The holdings step is always present in v2.1 (no conditional branching based on answers). If user exits wizard at this step, draft persistence preserves it.
- **Step schema**: `StepHoldingsSchema = z.array(z.object({ ticker: z.string().min(1).max(10), weight: z.number().min(0).max(1) })).optional()` — matches the backend's optional holdings field shape.
- **mapAnswersToPersona.js extension**: forward `answers.holdings` (when present) into the commit body unchanged. Weight-sum validation already enforced by HoldingsEditor's disabled-Next gating; schema runs server-side as final check.
- **Helper**: extract `holdingsFromDeployConfig(answers)` into `frontend/src/pages/Wizard/lib/holdingsDefaults.js` — matches the semantics of Phase 9's `src/services/holdingsDerivation.js` (frontend mirror, minimal duplication — can't share code across server/client directly in ES modules without a build-time extraction that's out of scope).

### Settings Panel — Holdings Display + Edit Modal (PHLD-05)

- **Settings persona row extension**: for custom personas (those with `id` starting `cp_`), show:
  ```
  [Name] — Custom
  Holdings: SPY 0.40, TLT 0.30, GLD 0.20, CASH 0.10
  [ Edit holdings ]
  ```
  - If persona has NO holdings field → show "Holdings: (auto — derived from risk profile)" in muted text + still offer "Edit holdings" to let user override
  - Holdings display uses 2-decimal-precision weight format
  - Preset personas (non-cp_*) do NOT show Edit holdings button — presets are immutable (enforced by backend 403 PRESET_IMMUTABLE already)
- **Edit modal**: uses existing `<Modal>` component. Title "Edit holdings: {persona.name}". Body = `<HoldingsEditor value={persona.holdings ?? []} showValidation />` + helper text. Footer = Save + Cancel buttons.
- **Save behavior**: on Save click:
  1. If HoldingsEditor's internal state has `value.length === 0` → send `PUT /api/personas/:id` with `{holdings: null}` to clear the field (backend uses the nullable schema from 09-03 to unset holdings)
  2. If `value.length > 0` and weights sum 1.0 ±0.01 → send `PUT /api/personas/:id` with `{holdings: value}`
  3. On 200 response → close modal, `queryClient.invalidateQueries({queryKey: ['personas']})` so Settings row refreshes
  4. On 4xx/5xx → surface error at top of modal (red inline), keep modal open so user can retry
- **Component location**: `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` + matching CSS module; modal wiring lives inline in `SettingsTab.jsx` (keeps settings-specific business logic out of the shared HoldingsEditor).

### Import/Export UI (PIO-05)

- **Settings section**: new "Persona Portability" section ABOVE the existing Personas list, containing two buttons side-by-side:
  - `[ Export personas ]` — secondary variant, always enabled; triggers file download
  - `[ Import personas ]` — secondary variant, always enabled; opens native file picker
- **Export behavior**: `<button onClick={handleExport}>` — function:
  1. Fetch `GET /api/personas/export` with `Accept: application/json`
  2. Read response as `blob()`
  3. Read `Content-Disposition` header → extract filename via simple regex `/filename="([^"]+)"/`; fallback `apds-personas-${date}.json`
  4. Create object URL via `window.URL.createObjectURL(blob)`
  5. Create invisible `<a>` element, set `href` + `download`, append to body, `.click()`, remove
  6. `URL.revokeObjectURL(url)` after a setTimeout (50ms) to avoid memory leak
- **Import behavior**: `<input type="file" accept=".json,application/json" hidden ref={inputRef} onChange={handleImport} />` — function:
  1. Read selected file via `FileReader.readAsText`
  2. Parse JSON (wrap in try/catch → surface "Invalid JSON" in result modal)
  3. POST `/api/personas/import` with the parsed object as body (Content-Type: application/json)
  4. Read response JSON → `{imported, skipped, errors}` summary
  5. Open result modal with summary display (see below)
  6. Invalidate `personas` query so imported personas appear immediately in Settings list
- **Result modal**: reuses `<Modal>`. Title "Import result". Body:
  - Summary stats: "Imported: N  ·  Skipped: M" (large type)
  - If `errors.length > 0`: collapsible section "Errors (M)" — scrollable `<ul>` showing per-row `{index, name, reason}`
  - If `errors.length === 0`: success icon + "All N personas imported successfully"
  - Footer: single "Done" button closes modal
- **Reset**: after import complete, reset `inputRef.current.value = ''` so the same file can be re-uploaded (browsers dedupe same-file-selected events)
- **Error boundary**: if the fetch itself fails (network / 4xx / 5xx at transport level), show result modal with `errors: [{ index: 0, name: null, reason: 'Network error: ...' }]`

### DEBT-01 — queryClient cache invalidation

- **Target**: `frontend/src/pages/Wizard/WizardContainer.jsx`, `commitMutation.onSuccess` (currently line 114)
- **Fix**: inject `useQueryClient()` from `@tanstack/react-query`; in `onSuccess`:
  ```js
  onSuccess: (persona) => {
    clearWizardDraft();
    setActivePersona(persona.id);
    setCreatedPersona(persona);
    queryClient.invalidateQueries({ queryKey: ['personas'] });  // ← NEW
  }
  ```
- **Rationale**: the dashboard hero's `<PersonaSelector>` (and Settings personas list) reads `usePersonas()` which is keyed on `['personas']`. Without invalidation, the newly created persona is not shown until the 10-minute staleTime elapses or the user hard-refreshes.
- **Integration test**: Playwright E2E spec at `tests/dashboard.spec.mjs` adds a test that completes the wizard flow → asserts the new persona appears in the hero selector WITHOUT a page reload.

### DEBT-03 — Disclaimer DRY

- **Footer refactor**: `frontend/src/pages/Dashboard/Footer.jsx` currently has a hardcoded `FOOTER_COPY = 'Not investment advice. Consult a licensed financial advisor.'` constant.
- **Fix approach**: add a new `'footer'` variant to `<DisclaimerBanner />` that renders the EXACT current Footer copy (no user-visible change) and uses Footer's existing styles. Footer.jsx becomes:
  ```jsx
  import { DisclaimerBanner } from '../../components/DisclaimerBanner/DisclaimerBanner.jsx';
  import styles from './Footer.module.css';
  export function Footer() {
    return (
      <footer className={styles.footer}>
        <DisclaimerBanner variant="footer" />
      </footer>
    );
  }
  ```
- **DisclaimerBanner extension**: add `variant === 'footer'` branch that renders the full Footer copy ("Not investment advice. Consult a licensed financial advisor.") as a plain `<p>` inside the existing styles. Do NOT change existing `compact` or `full` variants (used in News tab + signal cards — those strings are locked by prior tests).
- **Why add a new variant rather than repurpose `compact`**: the existing `compact` variant says "Not investment advice." (no advisor sentence) and is used in signal card subtext + VersionBanner. Changing it to the longer Footer copy would break those surfaces and tests. Adding a `footer` variant is a zero-behavior-change refactor.
- **Constant removal**: delete the `FOOTER_COPY` constant from Footer.jsx. The string now lives ONLY in DisclaimerBanner.jsx → single source of truth.
- **Test**: Vitest unit test asserting `DisclaimerBanner variant="footer"` renders exactly "Not investment advice. Consult a licensed financial advisor." + Playwright regression asserting footer text unchanged on dashboard.

### Design System & Styling

- **CSS Modules** per project convention (Phase 8 established). New files: `HoldingsEditor.module.css`, extend `Tabs.module.css` for the Persona Portability section.
- **Existing design tokens**: use `var(--space-*)`, `var(--border)`, `var(--bg-secondary)`, `var(--text-muted)` — consistent with Settings tab rows.
- **Button variants**: `primary` for Save/Import/Export primary actions, `secondary` for Cancel/Skip; `ghost` or `secondary` for the "+ Add holding" inline button.
- **Modal reuse**: existing `<Modal>` component supports title + body + footer slots (already used by wizard resume flow).

### Testing Strategy

- **Vitest** (frontend unit, `frontend/src/**/*.test.js*`):
  - `HoldingsEditor.test.jsx` — row add/remove/edit; weight-sum computation; disabled-Save state when sum ≠ 1.0; empty-state behavior; controlled-component value/onChange contract
  - `holdingsDefaults.test.js` — `holdingsFromDeployConfig(answers)` matches expected shape for conservative/moderate/aggressive
  - `WizardContainer.test.jsx` extension — assert `useQueryClient().invalidateQueries` called with `['personas']` on commit success
  - `DisclaimerBanner.test.jsx` extension — new `variant="footer"` renders expected copy
- **Playwright E2E** (`tests/*.spec.mjs`):
  - `tests/holdings.spec.mjs` (new) — wizard flow with custom holdings persisted + Settings Edit modal flow + empty-save = clears holdings
  - `tests/importExport.spec.mjs` (new) — Settings Export button triggers download (intercepted); Import button opens file picker → mock file → asserts result modal + list refresh
  - `tests/dashboard.spec.mjs` extension — DEBT-01 cache invalidation test: wizard commit → asserts new persona name appears in hero selector without page reload
  - `tests/e2e.spec.mjs` regression gate — existing tests must still pass

### Claude's Discretion

- Exact layout of holdings rows (2-column grid vs flex vs table) — use CSS grid for alignment, follow existing Settings row styles
- Input validation messaging (e.g., "Weights must sum to 1.00" vs "Invalid weight sum") — choose clearest, UI string can iterate
- Modal width for HoldingsEditor (500px default vs. wider) — 500px default is fine; widen if layout feels cramped after preview
- Whether to trim whitespace from ticker input on blur vs on submit — on blur for immediate feedback
- Order of Import/Export buttons (Export left, Import right?) — Export left (download is less destructive, natural read order)
- Import result modal dismiss UX (click outside vs explicit Done) — allow both, existing Modal component supports both
- Whether to cap ticker rows in HoldingsEditor at 20 (defense-in-depth) — yes, 20 cap with "Maximum 20 holdings" helper message
- Whether Settings Export button should be disabled when there are 0 custom personas — yes, disabled with tooltip "No custom personas to export"

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets (frontend/src/)
- `components/Modal/Modal.jsx` — controlled modal with title/body/footer slots (used by wizard resume flow). Perfect fit for Edit holdings + Import result modals.
- `components/Button/Button.jsx` — `variant="primary|secondary|ghost"` + `isLoading` + `disabled` props.
- `components/DisclaimerBanner/DisclaimerBanner.jsx` — already has `full` / `compact` variants; add `footer` variant (DEBT-03).
- `lib/apiClient.js` — `apiFetch(path, options)` wraps fetch + error handling; use for export GET, import POST, persona PUT.
- `lib/hooks/useApi.js` — `usePersonas()` / `useVersion()` are the existing TanStack Query hooks. Pattern for any new hooks.
- `store/appStore.js` — Zustand store; `setActivePersona(id)` already exists. No changes needed unless wizard draft schema evolves.
- `pages/Wizard/WizardContainer.jsx` — add `useQueryClient()` + extend step sequence with `holdings`.
- `pages/Wizard/lib/wizardSteps.js` — `computeStepSequence(answers)` function returns the ordered step list.
- `pages/Wizard/lib/mapAnswersToPersona.js` — add `holdings` pass-through.
- `pages/Dashboard/tabs/SettingsTab.jsx` — current Settings content; add Persona Portability section + extend persona rows.
- `pages/Dashboard/Footer.jsx` — 14-line file; simple refactor target for DEBT-03.

### Established Patterns
- React 19 + Vite 8; CSS Modules; TanStack Query v5 (`queryKey` arrays + `invalidateQueries`).
- TDD: write Vitest first, implement, verify 80%+ coverage on new components.
- ES modules; `.jsx` for components; `.js` for pure logic/utilities; `.test.js*` for tests.
- Zod schemas for wizard steps (`frontend/src/pages/Wizard/lib/wizardSchema.js`).
- Accessibility: `role="tab"`, `role="tabpanel"`, `aria-*` attributes on interactive elements.
- apiClient `ApiError` class with `{status, code, message}` for error handling.

### Integration Points
- `WizardContainer.jsx` commitMutation.onSuccess: inject `queryClient.invalidateQueries({queryKey: ['personas']})`.
- `SettingsTab.jsx`: new section BEFORE Personas list; extend persona rows with holdings display + Edit button.
- `Footer.jsx`: 3-line refactor to use DisclaimerBanner.
- `DisclaimerBanner.jsx`: add new `footer` variant branch + 'footer' value to variant type.
- `wizardSteps.js`: append `holdings` step after `preview`; `computeStepSequence` returns `[..., 'preview', 'holdings']` pre-commit.
- `mapAnswersToPersona.js`: add `...(answers.holdings ? { holdings: answers.holdings } : {})` to the built persona body.

### What NOT to touch
- Backend `/api/personas/*` endpoints (Phase 9 complete; treat as stable contract).
- Existing wizard step schemas (extend only by adding new `StepHoldingsSchema`).
- PersonaSelector, HeroPanel, other Dashboard components (no visual redesign).
- Theme toggle behavior in SettingsTab.
- AllocationDonut (already reads deployConfig, not holdings — no changes needed).

</code_context>

<specifics>
## Specific Ideas

- Follow React 19 / Vite 8 + TanStack Query v5 conventions established in Phase 8.
- Reuse `<Modal>` component for both Edit holdings and Import result dialogs.
- Mirror backend fallback-chain precedence in the wizard default values (`holdingsFromDeployConfig` — frontend helper).
- Match backend weight-sum tolerance EXACTLY (0.01) so UI gating mirrors server validation.
- Preserve Footer copy character-for-character in new `footer` variant — no user-visible text change permitted.
- Use `URL.createObjectURL` + programmatic anchor click for Export download (standard SPA pattern, no backend changes).
- Use `FileReader.readAsText` for Import file read (simpler than FormData; backend expects JSON body, not multipart).
- Cap HoldingsEditor rows at 20 (defense-in-depth; single-user dashboard).
- Disable Save/Next when weight-sum out of tolerance AND rows > 0; accept empty rows as "use fallback chain".

</specifics>

<deferred>
## Deferred Ideas

- Ticker autocomplete (lookup against `/api/quotes` tracked symbols) — defer to v2.2; v2.1 accepts free-text tickers.
- Bulk import via drag-and-drop file — v2.1 uses standard file picker only.
- Export format options (CSV, YAML) — v2.1 JSON-only per PIO-01 spec.
- Per-persona holdings history (undo stack / versioning) — out of scope.
- Compare-personas holdings overlay (side-by-side visualization) — deferred per REQUIREMENTS.md Future Requirements.
- Mobile-responsive holdings editor (stacked layout <768px) — desktop-first per PROJECT.md.
- Replace `holdingsFromDeployConfig` duplication between backend (`src/services/holdingsDerivation.js`) and frontend (`frontend/src/pages/Wizard/lib/holdingsDefaults.js`) with a shared package — v2.2+ if a pattern emerges.

</deferred>
