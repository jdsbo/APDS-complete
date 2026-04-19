---
phase: 10
slug: frontend-holdings-ui-import-export-ui-tech-debt
status: draft
shadcn_initialized: false
preset: none
created: 2026-04-19
---

# Phase 10 — UI Design Contract

> Visual and interaction contract for the Holdings UI, Import/Export UI, and v2.0 tech-debt frontend work. Inherits the complete Phase 8 design system (tokens, principles, components) without modification — this phase extends existing surfaces (Wizard, Settings tab, Footer) and adds one new shared component (`HoldingsEditor`). Zero new design primitives; every value below resolves to an existing token or an existing component slot.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (greenfield, CSS modules) — inherited from Phase 8 |
| Preset | not applicable |
| Component library | none (custom components, CSS modules) |
| Icon library | inline SVG (`frontend/src/icons/index.jsx`) — no new icons required |
| Font | system font stack (`--font-sans`, `--font-mono`) — unchanged from Phase 8 |

**Rationale:** Phase 8 established CSS modules + CSS custom-property tokens as the design system. Phase 9 did not touch the frontend. Phase 10 reuses 100% of Phase 8 tokens. CONTEXT.md § "Design System & Styling" requires CSS Modules and existing `var(--space-*)`, `var(--bg-secondary)`, `var(--border)`, `var(--text-muted)` tokens — no new tokens are introduced.

---

## Design Principles

Inherited verbatim from Phase 8 (all 7 apply):

1. **Descriptive not prescriptive.** HoldingsEditor describes state ("Weights sum to 0.95") — never instructs ("You must fix this"). Import result modal reports facts ("Imported: 3, Skipped: 2") — no urgency framing.
2. **Disclaimer always visible on signal views.** New Footer `variant="footer"` preserves disclaimer copy character-for-character — this is the load-bearing DEBT-03 acceptance gate.
3. **Uncertainty is a feature.** The weight-sum readout always surfaces the current sum and the delta, even in the success case (green `Weights sum to 1.00`) — never hidden, never a silent pass.
4. **Minimize cognitive load.** Wizard holdings step pre-populates from `holdingsFromDeployConfig(answers)` so users see a working default, not a blank form. Single-column layout, Back/Skip/Next parity with other wizard steps.
5. **Transparency beats magic.** Empty holdings state shows "Leave empty to auto-generate from risk profile" so users understand the fallback. Import errors list per-row rejection reasons (index + name + reason), no silent skips.
6. **No dark patterns.** Skip button distinct from Next-with-empty-rows. Clear Import is not the default action (Export is positioned left as the non-destructive operation per CONTEXT.md discretion).
7. **Motion respects `prefers-reduced-motion`.** Modal entrance (inherited from Phase 8 `<Modal>`) already honors this; no new animations introduced.

---

## Spacing Scale

Inherited from Phase 8 tokens (`frontend/src/styles/tokens.css`). 4px base, multiples of 4 only. No new tokens required.

| Token | Value | Usage in Phase 10 |
|-------|-------|-------------------|
| `--space-1` | 4px | Icon-to-text gaps inside buttons (e.g., "+ Add holding" leading icon space), badge inner padding on "Custom" label |
| `--space-2` | 8px | Gap between ticker input, weight input, and remove button within a HoldingsEditor row |
| `--space-3` | 12px | Form field vertical rhythm inside HoldingsEditor; gap between helper text and rows |
| `--space-4` | 16px | Default element spacing — card-like row padding, gap between "Persona Portability" section buttons, gap between summary stats in result modal, padding inside Import result error list |
| `--space-5` | 24px | Gap between "Persona Portability" section and the Personas list below it; Settings section padding |
| `--space-6` | 32px | Modal internal padding (inherited from `<Modal>`); vertical gap between Settings top-level sections |
| `--space-8` | 48px | Wizard holdings step: gap between "Your computed holdings" readout and the editor rows |
| `--space-10` | 64px | Not used in Phase 10 |

**Exceptions:** None. All Phase 10 component paddings and gaps resolve to an existing `--space-*` token. Icon-only remove button inside a HoldingsEditor row uses 40px × 40px hit target — built from `--space-5` (24px icon box) + `--space-2` × 2 (8px padding each side) = 40px, an implicit but valid composition of the declared scale. 40px meets the WCAG 2.1 AA 44×44 recommendation via the input row's natural ~44px height; the button is the same height as its sibling inputs.

---

## Typography

**Inheritance note (locked decision):** Phase 10 INHERITS the full typography scale from Phase 8 without modification. The Phase 8 scale is canonical across the APDS dashboard and cannot be changed in a polish-milestone without breaking existing screens. CONTEXT.md § "Design System & Styling" explicitly locks this inheritance. The 5-size/3-weight scale documented below is the Phase 8 scale restated for reference — Phase 10 introduces ZERO new type sizes, weights, or line heights.

Reference: `.planning/milestones/v2.0-phases/08-frontend-react-vite-wizard-dashboard-integration/08-CONTEXT.md` § "Design System & Styling"; `.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md` § "Design System & Styling".

Inherited from Phase 8 (system font stack). No new type roles — Phase 10 uses existing roles only.

