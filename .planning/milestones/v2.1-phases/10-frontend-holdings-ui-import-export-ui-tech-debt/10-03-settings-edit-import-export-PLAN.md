---
plan_id: "10-03"
plan: 3
phase: "10-frontend-holdings-ui-import-export-ui-tech-debt"
wave: 2
depends_on: ["10-02"]
requirements: ["PHLD-05", "PIO-05"]
files_modified:
  - "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx"
  - "frontend/src/components/Modal/Modal.jsx"
  - "frontend/src/components/Modal/Modal.module.css"
files_created:
  - "frontend/src/pages/Dashboard/tabs/SettingsTab.module.css"
  - "frontend/src/pages/Dashboard/tabs/SettingsTab.test.jsx"
  - "tests/importExport.spec.mjs"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    - "Settings tab lists custom personas with their current holdings inline (up to 4 entries + '+N more'); 'Edit holdings' button opens a Modal with HoldingsEditor pre-populated from persona.holdings"
    - "Empty HoldingsEditor state on Save sends PUT /api/personas/:id body `{holdings: null}` (NOT empty array) to clear the field"
    - "Non-empty valid HoldingsEditor state on Save sends `{holdings: [...]}` and triggers queryClient.invalidateQueries({queryKey:['personas']})"
    - "Settings 'Export personas' button downloads a JSON file with filename parsed from Content-Disposition header; 'Import personas' opens a file picker and POSTs parsed JSON to /api/personas/import"
    - "URL.revokeObjectURL is called inside setTimeout(50) after the synchronous <a>.click() to avoid Firefox download-abort quirk"
    - "FileReader is promisified; import flow awaits readAsText BEFORE POSTing to avoid the async-return race condition"
    - "Import result modal shows {imported, skipped, errors} summary with <details> disclosure for error list; on open it triggers queryClient.invalidateQueries({queryKey:['personas']})"
    - "Export button is disabled when there are zero custom personas with title='No custom personas to export'"
    - "Modal gains a `size='wide'` prop that applies max-width: 560px via a CSS Modules data-size attribute; existing default Modal width and callers are unchanged"
    - "Preset personas (non cp_* ids) show NO 'Edit holdings' button because backend returns 403 PRESET_IMMUTABLE"
  artifacts:
    - path: "frontend/src/components/Modal/Modal.jsx"
      provides: "Extended Modal with optional `size='default'|'wide'` prop; default behavior unchanged"
      contains: "size = 'default'"
    - path: "frontend/src/components/Modal/Modal.module.css"
      provides: ".dialog[data-size='wide'] with max-width: 560px; existing .dialog rule unchanged"
      contains: "data-size=\"wide\""
    - path: "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx"
      provides: "Persona Portability section (Export/Import buttons + hidden file input) + extended persona list (holdings string + Edit button for cp_* only) + Edit Modal wiring (HoldingsEditor, Save/Cancel, error banner, PUT mutation) + Import Result Modal (summary + errors disclosure + Done)"
      contains: "queryClient.invalidateQueries({ queryKey: ['personas'] })"
    - path: "frontend/src/pages/Dashboard/tabs/SettingsTab.module.css"
      provides: "Section layout (portabilitySection, personaRow, holdingsString, personaButtonRow, editError, resultModalBody, resultSummary, errorList)"
      contains: ".portabilitySection"
    - path: "frontend/src/pages/Dashboard/tabs/SettingsTab.test.jsx"
      provides: "Vitest: (1) Export button disabled when 0 custom personas, (2) Export fetch parses Content-Disposition filename, (3) Export revokeObjectURL called with 50ms delay, (4) Import JSON parse failure opens result modal with error row, (5) Edit modal opens with HoldingsEditor, (6) empty-Save sends {holdings: null} body, (7) non-empty-Save sends {holdings: [...]}, (8) invalidateQueries called on both Save and Import success"
      contains: "invalidateQueries"
    - path: "tests/importExport.spec.mjs"
      provides: "Playwright E2E: (1) Export triggers download with expected filename, (2) Import uploads a file via FileChooser and result modal shows summary, (3) imported personas appear in Settings list without reload, (4) Edit holdings modal flow — open, edit, save, persist"
      contains: "waitForEvent('download')"
  key_links:
    - from: "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx"
      to: "frontend/src/components/HoldingsEditor/HoldingsEditor.jsx"
      via: "named import (created by plan 10-02)"
      pattern: "import \\{ HoldingsEditor \\}"
    - from: "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx"
      to: "backend PUT /api/personas/:id with nullable holdings"
      via: "useMutation + apiFetch"
      pattern: "holdings: null"
    - from: "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx"
      to: "backend POST /api/personas/import"
      via: "fetch with JSON body (after FileReader.readAsText)"
      pattern: "/api/personas/import"
    - from: "frontend/src/pages/Dashboard/tabs/SettingsTab.jsx"
      to: "backend GET /api/personas/export (raw Response for Content-Disposition access)"
      via: "fetch (NOT apiFetch — apiFetch returns parsed JSON only, lacks headers + blob)"
      pattern: "/api/personas/export"
    - from: "Firefox download-abort pitfall"
      to: "setTimeout(() => URL.revokeObjectURL(url), 50)"
      via: "deferred revoke"
      pattern: "setTimeout.*revokeObjectURL"
---

<objective>
Deliver the Settings-side consumers of the Phase 9 holdings schema and import/export endpoints (PHLD-05 + PIO-05). This plan depends on the `<HoldingsEditor>` component shipped in plan 10-02 and the backend endpoints shipped in Phase 9 (GET `/api/personas/export`, POST `/api/personas/import`, PUT `/api/personas/:id` accepting `{holdings: null|Array}`). It adds: (1) a per-persona holdings display string + "Edit holdings" modal for custom personas, (2) a "Persona Portability" section with Export/Import buttons, (3) an Import result modal, (4) a `size='wide'` prop on the shared `<Modal>` so the Edit holdings dialog has room for the three-column row layout.