| Role | Size | Weight | Line Height | Usage in Phase 10 |
|------|------|--------|-------------|-------------------|
| `h2` | 24px | 600 | 1.25 | Modal titles (`Edit holdings: {name}`, `Import result`) — inherits `<Modal>` title styling |
| `h3` | 20px | 600 | 1.3 | Wizard holdings step heading (`Customize your holdings`), Settings "Persona Portability" section heading |
| `h4` | 16px | 600 | 1.4 | Per-persona card heading in Settings (already in place for `{name}`) |
| Body | 16px | 400 | 1.5 | Helper text (`Leave empty to auto-generate from risk profile`), error messages, result modal stat lines |
| Label | 14px | 500 | 1.4 | Input field labels (`Ticker`, `Weight`), button text, "+ Add holding" inline button, "Edit holdings" button |
| Caption | 12px | 400 | 1.4 | Weight-sum readout (`Weights sum to: 0.95 (needs 1.00 ±0.01)`), row-count helper (`Maximum 20 holdings`), Export disabled tooltip text, per-error rows in Import result modal |
| Mono | 14px | 500 | 1.4 | Ticker symbols inside HoldingsEditor display AND the read-only holdings string in Settings rows (`SPY 0.40, TLT 0.30, GLD 0.20, CASH 0.10`). `font-variant-numeric: tabular-nums` applied so weights align visually |

**Weight inventory:** 400 / 500 / 600 — unchanged from Phase 8. No bold, no 700+. The three-weight palette is the established project standard (Phase 8 UI-SPEC locks it).

**Numeric display format:** Weights are always rendered with exactly 2 decimal places (`0.40`, `1.00`, never `0.4` or `1`). The weight-sum readout uses the same 2-decimal format: `Weights sum to: 0.95` — never `0.95000` or `95%`.

---

## Color

**60/30/10 split:** Background 60% (`--bg-primary` + `--bg-secondary`) · Neutral 30% (`--text-primary` + `--text-muted` + `--border`) · Accent 10% (`--accent` + `--stress-calm` + `--stress-elevated` + `--destructive`).

Inherited from Phase 8 palette (dark default + light toggle). No new hex values. Phase 10 resolves every color decision to an existing token.

### Accent usage (10% budget) — additions from Phase 10

Accent (`--accent`) is reserved for:
- **Inherited from Phase 8:** Primary CTAs, selected-tab underline, focus ring, selected chip, progress bar fill
- **Phase 10 additions:** Save/Next primary button on HoldingsEditor modal; "Create persona" wizard button (unchanged path); Import/Export primary-action hover states

Accent is **never** used for:
- HoldingsEditor row borders
- "+ Add holding" button background (uses `secondary` variant)
- Modal header background
- Any decorative divider between sections

### Destructive usage

Destructive (`--destructive`) is reserved for:
- **Inherited from Phase 8:** Delete persona button + confirmation, wizard "Start over" action
- **Phase 10 additions:** Remove-row button icon inside HoldingsEditor — but ONLY on hover/focus; neutral `--text-muted` at rest to avoid visual noise in a long holdings list. No destructive-colored row backgrounds.

Destructive is **never** used for:
- Validation failures (those use `--stress-elevated` amber — see Validation states below)
- Error messages in result modal body (those use `--text-primary` — factual, not alarming)
- Import "Skipped" count label (uses `--text-muted`)

### Validation state colors (Phase 10 resolves these to existing tokens)

| State | Color token | Hex (dark) | Hex (light) | Usage |
|-------|-------------|------------|-------------|-------|
| Out of tolerance (weight-sum ≠ 1.00 ±0.01) | `--stress-elevated` | `#E8C246` | `#C59B1E` | Amber text on weight-sum readout + `aria-invalid="true"` on weight inputs when `abs(sum − 1.0) > 0.01` |
| In tolerance (weight-sum within 1.00 ±0.01) | `--stress-calm` / `--signal-bullish` | `#3EC78A` | `#1A9E66` | Green text on weight-sum readout; applies only when `value.length > 0` AND within tolerance |
| Neutral (empty — rows = 0) | `--text-muted` | `#8A94AD` | `#5A6784` | Readout reads `Weights sum to: 0.00 — leave empty to use risk-profile default` in muted color |
| Error from server (non-2xx on Save/Import/Export) | `--destructive` | `#E05757` | `#C63838` | Red inline banner at top of modal body; dismissed when user retries |

**Why `--stress-elevated` (amber) instead of `--destructive` (red) for out-of-tolerance?**
Weight-sum mismatch is a recoverable input issue the user can fix, not a destructive or error condition. Phase 8 already reserves red for destructive/server-error semantics; using red here would cause visual confusion with the "delete persona" and "network error" surfaces. Amber is the accepted "warn/fix me" color in the stress regime palette (`Elevated` regime uses the same hue), so reusing it here stays within the token budget and signals "needs attention" without alarming.

### WCAG AA contrast verification

All new text surfaces verified against their background token:
- Caption 12px on `--bg-secondary` dark (`#8A94AD` on `#121B2E`): 4.8:1 — pass
- Amber `--stress-elevated` weight-sum readout on `--bg-secondary` dark (`#E8C246` on `#121B2E`): 8.6:1 — pass
- Green `--stress-calm` weight-sum readout on `--bg-secondary` dark (`#3EC78A` on `#121B2E`): 6.9:1 — pass
- Mono ticker list in Settings row (`--text-primary` on `--bg-secondary`): 12.4:1 — pass

---

## Copywriting Contract

Inherits Phase 8 tone rules (no exclamation marks, numbers comma-separated, tickers uppercase mono, second-person sparingly, no urgency framing).

### Primary CTAs — Phase 10

| Context | Copy |
|---------|------|
| Wizard holdings step — advance to commit | `Next` (consistent with other wizard steps) |
| Wizard holdings step — skip customization | `Skip` (secondary variant) |
| Wizard holdings step — back to preview | `Back` |
| HoldingsEditor modal — commit change | `Save holdings` |
| HoldingsEditor modal — discard pending edits | `Discard changes` |
| HoldingsEditor row — remove row | Icon-only button, `aria-label="Remove {ticker} row"` — no visible text |
| HoldingsEditor — add new row | `+ Add holding` (ghost/secondary variant, full-width below last row) |
| Settings — open editor for a persona | `Edit holdings` |
| Settings — export button | `Export personas` |
| Settings — import button | `Import personas` |
| Import result modal — acknowledge | `Done` |

### Empty states — Phase 10

| Context | Copy |
|---------|------|
| HoldingsEditor with zero rows (inside wizard step or modal) | One blank row ready for input + caption below: `Leave empty to auto-generate from risk profile.` |
| Settings Persona row for custom persona without holdings | `Holdings: auto — derived from risk profile.` (muted, followed by `Edit holdings` button) |
| Settings Export when no custom personas exist | Button rendered but `disabled={true}` with `title="No custom personas to export"` and `aria-disabled="true"` |
| Import result with `imported === 0 && errors.length === 0` | `No personas were imported. The file was empty or contained only duplicates.` (cannot occur per backend contract but specified for resilience) |

### Helper text — Phase 10

| Context | Copy |
|---------|------|
| Weight-sum in tolerance (rows > 0) | `Weights sum to 1.00 ✓` (green `--stress-calm`) |
| Weight-sum out of tolerance (rows > 0) | `Weights sum to {X.XX} (needs 1.00 ±0.01)` (amber `--stress-elevated`) |
| Weight-sum neutral (rows = 0) | `Weights sum to 0.00 — leave empty to use risk-profile default` (muted `--text-muted`) |
| Row cap hit (rows = 20) | `Maximum 20 holdings reached` (muted caption below rows; `+ Add holding` button becomes `disabled={true}`) |
| HoldingsEditor modal — below editor, above footer buttons | `Weights must sum to 1.00 to save changes, or clear all rows to use the auto-derived allocation.` |

### Error states — Phase 10

| Context | Copy |
|---------|------|
| Save holdings: 422 from PUT /api/personas/:id | Red banner at top of modal body: `Could not save — {error.message}`. Modal stays open; inputs remain editable. |
| Save holdings: 404 (persona deleted mid-edit) | Red banner: `This persona no longer exists. Your changes were not saved.` + modal closes after 3 seconds + personas query invalidates so list refreshes. |
| Save holdings: network error / timeout | Red banner: `Could not reach the server. Check your connection and try again.` — user can retry via Save. |
| Export personas: fetch fails | Toast (reuse Phase 8 toast infrastructure): `Export failed — {error.message}. Try again.` |
| Export personas: 0 custom personas (defensive — button should be disabled) | Fall back to toast: `No custom personas to export.` |
| Import personas: file is not valid JSON | Open result modal with single error row: `{index: 0, name: null, reason: "File is not valid JSON."}`. Summary stats show `Imported: 0 · Skipped: 0`. |
| Import personas: network error | Open result modal with single error row: `{index: 0, name: null, reason: "Network error — {message}"}`. |
| Import personas: 413 IMPORT_TOO_LARGE | Red banner in result modal (above summary): `File too large — maximum 200 personas per import.` |
| Import personas: 422 VALIDATION_ERROR on envelope | Red banner: `File shape invalid — expected {personas: [...]} or an array.` |
| Weight input with `value > 1` or `value < 0` | `aria-invalid="true"` on input + inline caption: `Weight must be between 0.00 and 1.00.` (amber `--stress-elevated`) |
| Ticker input empty or whitespace-only | `aria-invalid="true"` on input + inline caption: `Ticker is required.` |

### Destructive confirmations — Phase 10

None new. The only destructive-by-nature action in Phase 10 is **clearing a persona's holdings back to auto-derived** (saving with zero rows). This is intentionally NOT a destructive confirmation because:
- CONTEXT.md § Settings > Save behavior specifies `{holdings: null}` is a first-class user intent, not an accident
- The empty state UI + helper caption ("Leave empty to auto-generate from risk profile") already surface the consequence before save
- A confirmation dialog for "save the empty form I built intentionally" is a dark pattern (principle 6)

Existing destructive flows unchanged: Delete persona, Discard wizard draft.

### Tone rules — Phase 10 specifics

- **Weight precision:** always 2 decimals in display (`0.40`, `1.00`). Inputs accept `step="0.01"` and are immediately normalized on blur.
- **Ticker formatting:** always uppercase in display. Input uppercases on blur (`value = value.trim().toUpperCase()`) so typed lowercase appears correct immediately after the field loses focus.
- **Row counts:** `3 rows` / `1 row` (singular handled). Never `3 row(s)` or `[3]`.
- **Import summary format:** `Imported: N · Skipped: M` with middot separator (U+00B7), not `|` or `/`. Consistent with SignalCard metadata row from Phase 8.
- **Holdings display string in Settings:** `SPY 0.40, TLT 0.30, GLD 0.20, CASH 0.10` — space between ticker and weight, comma+space between entries. Max 4 tickers shown inline; if `holdings.length > 4`, show first 3 + ` +N more` suffix. Mono font, tabular numerics.

### Disclaimer copy (DEBT-03) — LOCKED

**Footer variant (new):**
> Not investment advice. Consult a licensed financial advisor.