Purpose: The wizard (plan 10-02) creates holdings; Settings is where users review, edit, or port them across machines. Both flows use the same HoldingsEditor primitive so validation, layout, and UX stay consistent. Export/Import closes the persona-portability story.

Output: Extended SettingsTab with Persona Portability section + extended persona rows + two modals (Edit holdings, Import result); new SettingsTab.module.css; Modal gains size prop; new Vitest + Playwright E2E coverage.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md
@frontend/src/pages/Dashboard/tabs/SettingsTab.jsx
@frontend/src/components/Modal/Modal.jsx
@frontend/src/components/Modal/Modal.module.css
@frontend/src/components/Button/Button.jsx
@frontend/src/lib/apiClient.js
@frontend/src/lib/hooks/useApi.js
@src/routes/personasImportExport.js
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-02-holdings-editor-wizard-step-debt-01-PLAN.md

<interfaces>
<!-- HoldingsEditor contract (from plan 10-02) -->
```jsx
import { HoldingsEditor } from '../../../components/HoldingsEditor/HoldingsEditor.jsx';
import { isWeightSumValid } from '../../../components/HoldingsEditor/weightSum.js';
// Usage:
//   <HoldingsEditor value={value} onChange={setValue} keys={keys} onKeysChange={setKeys} showValidation />
// Value/keys are parent-owned; value is Array<{ticker:string, weight:number}>, keys is Array<string> (UUIDs).
```

<!-- Backend GET /api/personas/export (src/routes/personasImportExport.js) -->
// Response: 200 application/json with envelope {schemaVersion:1, exportedAt, count, personas:[...custom...]}
// Header: Content-Disposition: attachment; filename="apds-personas-YYYY-MM-DD.json"
// apiFetch wrapper is UNSUITABLE here because it parses JSON body and discards Response.headers.
// Use raw fetch() to access response.blob() + response.headers.get('content-disposition').

<!-- Backend POST /api/personas/import -->
// Body: JSON — either {personas:[...]} envelope or bare [...] array
// Responses:
//   200 {imported, skipped, errors:[{index, name, reason}]}  — success (partial failures OK)
//   413 {error, code:'IMPORT_TOO_LARGE'}                     — > 200 personas
//   422 {error, code:'VALIDATION_ERROR'}                     — envelope shape invalid
// apiFetch is fine here — request + parsed response JSON.

<!-- Backend PUT /api/personas/:id -->
// Body: {name?, description?, capital?, riskTolerance?, investorType?, holdings?: Array|null}
// When holdings: null → clears the field (Phase 9 extended personaUpdateSchema with .nullable())
// When holdings: [...] with weight-sum != 1.0 ± 0.01 → returns 422
// apiFetch is fine here.

<!-- Existing Modal signature (frontend/src/components/Modal/Modal.jsx) -->
```jsx
export function Modal({ isOpen, onClose, title, children, ariaLabelledBy }) { /* ... */ }
```
// Extension adds an optional `size?: 'default' | 'wide'` prop that applies a data-size attribute
// on the dialog div; CSS Modules rule [data-size="wide"] sets max-width: 560px.

<!-- Existing usePersonas (returns parsed persona array) -->
```jsx
export function usePersonas() {
  return useQuery({
    queryKey: ['personas'],
    queryFn: () => apiFetch('/api/personas'),
    staleTime: 10 * 60_000,
  });
}
```
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Extend Modal with `size` prop + build SettingsTab extension (Portability section + persona rows + Edit modal + Import result modal)</name>
  <read_first>
    - frontend/src/components/Modal/Modal.jsx (current 60 lines)
    - frontend/src/components/Modal/Modal.module.css
    - frontend/src/pages/Dashboard/tabs/SettingsTab.jsx (current 80 lines; inline-styled — replace inline styles with CSS Modules)
    - frontend/src/pages/Dashboard/tabs/Tabs.module.css (existing tab-content shared styles — DO NOT break other tabs)
    - frontend/src/lib/hooks/useApi.js (usePersonas contract)
    - frontend/src/lib/apiClient.js (apiFetch wrapper — usable for PUT + POST import, NOT for raw GET export)
    - frontend/src/components/HoldingsEditor/HoldingsEditor.jsx (from 10-02 — shared component)
    - frontend/src/components/HoldingsEditor/weightSum.js (from 10-02 — isWeightSumValid for Save gating)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md (§ SettingsTab extensions — layout + copy; § HoldingsEditor Modal — state matrix; § Import result Modal — visuals + state matrix)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md (§ Pattern 4 Blob Download, § Pattern 5 FileReader Promise, § Pitfall 3 revoke timing, § Pitfall 7 Content-Disposition header, § Pitfall 8 null vs empty array)
  </read_first>
  <behavior>
    - Modal with size="wide": rendered dialog has `data-size="wide"` attribute; Modal without size prop renders without the attribute (backward compatibility)
    - Modal CSS `.dialog[data-size="wide"]` applies `max-width: 560px`
    - Settings "Persona Portability" section renders above the Personas list with heading "Persona Portability", subheading, and Export + Import buttons side-by-side
    - Export button disabled when no custom personas exist; has native title="No custom personas to export"
    - Clicking Export: calls fetch('/api/personas/export'), reads Content-Disposition filename via regex /filename="([^"]+)"/, creates object URL, programmatic <a>.click, cleanup via setTimeout(50, revokeObjectURL)
    - Import button: clicking triggers hidden file input .click(); selecting a file reads via promisified FileReader, JSON.parses, POSTs to /api/personas/import, opens result modal with {imported, skipped, errors}
    - JSON parse failure → result modal opens with errors=[{index:0, name:null, reason:'File is not valid JSON.'}]
    - Network/transport error → result modal opens with errors=[{index:0, name:null, reason:`Network error: …`}]
    - Result modal rendered with <details open={errors.length>0}> containing a <ul> of "Row {n}: {name ?? '(unnamed)'} — {reason}" items
    - Result modal "Done" button closes the modal; queryClient.invalidateQueries({queryKey:['personas']}) fires after a successful POST (NOT on JSON-parse failure since no actual import occurred)
    - Per-persona row for custom personas (id startsWith 'cp_'): shows name + "— Custom" + holdings string + "Edit holdings" button
    - Per-persona row for preset personas: shows name + "— Preset" + NO Edit holdings button and NO holdings string (presets are immutable)
    - Holdings string renders `Holdings: SPY 0.40, TLT 0.30, GLD 0.20, CASH 0.10` (up to 4 tickers); with 5+ tickers: `Holdings: SPY 0.25, TLT 0.20, GLD 0.15 +3 more`; empty holdings: `Holdings: auto — derived from risk profile.`
    - "Edit holdings" click opens a Modal with size="wide", title "Edit holdings: {personaName}", body: HoldingsEditor pre-populated with persona.holdings ?? [], footer: Discard changes + Save holdings
    - Save click: value.length === 0 → PUT body `{holdings: null}`; value.length > 0 && valid sum → PUT body `{holdings: value}`; out-of-tolerance → Save button disabled (HoldingsEditor readout shows amber)
    - Save success → modal closes + queryClient.invalidateQueries fires
    - Save 4xx/5xx → red error banner inside modal body; modal stays open; inputs remain editable
    - Weight precision in display: always 2 decimals (`0.40`, never `0.4`)
  </behavior>
  <action>