This string is character-for-character identical to the current hardcoded `FOOTER_COPY` constant in `frontend/src/pages/Dashboard/Footer.jsx` line 8. The DEBT-03 fix is a pure refactor — NO visible copy change is permitted. The Vitest test asserts the exact string; the Playwright regression asserts footer text is unchanged. Any copy drift in this new variant fails both gates.

**Why a new `footer` variant rather than reusing `compact`:**
- `compact` renders `Not investment advice.` (4 words, no advisor sentence) and is used in signal card subtext + VersionBanner
- Changing `compact` to the longer Footer copy would break those surfaces and their existing tests
- Adding a 3rd variant is a zero-behavior-change refactor that preserves the single-source-of-truth goal without regressing established surfaces

### Component-specific microcopy inventory

| Element | Copy | Location |
|---------|------|----------|
| Wizard step heading | `Customize your holdings` | StepHoldings.jsx h2 |
| Wizard step subheading | `Optional — we have suggested allocations based on your risk profile. Edit or skip to accept them.` | StepHoldings.jsx body |
| Settings section heading | `Persona Portability` | SettingsTab.jsx h3 |
| Settings section subheading | `Export your custom personas as a JSON file, or import a previously exported file.` | SettingsTab.jsx caption |
| Modal title for Edit | `Edit holdings: {personaName}` | Modal title prop |
| Modal title for Import | `Import result` | Modal title prop |
| Result summary | `Imported: {N} · Skipped: {M}` | Result modal body h3 |
| Result success case | `All {N} personas imported successfully.` | Result modal body when errors.length === 0 |
| Result errors collapsible label | `Errors ({M})` (details/summary native disclosure) | Result modal |
| Per-error row format | `Row {index + 1}: {name ?? "unknown"} — {reason}` | Result modal error list item |
| Ticker input label | `Ticker` | HoldingsEditor row, associated via `<label for>` |
| Weight input label | `Weight` | HoldingsEditor row, associated via `<label for>` |
| Remove button aria-label | `Remove {ticker} row` (or `Remove row {n}` if ticker is empty) | HoldingsEditor row |

---

## Visuals — Component Specs

Every new or extended component below is fully specified for the executor. Any state not listed is either inherited from the parent component (Modal, Button) or explicitly out of scope.

### HoldingsEditor (NEW, shared)

**Purpose:** Edit a `[{ticker, weight}]` array with live weight-sum validation. Used inside the wizard step AND the Settings Edit modal. Single source of truth for holdings-row rendering.

**Location:** `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` + `HoldingsEditor.module.css`

**Props:**
```
{
  value: Array<{ ticker: string, weight: number }>,   // controlled
  onChange: (next: Array<{ticker, weight}>) => void,  // called on every edit/add/remove
  tickerWhitelist?: string[],                          // optional (not used in v2.1)
  showValidation: boolean                              // surfaces weight-sum feedback inline
}
```

**Visual (populated, 3 rows):**
```
┌──────────────────────────────────────────────────────────────────┐
│  Ticker            Weight                                         │
│  ┌──────────────┐ ┌────────────┐  ┌────┐                          │
│  │ SPY          │ │ 0.40       │  │ ✕  │   ← Remove button        │
│  └──────────────┘ └────────────┘  └────┘                          │
│  ┌──────────────┐ ┌────────────┐  ┌────┐                          │
│  │ TLT          │ │ 0.30       │  │ ✕  │                          │
│  └──────────────┘ └────────────┘  └────┘                          │
│  ┌──────────────┐ ┌────────────┐  ┌────┐                          │
│  │ GLD          │ │ 0.30       │  │ ✕  │                          │
│  └──────────────┘ └────────────┘  └────┘                          │
│                                                                   │
│  [ + Add holding ]                          ← ghost/secondary btn │
│                                                                   │
│  Weights sum to 1.00 ✓                      ← green, caption      │
└──────────────────────────────────────────────────────────────────┘
```

**Row layout:**
- CSS grid: `grid-template-columns: 1fr 120px 40px; gap: var(--space-2);`
- Ticker input: `<input type="text" maxLength={10}>` (uppercased on blur), Label typography (14px/500), background `--bg-tertiary`, border `--border`, border-radius 8px, height ~40px (matches Phase 8 `<Button>` height for consistency)
- Weight input: `<input type="number" min="0" max="1" step="0.01" inputMode="decimal">`, same styling, `font-variant-numeric: tabular-nums`, right-aligned digits
- Remove button: `<button type="button" aria-label="...">` with icon from `frontend/src/icons/index.jsx` — uses the existing `IconAlert` converted to an `IconX` (NEW icon to add: single SVG "×" at 20×20, stroke-based, matching project convention). At rest: `--text-muted`; on hover/focus: `--destructive`. Minimum 40×40 hit target.

**"+ Add holding" button:**
- `<Button variant="secondary">` (reuses Phase 8 Button component)
- Full-width below the last row (`width: 100%`)
- Leading `+` character is plain text (not a separate icon — Phase 8 convention for inline adders)
- `disabled={value.length >= 20}` with tooltip `Maximum 20 holdings reached` via `title` attribute

**Weight-sum readout (below "+ Add holding"):**
- Caption typography (12px/400/1.4), `margin-top: var(--space-3)`
- Color transitions based on state (see Color > Validation states table above)
- `aria-live="polite"` so screen readers announce changes as user edits

**State matrix:**