**Step A — Write Vitest tests FIRST (RED)**

1. Create `frontend/src/pages/Dashboard/tabs/SettingsTab.test.jsx` with test cases matching the behavior list. Use `@testing-library/react`, `userEvent`, `vi.mock('../../../lib/apiClient.js', ...)` to stub apiFetch, and `global.fetch = vi.fn(...)` to stub raw fetch for export. Use a fake QueryClient + `vi.spyOn(client, 'invalidateQueries')` to assert cache invalidation. Test skeleton:

```jsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../../lib/apiClient.js', () => ({
  apiFetch: vi.fn(),
}));

import { apiFetch } from '../../../lib/apiClient.js';
import { SettingsTab } from './SettingsTab.jsx';

function renderWithClient(ui, { personas = [] } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  // Seed the personas query so usePersonas returns immediately.
  client.setQueryData(['personas'], personas);
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  return {
    client,
    invalidateSpy,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

describe('SettingsTab — Persona Portability', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    if (global.fetch && vi.isMockFunction(global.fetch)) global.fetch.mockRestore?.();
  });

  it('Export button is disabled when no custom personas exist', () => {
    renderWithClient(<SettingsTab />, { personas: [{ id: 'retail', name: 'Retail' }] });
    const btn = screen.getByRole('button', { name: /export personas/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', expect.stringMatching(/no custom personas/i));
  });

  it('Export button enabled and triggers fetch+download when custom personas exist', async () => {
    const mockBlob = new Blob(['{"personas":[]}'], { type: 'application/json' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-disposition': 'attachment; filename="apds-personas-2026-04-19.json"' }),
      blob: async () => mockBlob,
    });
    // Stub URL.createObjectURL + revokeObjectURL
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.useFakeTimers();

    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine', holdings: [{ ticker: 'SPY', weight: 1.0 }] }],
    });
    const btn = screen.getByRole('button', { name: /export personas/i });
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(btn);

    expect(global.fetch).toHaveBeenCalledWith('/api/personas/export', expect.objectContaining({ headers: expect.any(Object) }));
    expect(createSpy).toHaveBeenCalled();

    // Advance 50ms → revokeObjectURL fires
    await vi.advanceTimersByTimeAsync(60);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url');
    vi.useRealTimers();
  });

  it('Import JSON parse failure opens result modal with error row', async () => {
    renderWithClient(<SettingsTab />, { personas: [{ id: 'cp_1', name: 'Mine' }] });
    const input = document.querySelector('input[type="file"]');
    const file = new File(['not json {{{'], 'bad.json', { type: 'application/json' });
    // Fire change event
    await userEvent.upload(input, file);
    expect(await screen.findByRole('heading', { name: /import result/i })).toBeInTheDocument();
    expect(screen.getByText(/File is not valid JSON/i)).toBeInTheDocument();
  });

  it('Edit holdings modal opens with HoldingsEditor pre-populated', async () => {
    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine', holdings: [{ ticker: 'SPY', weight: 0.60 }, { ticker: 'TLT', weight: 0.40 }] }],
    });
    await userEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    expect(await screen.findByRole('heading', { name: /Edit holdings: Mine/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/ticker for row 1/i)).toHaveValue('SPY');
  });

  it('empty-Save sends {holdings: null} and invalidates personas query', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_1', name: 'Mine', holdings: null });
    const { invalidateSpy } = renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine', holdings: [{ ticker: 'SPY', weight: 1.0 }] }],
    });
    await userEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    // Remove the only row → empty state
    await userEvent.click(screen.getByRole('button', { name: /remove spy row/i }));
    await userEvent.click(screen.getByRole('button', { name: /save holdings/i }));
    // Wrap BOTH assertions in the same vi.waitFor so they share deterministic timing
    // (fixes WARNING 4 from the checker — previously invalidateSpy could race ahead of apiFetch
    // being observable, or vice versa, on slow test runners).
    await vi.waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/api/personas/cp_1', expect.objectContaining({
        method: 'PUT',
        body: expect.stringContaining('"holdings":null'),
      }));
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });
  });

  it('non-empty-Save sends {holdings: [...]}', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_1' });
    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine', holdings: [{ ticker: 'SPY', weight: 1.0 }] }],
    });
    await userEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    await userEvent.click(screen.getByRole('button', { name: /save holdings/i }));
    await vi.waitFor(() => {
      const call = apiFetch.mock.calls.find((c) => c[0] === '/api/personas/cp_1');
      expect(call).toBeDefined();
      const body = JSON.parse(call[1].body);
      expect(body.holdings).toEqual([{ ticker: 'SPY', weight: 1.0 }]);
      expect(body.holdings).not.toBeNull();
    });
  });

  it('preset personas do NOT show Edit holdings button', () => {
    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'retail', name: 'Retail' }, { id: 'cp_1', name: 'Mine' }],
    });
    const editButtons = screen.queryAllByRole('button', { name: /edit holdings/i });
    expect(editButtons).toHaveLength(1); // only cp_1
  });

  it('Modal size="wide" applies data-size attribute', () => {
    // Indirect via opening Edit holdings and asserting the dialog has data-size=wide
    renderWithClient(<SettingsTab />, { personas: [{ id: 'cp_1', name: 'Mine' }] });
    userEvent.click(screen.getByRole('button', { name: /edit holdings/i })).then(() => {
      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog).toHaveAttribute('data-size', 'wide');
    });
  });
});
```