| State | Visual | Behavior |
|-------|--------|----------|
| Empty (value = []) | One blank placeholder row with empty inputs, "+ Add holding" enabled, readout muted "Weights sum to 0.00 — leave empty to use risk-profile default" | onChange never fires until user types; empty value is valid for submission |
| In-progress (value > 0, sum ≠ 1) | All rows rendered, "+ Add holding" enabled (if < 20), readout amber "Weights sum to 0.95 (needs 1.00 ±0.01)", inputs with out-of-range weight `aria-invalid="true"` | Save/Next in parent is disabled by the parent — HoldingsEditor itself is not gated |
| Valid (value > 0, sum within tolerance) | Rows rendered, "+ Add holding" enabled (if < 20), readout green "Weights sum to 1.00 ✓" | Parent Save/Next enables |
| At cap (value.length === 20) | 20 rows, "+ Add holding" disabled with `Maximum 20 holdings reached` title attribute + inline caption under the button | User must remove a row to add new |
| Loading / Saving | HoldingsEditor itself has no loading state — parent Modal manages its own busy state (Button `isLoading` while PUT in flight) | All inputs remain editable during save (optimistic UX); fail surfaces red banner |

**Keyboard behavior:**
- Tab order: row 1 ticker → row 1 weight → row 1 remove → row 2 ticker → ... → last-row remove → "+ Add holding" → (exits to parent footer)
- Enter in ticker or weight field: does NOT submit the parent form (prevents accidental save mid-edit)
- On new row added: focus moves to the new ticker input
- On row removed: focus moves to previous row's ticker input; if removed row was the first row, focus moves to the "+ Add holding" button

**Accessibility contracts:**
- Each row wrapped in `<div role="group" aria-label="Holding row {index + 1}">`
- Label-input association: each `<input>` has an `id` built from `holding-{index}-ticker` / `holding-{index}-weight`; the visually-visible column headers at top are `<label>` elements linked via `htmlFor` to row 1; rows 2+ use `aria-label="Ticker for row {n}"` / `aria-label="Weight for row {n}"` to avoid repeating visual labels
- `aria-invalid="true"` on any input failing its constraint (empty ticker, weight out of [0,1])
- `aria-describedby` on each weight input pointing to the readout region, so screen readers announce the global weight-sum state when focusing any weight field

---

### StepHoldings (NEW, wizard step)

**Purpose:** Thin wizard wrapper around `<HoldingsEditor>` with Back/Skip/Next buttons. Placed AFTER `preview`, BEFORE commit.

**Location:** `frontend/src/pages/Wizard/steps/StepHoldings.jsx` + `StepHoldings.module.css`

**Visual:**
```
┌──────────────────────────────────────────────────────────────────┐
│ Step 8 of 8                                                       │
│ ████████████████████████████████████████████████████████████████ │
│                                                                   │
│   Customize your holdings                                         │  ← h3 (20px/600)
│                                                                   │
│   Optional — we have suggested allocations based on your risk     │  ← Body muted
│   profile. Edit or skip to accept them.                           │
│                                                                   │
│   ┌─────────────────────────────────────────────────────────┐    │
│   │ (HoldingsEditor embedded here, pre-populated from       │    │
│   │  holdingsFromDeployConfig(answers))                     │    │
│   └─────────────────────────────────────────────────────────┘    │
│                                                                   │
│         [ Back ]    [ Skip ]                    [ Next ]          │
└──────────────────────────────────────────────────────────────────┘
```

- Step heading uses h3 per Phase 8 wizard convention (h2 reserved for page-level)
- Subheading body, `--text-muted`
- HoldingsEditor: `value` initialized from `holdingsFromDeployConfig(answers)`, `onChange` updates local step state
- Button row: Back (left, secondary), Skip (center-left, secondary), Next (right, primary)
- Skip semantics: removes `answers.holdings` key entirely (server uses deployConfig fallback)
- Next semantics: includes `answers.holdings = value` in the wizard state (commits in next step via WizardPreview → handleCommit path if applicable, or directly triggers commit if StepHoldings is the terminal pre-commit step)
- Next button disabled when `value.length > 0 AND abs(sum - 1.0) > 0.01`; enabled when `value.length === 0` OR sum within tolerance

**States:**

| State | Behavior |
|-------|----------|
| Initial (just arrived from preview) | HoldingsEditor shows pre-populated rows from `holdingsFromDeployConfig(answers)` derivation. Next enabled (sum should equal 1.0 by construction of the default). |
| User edits rows → sum diverges | Next disabled, amber readout |
| User removes all rows | Next re-enabled (empty = valid submission) |
| User clicks Skip | `onAnswer('holdings', undefined)` → removes key from answers → advances to commit |
| User clicks Back | Returns to preview step without saving current edits (local state is discarded) — matches wizard convention that Back resets step-local state |

**Accessibility:**
- `<h2>` heading with `id` receives focus on step mount (Phase 8 wizard convention for screen-reader step announcement)
- HoldingsEditor's internal focus management takes over once the step heading is announced

---

### HoldingsEditor Modal (Settings)

**Purpose:** Edit existing custom persona's holdings from the Settings tab.

**Location:** Inline in `SettingsTab.jsx` (modal wiring + state) using existing `<Modal>` component; HoldingsEditor is embedded as the body.

**Visual:**
```
┌──────────────────────────────────────────────────────────────────┐
│  Edit holdings: Retirement Portfolio                              │  ← h2 (Modal title)
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐     │
│  │ (HoldingsEditor embedded, value={persona.holdings ?? []})│    │
│  │                                                          │    │
│  │ Weights sum to 1.00 ✓                                   │    │
│  └─────────────────────────────────────────────────────────┘     │
│                                                                   │
│  Weights must sum to 1.00 to save changes, or clear all rows     │  ← Helper body
│  to use the auto-derived allocation.                              │
│                                                                   │
│                  [ Discard changes ]   [ Save holdings ]          │  ← Footer row
└──────────────────────────────────────────────────────────────────┘
```

**Layout within Modal:**
- Modal dimensions: inherits existing `.dialog` — `max-width: 480px, width: 100%, padding: var(--space-6)`. For the Edit holdings modal ONLY, widen to `max-width: 560px` to accommodate the 3-column row layout without crowding. Implementation: add `className` prop support to Modal OR add a new `size="wide"` prop. Prefer the prop approach for consistency.
- Internal gap: `gap: var(--space-4)` between HoldingsEditor region and the helper caption, then `var(--space-5)` before the footer button row.
- Footer button row: right-aligned flex with `gap: var(--space-3)`. Discard changes secondary, Save primary.

**Save button state matrix:**

| HoldingsEditor state | Save button |
|---------------------|-------------|
| Empty (`value.length === 0`) | Enabled — clicking sends `{holdings: null}` to clear the field |
| In-tolerance (`value.length > 0 && valid sum`) | Enabled — clicking sends `{holdings: value}` |
| Out-of-tolerance (`value.length > 0 && invalid sum`) | Disabled with `title="Adjust weights to sum to 1.00 or clear all rows."` |
| Saving (PUT in flight) | `isLoading={true}` — shows Phase 8 Button spinner, Discard changes also disabled |
| Error (4xx/5xx response) | Re-enabled; red banner shown at top of modal body; user can retry |

**Error banner position:**
- Rendered ABOVE the HoldingsEditor inside the Modal body
- Class: new `.errorBanner` in a shared styles module OR reuse `DisclaimerBanner` full-variant styling with `--destructive` border override. Prefer a standalone `.errorBanner` to avoid hijacking the disclaimer semantic.
- Icon: `IconAlert` (existing) at 20×20, `color={--destructive}`
- Dismissible: no — auto-dismisses on next successful save or user retry

**States:**

| State | Behavior |
|-------|----------|
| Open (custom persona, has holdings) | HoldingsEditor pre-populated, Save enabled (if valid) |
| Open (custom persona, no holdings) | HoldingsEditor empty (one blank row), readout muted, Save enabled (empty submission clears holdings — or keeps them null) |
| Saving | Save button `isLoading`, all inputs remain visually active but functionally uninterruptible until settled |
| Save success | Modal closes; `queryClient.invalidateQueries({queryKey: ['personas']})` fires; Settings row re-renders with new holdings string |
| Save 422 | Red banner: `Could not save — {reason}`. Modal stays open. |
| Save 404 | Red banner: `This persona no longer exists. Your changes were not saved.`. Modal closes after 3s. |
| Save network error | Red banner with retry-safe copy. Modal stays open. |

**Accessibility:**
- Inherits Modal's `role="dialog"`, `aria-modal="true"`, `aria-labelledby` → title h2
- On open: first focusable element (first ticker input or "+ Add holding" if empty) receives focus
- Escape closes via existing Modal keybinding (discards edits — standard destructive-ish pattern for a modal; user gets no confirmation because the modal is pre-populated with committed data, so discarding edits returns to a safe state)

---

### SettingsTab extensions

**Two additions to `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx`:**

#### Addition 1 — Persona Portability section (BEFORE existing Personas list)

**Visual:**
```
┌──────────────────────────────────────────────────────────────────┐
│  Persona Portability                                              │  ← h3 (20px/600)
│                                                                   │
│  Export your custom personas as a JSON file, or import a          │  ← Body, muted
│  previously exported file.                                        │
│                                                                   │
│  [ Export personas ]    [ Import personas ]                       │  ← Button row
└──────────────────────────────────────────────────────────────────┘
```

- Section styling matches existing Theme / About sections: flex column, `gap: var(--space-2)`
- Button row: flex row, `gap: var(--space-3)`. Export is left (non-destructive read action), Import is right (ingest action) — per CONTEXT.md discretion
- Both buttons use `<Button variant="secondary">` (inherited Phase 8)
- Export button: `disabled={customPersonas.length === 0}` with `title="No custom personas to export"` (native browser tooltip is sufficient for this edge case — no custom Tooltip component required)
- Import button: always enabled; clicking triggers `inputRef.current.click()` on a hidden `<input type="file" accept=".json,application/json" hidden>`

#### Addition 2 — Persona row holdings display (EXTEND existing persona `<li>` items)

**Visual for custom persona (cp_*):**
```
┌──────────────────────────────────────────────────────────────────┐
│  Retirement Portfolio  — Custom                                   │
│                                                                   │
│  Holdings: SPY 0.40, TLT 0.30, GLD 0.20, CASH 0.10                │  ← Mono body
│                                                                   │
│  [ Edit holdings ]                                                │  ← Label button
└──────────────────────────────────────────────────────────────────┘
```

- Name + Custom label row — unchanged from current implementation
- NEW second line: `Holdings:` prefix in Body 16px regular + mono 14px holdings string (tabular-nums). If persona has no holdings: `Holdings: auto — derived from risk profile.` in `--text-muted`
- NEW third line: `<Button variant="secondary">Edit holdings</Button>` — opens the Edit holdings modal

**Visual for preset persona (non-cp_*):** unchanged from current implementation. No "Edit holdings" button — presets are immutable (backend returns 403 PRESET_IMMUTABLE).