2. Run: `cd frontend && npm test -- SettingsTab.test --run` — MUST FAIL.

**Step B — Extend Modal (minimal change)**

3. Edit `frontend/src/components/Modal/Modal.jsx`:

```jsx
export function Modal({ isOpen, onClose, title, children, ariaLabelledBy, size = 'default' }) {
  // ... existing body unchanged ...
  return (
    <div className={styles.overlay} onClick={onClose} data-testid="modal-overlay">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        data-size={size === 'wide' ? 'wide' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ... title + children unchanged ... */}
      </div>
    </div>
  );
}
```

4. Edit `frontend/src/components/Modal/Modal.module.css` — append rule:

```css
.dialog[data-size="wide"] {
  max-width: 560px;
}
```

**Step C — Create SettingsTab.module.css**

5. Create `frontend/src/pages/Dashboard/tabs/SettingsTab.module.css`:

```css
.tabContent {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.section {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.sectionHeading {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text-primary);
}

.sectionSubheading {
  margin: 0;
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.4;
}

.portabilityButtons {
  display: flex;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.personaList {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.personaRow {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.personaHeader {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
}

.personaLabel {
  color: var(--text-muted);
}

.holdingsString {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
  line-height: 1.4;
}

.holdingsStringEmpty {
  margin: 0;
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.4;
}

.personaButtonRow {
  display: flex;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

.editModalBody {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.editHelperText {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);
}

.editError {
  margin: 0;
  padding: var(--space-3);
  background: color-mix(in srgb, var(--destructive) 15%, transparent);
  border: 1px solid var(--destructive);
  border-radius: 8px;
  color: var(--destructive);
  font-size: 14px;
  line-height: 1.4;
}

.editModalFooter {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.resultModalBody {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.resultSummary {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.resultSuccess {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--stress-calm);
}

.errorList {
  margin: 0;
  padding-left: var(--space-5);
  max-height: 280px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.errorItem {
  font-size: 12px;
  line-height: 1.4;
  color: var(--text-primary);
}

.resultModalFooter {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--space-3);
}
```

**Step D — Replace SettingsTab.jsx**

6. Replace `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` with the extended implementation:

```jsx
import { useRef, useState, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../../../store/appStore.js';
import { usePersonas, useVersion } from '../../../lib/hooks/useApi.js';
import { apiFetch } from '../../../lib/apiClient.js';
import { Button } from '../../../components/Button/Button.jsx';
import { Modal } from '../../../components/Modal/Modal.jsx';
import { HoldingsEditor } from '../../../components/HoldingsEditor/HoldingsEditor.jsx';
import { isWeightSumValid } from '../../../components/HoldingsEditor/weightSum.js';
import { IconInfo } from '../../../icons/index.jsx';
import tabStyles from './Tabs.module.css';
import styles from './SettingsTab.module.css';

/*
 * SettingsTab — theme toggle, Persona Portability (Export/Import), personas list
 * with per-persona holdings display + Edit modal, and /api/version info.
 *
 * PHLD-05 — Edit holdings modal uses the shared HoldingsEditor; Save maps
 * empty rows to {holdings: null} (explicit clear via nullable schema).
 *
 * PIO-05 — Export fetches /api/personas/export as raw Response (apiFetch
 * cannot expose Content-Disposition); Import uses FileReader + JSON.parse +
 * POST /api/personas/import; result modal surfaces {imported, skipped, errors}.
 *
 * Firefox download quirk (Bugzilla 939510): revokeObjectURL is deferred 50ms
 * so the browser finishes initiating the download before the blob URL is
 * invalidated.
 */

const REVOKE_DELAY_MS = 50;
const CUSTOM_ID_PREFIX = 'cp_';

function isCustomPersona(p) {
  return String(p?.id || '').startsWith(CUSTOM_ID_PREFIX);
}

function formatWeight(w) {
  const n = Number(w);
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

function buildHoldingsString(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    return { text: 'Holdings: auto — derived from risk profile.', empty: true };
  }
  const MAX = 4;
  if (holdings.length <= MAX) {
    const parts = holdings.map((h) => `${String(h.ticker).toUpperCase()} ${formatWeight(h.weight)}`);
    return { text: `Holdings: ${parts.join(', ')}`, empty: false };
  }
  const first = holdings.slice(0, 3);
  const remaining = holdings.length - 3;
  const parts = first.map((h) => `${String(h.ticker).toUpperCase()} ${formatWeight(h.weight)}`);
  return { text: `Holdings: ${parts.join(', ')} +${remaining} more`, empty: false };
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsText(file);
  });
}

function parseContentDispositionFilename(header) {
  if (!header) return null;
  const match = header.match(/filename="([^"]+)"/);
  return match?.[1] || null;
}

export function SettingsTab() {
  const theme = useAppStore((s) => s.ui.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const { data: personas } = usePersonas();
  const { data: version } = useVersion();
  const queryClient = useQueryClient();

  const customPersonas = useMemo(
    () => (Array.isArray(personas) ? personas.filter(isCustomPersona) : []),
    [personas]
  );

  // ─── Edit holdings modal state ─────────────────────────────────────
  const [editTarget, setEditTarget] = useState(null); // persona object or null
  const [editValue, setEditValue] = useState([]);
  const [editKeys, setEditKeys] = useState([]);
  const [editError, setEditError] = useState(null);

  function openEdit(persona) {
    const initial = Array.isArray(persona.holdings) ? persona.holdings : [];
    setEditTarget(persona);
    setEditValue(initial);
    setEditKeys(initial.map(() => crypto.randomUUID()));
    setEditError(null);
  }
  function closeEdit() {
    setEditTarget(null);
    setEditValue([]);
    setEditKeys([]);
    setEditError(null);
  }

  const saveMutation = useMutation({
    mutationFn: async ({ personaId, body }) =>
      apiFetch(`/api/personas/${encodeURIComponent(personaId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personas'] });
      closeEdit();
    },
    onError: (err) => {
      setEditError(err?.message || 'Could not save — please try again.');
    },
  });

  function handleSaveHoldings() {
    if (!editTarget) return;
    setEditError(null);
    const body = editValue.length === 0
      ? { holdings: null }            // PHLD-05: empty rows → explicit clear (null, NOT empty array)
      : { holdings: editValue };
    saveMutation.mutate({ personaId: editTarget.id, body });
  }

  const editSaveDisabled =
    saveMutation.isPending ||
    (editValue.length > 0 && !isWeightSumValid(editValue));

  // ─── Import/Export state ────────────────────────────────────────────
  const fileInputRef = useRef(null);
  const [resultModal, setResultModal] = useState(null); // { imported, skipped, errors } | null
  const [resultBanner, setResultBanner] = useState(null); // string | null (413/422 banner)
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      const response = await fetch('/api/personas/export', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Export failed: ${response.status}`);
      const dispositionHeader = response.headers?.get?.('content-disposition') || '';
      const parsedName = parseContentDispositionFilename(dispositionHeader);
      const filename =
        parsedName || `apds-personas-${new Date().toISOString().slice(0, 10)}.json`;

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      // Firefox Bugzilla 939510: defer revoke so download actually initiates.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsExporting(false);
    }
  }

  function openImportPicker() {
    fileInputRef.current?.click();
  }

  async function handleImportChange(event) {
    const file = event.target?.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setResultBanner(null);
    try {
      const text = await readFileAsText(file);
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        setResultModal({
          imported: 0,
          skipped: 0,
          errors: [{ index: 0, name: null, reason: 'File is not valid JSON.' }],
        });
        return;
      }
      try {
        const summary = await apiFetch('/api/personas/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed),
        });
        setResultModal({
          imported: summary?.imported ?? 0,
          skipped: summary?.skipped ?? 0,
          errors: Array.isArray(summary?.errors) ? summary.errors : [],
        });
        queryClient.invalidateQueries({ queryKey: ['personas'] });
      } catch (apiErr) {
        // Surface 413/422 as a banner above the result modal; still open modal.
        if (apiErr?.status === 413) {
          setResultBanner('File too large — maximum 200 personas per import.');
        } else if (apiErr?.status === 422) {
          setResultBanner('File shape invalid — expected {personas: [...]} or an array.');
        }
        setResultModal({
          imported: 0,
          skipped: 0,
          errors: [{ index: 0, name: null, reason: apiErr?.message || 'Import failed.' }],
        });
      }
    } catch (err) {
      setResultModal({
        imported: 0,
        skipped: 0,
        errors: [
          { index: 0, name: null, reason: `Network error: ${err?.message || 'unknown'}` },
        ],
      });
    } finally {
      // Always clear input so same-file re-upload triggers a fresh change event.
      if (event.target) event.target.value = '';
      setIsImporting(false);
    }
  }

  function closeResultModal() {
    setResultModal(null);
    setResultBanner(null);
  }

  // ─── Render ─────────────────────────────────────────────────────────
  const customCount = customPersonas.length;

  return (
    <div
      id="tabpanel-settings"
      role="tabpanel"
      aria-labelledby="tab-settings"
      className={`${tabStyles.tabContent} ${styles.tabContent}`}
    >
      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>Theme</h3>
        <div>
          <Button variant="secondary" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          </Button>
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>Persona Portability</h3>
        <p className={styles.sectionSubheading}>
          Export your custom personas as a JSON file, or import a previously exported file.
        </p>
        <div className={styles.portabilityButtons}>
          <Button
            variant="secondary"
            onClick={handleExport}
            disabled={customCount === 0 || isExporting}
            isLoading={isExporting}
            title={customCount === 0 ? 'No custom personas to export' : undefined}
          >
            Export personas
          </Button>
          <Button
            variant="secondary"
            onClick={openImportPicker}
            disabled={isImporting}
            isLoading={isImporting}
          >
            Import personas
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleImportChange}
            data-testid="persona-import-input"
          />
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>Personas ({personas?.length || 0})</h3>
        <ul className={styles.personaList}>
          {Array.isArray(personas) &&
            personas.map((p) => {
              const custom = isCustomPersona(p);
              const { text, empty } = custom ? buildHoldingsString(p.holdings) : { text: null, empty: true };
              return (
                <li key={p.id} className={styles.personaRow}>
                  <div className={styles.personaHeader}>
                    <strong>{p.name}</strong>
                    <span className={styles.personaLabel}>
                      — {custom ? 'Custom' : 'Preset'}
                    </span>
                  </div>
                  {custom && (
                    <>
                      <p className={empty ? styles.holdingsStringEmpty : styles.holdingsString}>
                        {text}
                      </p>
                      <div className={styles.personaButtonRow}>
                        <Button variant="secondary" onClick={() => openEdit(p)}>
                          Edit holdings
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
        </ul>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>About</h3>
        <p style={{ margin: 0 }}>
          Build hash: <span className="mono">{version?.buildHash || '…'}</span>
        </p>
        {version?.startedAt && (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            Server started: {version.startedAt}
          </p>
        )}
      </section>

      {/* Edit holdings modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={closeEdit}
        title={editTarget ? `Edit holdings: ${editTarget.name}` : ''}
        ariaLabelledBy="edit-holdings-title"
        size="wide"
      >
        <div className={styles.editModalBody}>
          {editError && <p className={styles.editError} role="alert">Could not save — {editError}</p>}
          <HoldingsEditor
            value={editValue}
            onChange={setEditValue}
            keys={editKeys}
            onKeysChange={setEditKeys}
            showValidation={true}
          />
          <p className={styles.editHelperText}>
            Weights must sum to 1.00 to save changes, or clear all rows to use the auto-derived allocation.
          </p>
          <div className={styles.editModalFooter}>
            <Button variant="secondary" onClick={closeEdit} disabled={saveMutation.isPending}>
              Discard changes
            </Button>
            <Button
              variant="primary"
              onClick={handleSaveHoldings}
              disabled={editSaveDisabled}
              isLoading={saveMutation.isPending}
            >
              Save holdings
            </Button>
          </div>
        </div>
      </Modal>

      {/* Import result modal */}
      <Modal
        isOpen={Boolean(resultModal)}
        onClose={closeResultModal}
        title="Import result"
        ariaLabelledBy="import-result-title"
      >
        <div className={styles.resultModalBody}>
          {resultBanner && <p className={styles.editError} role="alert">{resultBanner}</p>}
          {resultModal && (
            <>
              {resultModal.errors.length === 0 && resultModal.imported > 0 ? (
                <div className={styles.resultSuccess}>
                  <IconInfo size={24} color="currentColor" />
                  <p className={styles.resultSummary}>All {resultModal.imported} personas imported successfully.</p>
                </div>
              ) : (
                <p className={styles.resultSummary}>
                  Imported: {resultModal.imported} · Skipped: {resultModal.skipped}
                </p>
              )}
              {resultModal.errors.length > 0 && (
                <details open>
                  <summary>Errors ({resultModal.errors.length})</summary>
                  <ul className={styles.errorList}>
                    {resultModal.errors.map((e, idx) => (
                      <li key={idx} className={styles.errorItem}>
                        Row {Number.isFinite(e.index) ? e.index + 1 : idx + 1}: {e.name || '(unnamed)'} — {e.reason}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
          <div className={styles.resultModalFooter}>
            <Button variant="primary" onClick={closeResultModal}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
```

**Step E — Re-run Vitest**

7. `cd frontend && npm test -- SettingsTab.test --run` — all cases must PASS. Also run the full frontend suite to confirm no regression: `cd frontend && npm test -- --run`.
  </action>
  <verify>
    <automated>cd frontend && npm test -- --run</automated>
  </verify>
  <acceptance_criteria>
    - grep `size = 'default'` in `frontend/src/components/Modal/Modal.jsx` matches once (default prop value)
    - grep `data-size={size === 'wide'` in `frontend/src/components/Modal/Modal.jsx` matches once
    - grep `data-size="wide"` in `frontend/src/components/Modal/Modal.module.css` matches once (max-width rule)
    - grep `size="wide"` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once (Edit modal usage)
    - grep `holdings: null` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once (PHLD-05 empty-Save semantic)
    - grep `setTimeout.*revokeObjectURL` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once (Firefox fix)
    - grep `REVOKE_DELAY_MS = 50` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once
    - grep `readFileAsText` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches at least twice (def + call — promisified)
    - grep `filename="\(\[^"\]+\)"` or `/filename="([^"]+)"/` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once
    - grep `invalidateQueries\(\s*\{\s*queryKey:\s*\[['"]personas['"]\]` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches at least twice (Save + Import success paths)
    - grep `/api/personas/export` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once
    - grep `/api/personas/import` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches once
    - grep `startsWith\('cp_'\)` or `CUSTOM_ID_PREFIX` in `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` matches at least twice (isCustomPersona helper + usage)
    - `frontend/src/pages/Dashboard/tabs/SettingsTab.module.css` exists with `.portabilityButtons`, `.personaRow`, `.holdingsString`, `.editModalBody`, `.resultModalBody` classes
    - `frontend/src/pages/Dashboard/tabs/SettingsTab.test.jsx` exists with at least 8 `it(` cases
    - `cd frontend && npm test -- --run` exits 0 (full suite green — no regression)
  </acceptance_criteria>
  <done>Modal supports size='wide'; SettingsTab has Persona Portability section with working Export (raw fetch + Content-Disposition parse + 50ms-deferred revoke), working Import (FileReader promisified + POST + result modal + cache invalidation); per-persona rows show holdings string for custom personas with Edit button; Edit modal pre-populates HoldingsEditor, empty-save sends {holdings:null}, non-empty-save sends {holdings:[...]}, errors surface as red banner; preset personas have no Edit button. Full Vitest suite green.</done>
</task>

<task type="auto">
  <name>Task 2: Playwright E2E — tests/importExport.spec.mjs covering Export, Import, and Edit holdings flows</name>
  <read_first>
    - tests/personaImportExport.spec.mjs (Phase 9 reference for Playwright request + API contract validation patterns)
    - tests/personas.spec.mjs (existing Personas tab spec — pattern for Settings tab navigation)
    - tests/dashboard.spec.mjs (tab navigation pattern)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md (§ Example 4 Playwright Import, § Example 5 Playwright Export Download, § Pitfall 10 hidden file input)
    - frontend/src/pages/Dashboard/tabs/SettingsTab.jsx (from Task 1 — selectors for buttons + modals)
  </read_first>
  <action>
1. Create `tests/importExport.spec.mjs`:

```javascript
import { test, expect, request } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:5000';

// Module-level registry of personas we created during this suite — cleaned up in afterAll
// per WARNING 6 from the checker (matches Phase 9 pattern in tests/personaImportExport.spec.mjs).
const createdPersonaIds = new Set();

/*
 * tests/importExport.spec.mjs — PIO-05 export/import UI + PHLD-05 Edit holdings.
 *
 * Covers:
 *   (1) Export triggers a download with Content-Disposition filename
 *   (2) Import uploads a JSON envelope and the result modal shows a summary
 *   (3) Imported personas appear in the Settings list without a page reload
 *   (4) Edit holdings modal → Save → holdings persist
 *   (5) Edit holdings modal → empty save → holdings cleared (backend returns holdings=null/absent)
 */

async function ensureAtLeastOneCustomPersona() {
  // Phase 9 route: POST /api/personas creates a cp_* persona.
  const api = await request.newContext({ baseURL: BASE });
  const res = await api.post('/api/personas', {
    data: {
      name: `E2E Pre-seed ${Date.now()}`,
      capital: 1_000_000,
      riskTolerance: 'moderate',
      investorType: 'retail',
    },
  });
  if (!res.ok()) {
    const body = await res.text();
    throw new Error(`Pre-seed persona failed ${res.status()}: ${body}`);
  }
  const persona = await res.json();
  if (persona?.id) createdPersonaIds.add(persona.id);
  return persona;
}

async function gotoSettings(page) {
  await page.goto('/');
  // Activate Settings tab (tab role pattern from Phase 8)
  await page.getByRole('tab', { name: /settings/i }).click();
  await expect(page.getByRole('heading', { name: /Persona Portability/i })).toBeVisible();
}

test.describe('Settings — PIO-05 Export / Import', () => {
  // WARNING 6: clean up every persona we touched in this suite (matches Phase 9 pattern).
  // Covers both (a) personas we created explicitly (tracked via createdPersonaIds) AND
  // (b) personas the import flow created server-side (best-effort cleanup by name prefix).
  test.afterAll(async () => {
    const api = await request.newContext({ baseURL: BASE });
    // (a) Delete tracked ids first — deterministic cleanup for personas we created.
    for (const id of createdPersonaIds) {
      try {
        await api.delete(`/api/personas/${encodeURIComponent(id)}`);
      } catch {
        // Persona may already be gone if a test deleted it; ignore.
      }
    }
    // (b) Best-effort sweep for import-created personas (ids not exposed to the test).
    try {
      const listRes = await api.get('/api/personas');
      if (listRes.ok()) {
        const personas = await listRes.json();
        const toDelete = (Array.isArray(personas) ? personas : []).filter(
          (p) =>
            String(p?.id || '').startsWith('cp_') &&
            /^E2E |^\(imported\) E2E /.test(String(p?.name || ''))
        );
        for (const p of toDelete) {
          try {
            await api.delete(`/api/personas/${encodeURIComponent(p.id)}`);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // Network hiccup during cleanup — acceptable.
    }
  });

  test('(1) Export personas triggers a JSON file download', async ({ page }) => {
    await ensureAtLeastOneCustomPersona();
    await gotoSettings(page);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /export personas/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/apds-personas-\d{4}-\d{2}-\d{2}\.json/);
    // Verify content is valid JSON with expected shape
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const content = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    expect(content).toHaveProperty('personas');
    expect(Array.isArray(content.personas)).toBe(true);
  });

  test('(2) Import a valid JSON file shows result modal with summary', async ({ page }) => {
    await gotoSettings(page);
    const envelope = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      count: 1,
      personas: [
        {
          name: `E2E Import ${Date.now()}`,
          capital: 500_000,
          riskTolerance: 'conservative',
          investorType: 'retail',
        },
      ],
    };
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /import personas/i }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: 'test-personas.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(envelope), 'utf8'),
    });
    await expect(page.getByRole('heading', { name: /import result/i })).toBeVisible();
    await expect(page.getByText(/Imported: 1/i)).toBeVisible();
  });

  test('(3) Imported personas appear in Settings list without page reload', async ({ page }) => {
    await gotoSettings(page);
    const uniqueName = `E2E ListRefresh ${Date.now()}`;
    const envelope = {
      personas: [
        {
          name: uniqueName,
          capital: 250_000,
          riskTolerance: 'moderate',
          investorType: 'retail',
        },
      ],
    };
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /import personas/i }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: 'refresh.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(envelope), 'utf8'),
    });
    await page.getByRole('button', { name: /done/i }).click();
    // Without any reload, the Settings personas list now includes the imported name.
    await expect(page.getByText(uniqueName)).toBeVisible({ timeout: 5000 });
  });

  test('(4) Edit holdings modal Save persists holdings (non-empty)', async ({ page }) => {
    const created = await ensureAtLeastOneCustomPersona();
    await gotoSettings(page);
    // Find the row for our just-created persona and click its Edit button
    const row = page.locator('li', { hasText: created.name });
    await row.getByRole('button', { name: /edit holdings/i }).click();
    await expect(page.getByRole('heading', { name: new RegExp(`Edit holdings: ${created.name}`, 'i') })).toBeVisible();
    // If persona has no holdings, HoldingsEditor starts empty. Add a row with SPY 1.00.
    await page.getByRole('button', { name: /^\+ add holding$/i }).click();
    await page.getByLabel(/ticker for row 1/i).fill('SPY');
    await page.getByLabel(/weight for row 1/i).fill('1');
    await expect(page.getByText(/weights sum to 1\.00/i)).toBeVisible();
    await page.getByRole('button', { name: /save holdings/i }).click();
    // Modal should close
    await expect(page.getByRole('heading', { name: /Edit holdings:/i })).not.toBeVisible();
    // Verify via API
    const api = await request.newContext({ baseURL: BASE });
    const list = await api.get('/api/personas');
    const personas = await list.json();
    const mine = personas.find((p) => p.id === created.id);
    expect(mine.holdings).toBeDefined();
    expect(Array.isArray(mine.holdings)).toBe(true);
    expect(mine.holdings[0].ticker).toBe('SPY');
    expect(mine.holdings[0].weight).toBeCloseTo(1.0, 2);
  });

  test('(5) Edit holdings empty save clears holdings (sends {holdings:null})', async ({ page }) => {
    // Create a persona with holdings first
    const api = await request.newContext({ baseURL: BASE });
    const createRes = await api.post('/api/personas', {
      data: {
        name: `E2E ClearHoldings ${Date.now()}`,
        capital: 100_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 1.0 }],
      },
    });
    const persona = await createRes.json();
    if (persona?.id) createdPersonaIds.add(persona.id);
    await gotoSettings(page);
    const row = page.locator('li', { hasText: persona.name });
    await row.getByRole('button', { name: /edit holdings/i }).click();
    // Remove the single row — HoldingsEditor now empty
    await page.getByRole('button', { name: /remove spy row/i }).click();
    // Save (empty state is valid — fallback chain)
    await page.getByRole('button', { name: /save holdings/i }).click();
    // Verify via API — holdings should now be absent or null
    const list = await api.get('/api/personas');
    const personas = await list.json();
    const mine = personas.find((p) => p.id === persona.id);
    expect(mine.holdings == null).toBe(true); // null OR absent — either acceptable post-clear
  });
});
```

2. Run: `npm run build --prefix frontend && npx playwright test tests/importExport.spec.mjs --reporter=line`. All 5 cases must pass. Also rerun existing specs to confirm no regression: `npx playwright test tests/e2e.spec.mjs tests/personas.spec.mjs tests/personaImportExport.spec.mjs --reporter=line`.

Note: If the actual dev server address differs from port 5000, set `BASE_URL` env var. If certain selectors (button labels, aria-labels) deviate from what SettingsTab renders, the executor MUST reconcile with the actual DOM before declaring the task done.
  </action>
  <verify>
    <automated>npm run build --prefix frontend && npx playwright test tests/importExport.spec.mjs --reporter=line</automated>
  </verify>
  <acceptance_criteria>
    - `tests/importExport.spec.mjs` exists and contains exactly 5 `test(` cases named matching patterns `(1) Export`, `(2) Import`, `(3) Imported personas`, `(4) Edit holdings`, `(5) Edit holdings empty save`
    - grep `waitForEvent\('download'\)` in `tests/importExport.spec.mjs` matches at least once
    - grep `waitForEvent\('filechooser'\)` in `tests/importExport.spec.mjs` matches at least twice
    - grep `setFiles\(\{` in `tests/importExport.spec.mjs` matches at least twice (uses buffer approach, not on-disk fixtures)
    - grep `test\.afterAll` in `tests/importExport.spec.mjs` matches exactly once (WARNING 6 — cleanup hook)
    - grep `api\.delete\(` or `api.delete(` in `tests/importExport.spec.mjs` matches at least once (persona cleanup path)
    - grep `createdPersonaIds` in `tests/importExport.spec.mjs` matches at least three times (module-level Set def + populate sites + afterAll consumer)
    - `npx playwright test tests/importExport.spec.mjs --reporter=line` exits 0 (all 5 cases pass, afterAll cleanup succeeds)
    - `npx playwright test tests/e2e.spec.mjs tests/personas.spec.mjs tests/personaImportExport.spec.mjs --reporter=line` exits 0 (no regression in existing Phase 8/9 specs)
  </acceptance_criteria>
  <done>Playwright E2E asserts PIO-05 export download works with proper filename, PIO-05 import flow round-trips through the result modal AND the Settings list refreshes without reload, PHLD-05 Edit holdings modal persists both non-empty and empty (cleared) states. No regression in Phase 8/9 specs.</done>
</task>

</tasks>

<verification>
Phase-10-03 verification checklist:
1. `cd frontend && npm test -- --run` — full frontend unit suite green (SettingsTab Vitest + all prior)
2. `npx playwright test tests/importExport.spec.mjs --reporter=line` — all 5 E2E cases green
3. `npx playwright test --reporter=line` — full E2E suite green (including Phase 8/9 regression)
4. Manual smoke test:
   a. Open dashboard → Settings tab → verify "Persona Portability" section renders with Export + Import buttons
   b. Click Export → browser downloads `apds-personas-YYYY-MM-DD.json`; open it and confirm `{personas: [...]}` envelope
   c. Click Import → file picker → select the just-exported JSON → result modal opens showing `Imported: N · Skipped: M`; close via Done; new (duplicate-named-with-suffix) entries appear in Settings list without a reload
   d. Click Edit holdings on a custom persona → modal opens 560px wide → remove all rows → readout goes muted → Save → modal closes → persona row now reads "Holdings: auto — derived from risk profile."
   e. Click Edit holdings again → add SPY 0.60, TLT 0.40 → readout green → Save → row refreshes with "Holdings: SPY 0.60, TLT 0.40"
   f. Click Edit holdings → add SPY 0.50 → readout amber "Weights sum to 0.50 (needs 1.00 ±0.01)" → Save disabled; fix to 1.00 → Save enabled
5. Grep invariants:
   - `grep -n "holdings: null" frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` — matches once (PHLD-05 empty-save semantic)
   - `grep -n "setTimeout.*revokeObjectURL" frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` — matches once (Firefox fix)
   - `grep -n "/api/personas/export" frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` — matches once
   - `grep -n "/api/personas/import" frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` — matches once
   - `grep -n "data-size" frontend/src/components/Modal/` — matches (Modal size prop)
</verification>

<success_criteria>
- Modal gains a non-breaking `size='wide'` prop with CSS Modules data-size attribute styling
- SettingsTab shows Persona Portability section with working Export (Content-Disposition filename + 50ms-deferred revoke) and Import (promisified FileReader + JSON.parse + POST + result modal + cache invalidation)
- Custom persona rows show holdings string (up to 4 tickers + "+N more"), empty state copy, and Edit holdings button
- Preset persona rows show NO Edit holdings button (backend 403 PRESET_IMMUTABLE, prevented client-side too)
- Edit modal: empty value.length === 0 on Save → {holdings: null}; non-empty valid → {holdings: [...]}; 4xx/5xx → red banner + modal stays open
- Save success + Import success both invalidate ['personas'] queryKey so Settings list refreshes without reload
- Vitest suite ≥ 8 cases, Playwright suite = 5 cases, all green
- No regression in Phase 8 (wizard, dashboard, personas) or Phase 9 (personaImportExport) specs
- PHLD-05 + PIO-05 requirements traceably satisfied
</success_criteria>

<output>
After completion, create `.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-03-settings-edit-import-export-SUMMARY.md` with:
- Tasks executed (Task 1 + Task 2)
- Git commits (RED/GREEN cycle for Task 1 + commit for Task 2)
- Files touched and LOC delta
- Test counts: SettingsTab (N cases), importExport (5 cases)
- Mapping to PHLD-05 + PIO-05 requirements
- Key decisions (inline styles replaced with CSS Modules; Modal size prop chosen over `className` override)
- Any deviations (e.g. label text mismatches during E2E discovery)
</output>