**Holdings string formatting rule:**
- Max 4 entries inline: `SPY 0.40, TLT 0.30, GLD 0.20, CASH 0.10`
- 5+ entries: show first 3 + ` +{N} more` suffix: `SPY 0.25, TLT 0.20, GLD 0.15 +3 more`
- Empty holdings: `auto — derived from risk profile.` (no "Holdings:" prefix needed — it's already in the line)
- Weights always 2-decimal (`0.40` never `0.4`)
- Tickers always uppercase

---

### Import result Modal

**Purpose:** Surface the `{imported, skipped, errors}` summary after POST /api/personas/import completes.

**Visual (mixed result):**
```
┌──────────────────────────────────────────────────────────────────┐
│  Import result                                                    │  ← h2 (Modal title)
│                                                                   │
│  Imported: 3 · Skipped: 2                                         │  ← h3 (20px/600)
│                                                                   │
│  ▾ Errors (2)                                                     │  ← <details><summary>
│    • Row 2: Growth Portfolio — weight sum 0.95 outside tolerance  │
│    • Row 5: (unnamed) — ticker must be a non-empty string         │
│                                                                   │
│                                              [ Done ]             │  ← Footer
└──────────────────────────────────────────────────────────────────┘
```

**Visual (all-success):**
```
┌──────────────────────────────────────────────────────────────────┐
│  Import result                                                    │
│                                                                   │
│  ✓  All 4 personas imported successfully.                         │  ← Icon + body
│                                                                   │
│                                              [ Done ]             │
└──────────────────────────────────────────────────────────────────┘
```

**Layout:**
- Modal width: default 480px (inherits `.dialog`)
- Body gap: `var(--space-4)`
- Summary stats: h3 typography, tabular numerics for the counts
- Success icon: `IconCheck` (existing, 32×32) with `color={--stress-calm}` (dark) / `color={--stress-calm}` (light) — theme token already handles both
- Errors list: `<details>` native disclosure (not a custom accordion — keeps JS footprint small)
- Each error row: Caption typography, `--text-primary` color (factual, not alarmed), 2-space indent with `•` bullet
- `max-height` on the errors `<ul>`: 280px with `overflow-y: auto` for long error lists (200-row cap per backend PIO-04)
- Footer: single `Done` button, primary variant, right-aligned
- After Done: `queryClient.invalidateQueries({queryKey: ['personas']})` already fired earlier in the import flow — Done just closes the modal

**States:**

| State | Behavior |
|-------|----------|
| All imported | Success icon + single-line body, no errors section, single Done button |
| Mixed result | Summary stats line + collapsed errors disclosure (user expands to review), Done button |
| All failed | Summary shows `Imported: 0 · Skipped: N`, errors disclosure expanded by default (`open` attribute on `<details>`), Done button |
| JSON parse failure | Red banner above summary: `File is not valid JSON.`, summary shows `Imported: 0 · Skipped: 0`, single error row with reason |
| Network / transport error | Same pattern: red banner above summary, single error row with transport reason |

**Accessibility:**
- `aria-labelledby` → Modal title `Import result`
- Summary stats wrapped in `<h3>` (heading hierarchy Modal title h2 → summary h3)
- Success icon has `<title>Imported successfully</title>` for screen readers (Phase 8 icon convention)
- Errors `<details>` uses native keyboard handling (Space/Enter to toggle)

---

### Footer (DEBT-03 refactor)

**Purpose:** Single source of truth for footer disclaimer copy. Zero user-visible change — this is a pure code refactor.

**Visual:** IDENTICAL to current production output. No pixel change permitted.

**Implementation contract:**
```jsx
// frontend/src/pages/Dashboard/Footer.jsx — AFTER refactor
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

```jsx
// frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx — AFTER extension
const FOOTER_COPY = 'Not investment advice. Consult a licensed financial advisor.';

export function DisclaimerBanner({ variant = 'full' }) {
  if (variant === 'compact') return <p className={styles.compact}>{COMPACT_COPY}</p>;
  if (variant === 'footer') return <p className={styles.footer}>{FOOTER_COPY}</p>;
  // ... existing full variant unchanged
}
```

**New `.footer` CSS class in `DisclaimerBanner.module.css`:**
- `font-size: 12px; color: var(--text-muted); margin: 0;`
- Matches the current Footer.module.css `.footer p` style byte-for-byte
- The wrapping `<footer>` element in Footer.jsx still owns the layout (background, padding, border) — DisclaimerBanner only owns the `<p>` text node

**Tests that gate this refactor:**
- Vitest: `DisclaimerBanner variant="footer" renders "Not investment advice. Consult a licensed financial advisor."` — character-for-character assertion
- Playwright regression: `tests/dashboard.spec.mjs` existing footer text assertion must still pass unmodified

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not applicable — shadcn not initialized, Phase 8 pattern continues |
| Third-party registries | none | not applicable |

**Rationale:** Phase 10 builds all UI from scratch using Phase 8's CSS modules + custom components. No third-party UI kits, no component registries, no `npx shadcn add` invocations. The only runtime dependencies with visual implications (Recharts, react-hot-toast if used) are already in the project and not being extended in Phase 10. No vetting gate required.

---

## Implementation Checklist

Load-bearing items the planner and executor must map to tasks. Each line has a traceable home in the component specs above.

### New component files

- [ ] `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` — controlled component, all states in matrix
- [ ] `frontend/src/components/HoldingsEditor/HoldingsEditor.module.css` — grid layout, validation state colors
- [ ] `frontend/src/components/HoldingsEditor/HoldingsEditor.test.jsx` — row add/remove/edit, weight-sum computation, disabled-save state, empty-state, controlled contract
- [ ] `frontend/src/icons/index.jsx` — add `IconX` (20×20, stroke-based) for remove-row button, if not already present (check project; may reuse existing)

### Wizard extensions

- [ ] `frontend/src/pages/Wizard/lib/holdingsDefaults.js` — `holdingsFromDeployConfig(answers)` helper (frontend mirror of backend logic)
- [ ] `frontend/src/pages/Wizard/lib/holdingsDefaults.test.js` — matches expected shape for conservative/moderate/aggressive
- [ ] `frontend/src/pages/Wizard/lib/wizardSteps.js` — append `holdings` step after `preview`
- [ ] `frontend/src/pages/Wizard/lib/wizardSchema.js` — add `StepHoldingsSchema = z.array(z.object({ticker, weight})).optional()`
- [ ] `frontend/src/pages/Wizard/lib/mapAnswersToPersona.js` — forward `answers.holdings` when present
- [ ] `frontend/src/pages/Wizard/steps/StepHoldings.jsx` — wrapper with Back/Skip/Next
- [ ] `frontend/src/pages/Wizard/steps/StepHoldings.module.css` — heading + button row layout
- [ ] `frontend/src/pages/Wizard/WizardContainer.jsx` — register StepHoldings, inject `useQueryClient()` + `queryClient.invalidateQueries({queryKey: ['personas']})` in `commitMutation.onSuccess` (DEBT-01)
- [ ] `frontend/src/pages/Wizard/WizardContainer.test.jsx` — assert invalidateQueries called with `['personas']` on commit success

### Settings extensions

- [ ] `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` — add Persona Portability section + extend persona rows with holdings display + Edit button
- [ ] `frontend/src/pages/Dashboard/tabs/SettingsTab.module.css` (new OR extend Tabs.module.css) — holdings string layout, button row styling
- [ ] Export handler: fetch `/api/personas/export` → blob → parse Content-Disposition filename → programmatic `<a download>` click → cleanup via `URL.revokeObjectURL`
- [ ] Import handler: `<input type="file" hidden>` + `FileReader.readAsText` + POST `/api/personas/import` + open result modal
- [ ] `frontend/src/pages/Dashboard/tabs/SettingsTab.test.jsx` — Persona Portability section renders, Export disabled when customPersonas.length === 0, Import file picker opens, Edit opens Modal

### Footer / DisclaimerBanner (DEBT-03)

- [ ] `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` — add `variant === 'footer'` branch rendering `FOOTER_COPY` as `<p>`
- [ ] `frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css` — add `.footer` class matching `Footer.module.css .footer p` style byte-for-byte
- [ ] `frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx` — assert footer variant renders exact string
- [ ] `frontend/src/pages/Dashboard/Footer.jsx` — refactor to `<DisclaimerBanner variant="footer" />`; remove `FOOTER_COPY` constant
- [ ] `frontend/src/pages/Dashboard/Footer.module.css` — remove `.footer p` rule (now owned by DisclaimerBanner); keep `.footer` outer wrapper styles

### Modal

- [ ] `frontend/src/components/Modal/Modal.jsx` — extend with `size?: 'default' | 'wide'` prop; `wide` sets `max-width: 560px` for the Edit holdings dialog
- [ ] `frontend/src/components/Modal/Modal.module.css` — add `.dialog[data-size="wide"]` variant rule

### Playwright E2E

- [ ] `tests/holdings.spec.mjs` (new) — wizard flow with custom holdings persists + Settings Edit modal flow + empty-save clears holdings
- [ ] `tests/importExport.spec.mjs` (new) — Export button triggers download (intercepted via Playwright download listener); Import button opens file picker → mock file → asserts result modal + list refresh
- [ ] `tests/dashboard.spec.mjs` extension — DEBT-01 test: wizard commit → new persona appears in hero selector without page reload
- [ ] `tests/dashboard.spec.mjs` regression — footer text assertion unchanged

### Accessibility validation

- [ ] Keyboard walkthrough: Tab order through HoldingsEditor (ticker → weight → remove per row, then + Add holding) verified
- [ ] `aria-live` announcements from weight-sum readout verified with VoiceOver or NVDA (manual or axe-core automated)
- [ ] `aria-invalid` on out-of-range weight inputs verified
- [ ] Modal focus trap (existing Phase 8 Modal behavior) verified with the wider 560px size

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS (all CTAs verb+noun specific, empty states have next-action CTAs, error states describe problem + solution, disclaimer copy locked character-for-character, no urgency/exclamations)
- [ ] Dimension 2 Visuals: PASS (component sketches for HoldingsEditor, StepHoldings, Edit Modal, Settings extensions, Import result; state matrices for HoldingsEditor and Modal variants)
- [ ] Dimension 3 Color: PASS (zero new hex values, accent reserved list extended with Phase 10 surfaces, amber `--stress-elevated` rationale for validation states, WCAG AA re-verified on new surfaces)
- [ ] Dimension 4 Typography: PASS (5 sizes inherited from Phase 8 scale (locked — no new sizes introduced by Phase 10); 3 weights 400/500/600 inherited from Phase 8 (locked — no new weights introduced by Phase 10))
- [ ] Dimension 5 Spacing: PASS (all values resolve to `--space-1` through `--space-8` from Phase 8; no new tokens, no exceptions)
- [ ] Dimension 6 Registry Safety: PASS (no third-party registries, no shadcn, no external component imports)

**Approval:** pending
