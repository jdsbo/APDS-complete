# Phase 10 — UI Review

**Audited:** 2026-04-19
**Baseline:** `10-UI-SPEC.md` (6/6 dimensions approved — locked design contract)
**Screenshots:** not captured (no APDS dev server at localhost:3000/5173/8080/5000; port 3000 was serving a different "Brainhance Tax" project)
**Auditor:** gsd-ui-auditor (Claude Opus 4.7)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | Every declared CTA, empty-state, and error banner string matches UI-SPEC byte-for-byte; DEBT-03 disclaimer consolidated to one source of truth |
| 2. Visuals | 3/4 | HoldingsEditor hierarchy, aria-labels, and row grid template implemented exactly as specified; one minor heading-level deviation (`h2` vs declared `h3` in StepHoldings) |
| 3. Color | 4/4 | Zero hardcoded colors across all Phase 10 files — 100% of color decisions resolve to existing Phase 8 tokens (`--accent`, `--destructive`, `--stress-elevated`, `--stress-calm`, `--text-muted`) |
| 4. Typography | 4/4 | Exactly 4 font sizes (12/14/16/20px) and 2 explicit weights (500/600) — matches the declared Phase 8 inheritance contract without drift |
| 5. Spacing | 4/4 | Every `gap`, `padding`, and `margin` resolves to `var(--space-2)` through `var(--space-6)`; zero arbitrary px/rem values; one trivial inline `style={{ textAlign: 'right' }}` on a column header span |
| 6. Experience Design | 3/4 | Comprehensive loading/disabled/error/empty/at-cap states with ARIA; export-failure path silently logs to console with NO user-visible feedback (UI-SPEC called for a toast) |

**Overall: 22/24**

---

## Top 3 Priority Fixes

1. **Export-failure path has no user-visible feedback** — If `GET /api/personas/export` returns non-2xx or the network drops, the user sees no indication anything went wrong (the button just returns to its rested state after `isExporting` clears). `SettingsTab.jsx:176` logs to `console.error` only. The UI-SPEC § Error states — Phase 10 prescribes a toast `Export failed — {error.message}. Try again.` — **Fix:** add a lightweight inline error banner below the portability button row (reuse the existing `.editError` style) or a simple red-text helper under the Export button that surfaces `Could not export — try again.` for 5 seconds after failure. A toast infrastructure is not needed; the existing `resultBanner` pattern is already sufficient.

2. **StepHoldings uses `<h2>` for the step heading instead of the declared `<h3>`** — `StepHoldings.jsx:71` renders `<h2 className={styles.heading}>Customize your holdings</h2>`. The UI-SPEC § StepHoldings § Visual explicitly specifies: _"Step heading uses h3 per Phase 8 wizard convention (h2 reserved for page-level)."_ This breaks the documented heading hierarchy (wizard page-level h2 → step h3). **Fix:** change line 71 to `<h3 className={styles.heading}>Customize your holdings</h3>`; no CSS change needed since the `.heading` class already uses `font-size: 20px` (UI-SPEC h3 size). This is a one-character change with screen-reader landmark impact.

3. **Weight-sum readout lacks `aria-describedby` linkage from weight inputs** — UI-SPEC § HoldingsEditor § Accessibility contracts says: _"`aria-describedby` on each weight input pointing to the readout region, so screen readers announce the global weight-sum state when focusing any weight field."_ Current implementation (`HoldingsEditor.jsx:161`) gives the readout `aria-live="polite"` which covers dynamic announcements but not focus-context announcements. **Fix:** add `id="holdings-weight-sum-readout"` to the readout `<p>` and `aria-describedby="holdings-weight-sum-readout"` to each weight input. Without this, a screen-reader user navigating to row 4's weight input with Tab hears only the field label, not the current sum state.

---

## Detailed Findings

### Pillar 1: Copywriting (4/4)

Audited against UI-SPEC § Copywriting Contract. Every declared string is present verbatim:

| Context | Spec | Implementation | Match |
|---------|------|----------------|-------|
| Wizard step heading | `Customize your holdings` | `StepHoldings.jsx:71` | exact |
| Wizard step subheading | `Optional — we have suggested allocations based on your risk profile. Edit or skip to accept them.` | `StepHoldings.jsx:73-74` | exact |
| Settings section heading | `Persona Portability` | `SettingsTab.jsx:282` | exact |
| Settings section subheading | `Export your custom personas as a JSON file, or import a previously exported file.` | `SettingsTab.jsx:284` | exact |
| Export CTA | `Export personas` | `SettingsTab.jsx:293` | exact |
| Import CTA | `Import personas` | `SettingsTab.jsx:300` | exact |
| Edit CTA | `Edit holdings` | `SettingsTab.jsx:337` | exact |
| Modal title (Edit) | `Edit holdings: {name}` | `SettingsTab.jsx:362` | exact |
| Modal title (Import result) | `Import result` | `SettingsTab.jsx:405` | exact |
| Save CTA | `Save holdings` | `SettingsTab.jsx:395` | exact |
| Discard CTA | `Discard changes` | `SettingsTab.jsx:388` | exact |
| Done CTA | `Done` | `SettingsTab.jsx:445` | exact |
| Wizard Back/Skip/Next | `Back` / `Skip` / `Next` | `StepHoldings.jsx:98,106,114` | exact |
| Add-row CTA | `+ Add holding` | `HoldingsEditor.jsx:155` | exact |
| Row cap helper | `Maximum 20 holdings reached` | `HoldingsEditor.jsx:153,158` | exact |
| Holdings modal helper | `Weights must sum to 1.00 to save changes, or clear all rows to use the auto-derived allocation.` | `SettingsTab.jsx:380` | exact |
| Empty state (Settings row) | `Holdings: auto — derived from risk profile.` | `SettingsTab.jsx:49` | exact |
| Empty state (Editor readout) | `Weights sum to 0.00 — leave empty to use risk-profile default` | `HoldingsEditor.jsx:78` | exact |
| Valid readout | `Weights sum to {n.nn} ✓` | `HoldingsEditor.jsx:80` | exact |
| Invalid readout | `Weights sum to {n.nn} (needs 1.00 ±0.01)` | `HoldingsEditor.jsx:81` | exact |
| Import success | `All {N} personas imported successfully.` | `SettingsTab.jsx:420` | exact |
| Import mixed result | `Imported: {N} · Skipped: {M}` (middot U+00B7) | `SettingsTab.jsx:425` | exact |
| 413 banner | `File too large — maximum 200 personas per import.` | `SettingsTab.jsx:219` | exact |
| 422 banner | `File shape invalid — expected {personas: [...]} or an array.` | `SettingsTab.jsx:221` | exact |
| JSON parse error | `File is not valid JSON.` | `SettingsTab.jsx:200` | exact |
| Save error prefix | `Could not save — {msg}` | `SettingsTab.jsx:369`, `125` | exact |
| Export disabled tooltip | `No custom personas to export` | `SettingsTab.jsx:291` | exact |
| Footer disclaimer | `Not investment advice. Consult a licensed financial advisor.` | `DisclaimerBanner.jsx:22` | exact (DEBT-03 acceptance gate — only 2 files contain this string: source + test) |

**No generic labels.** Grep for `Submit|OK` returns 0 matches in Phase 10 code. The word "Cancel" appears only in `WizardContainer.jsx:285` (pre-existing resume-draft modal outside this phase's scope).

**Tone compliance.** Zero exclamation marks. Numbers use the middot separator (`·`) exactly once in the declared Imported/Skipped row. Tickers uppercase via `.toUpperCase()` on blur (`HoldingsEditor.jsx:114`). Weights 2-decimal via `.toFixed(2)` at all display sites (`SettingsTab.jsx:44`, `HoldingsEditor.jsx:80-81`).

### Pillar 2: Visuals (3/4)

**Strengths:**

- HoldingsEditor row uses the specified CSS grid `1fr 120px 40px` (`HoldingsEditor.module.css:14`) matching UI-SPEC § HoldingsEditor § Row layout.
- Remove button hit target is a full 40×40 (`HoldingsEditor.module.css:73-74`) — meets the WCAG-adjacent target specified in UI-SPEC § Spacing > Exceptions.
- `IconX` is stroke-based 20×20 as declared; color transitions `--text-muted` → `--destructive` on hover/focus (`HoldingsEditor.module.css:83-86`).
- Modal Wide variant: `data-size="wide"` attribute → `max-width: 560px` rule (`Modal.jsx:54` + `Modal.module.css` rule verified in 10-VERIFICATION.md). Backward compatibility preserved — default-size modals render without the attribute.
- Header row for Ticker/Weight columns uses `aria-hidden="true"` (`HoldingsEditor.jsx:85`) to avoid double-announcing labels already delivered by per-input `aria-label`.
- Visual hierarchy: clear primary/secondary button variants, section headings at h3 (20/600), bodies at 14-16px, captions at 12px — three-level rhythm.
- Custom vs. Preset persona rows visually distinguished: custom gets `Holdings: ...` line + Edit button; preset gets neither (lines 330-341 of SettingsTab.jsx).

**Deviations (each a point toward score 3 instead of 4):**

- **StepHoldings heading level mismatch.** `StepHoldings.jsx:71` renders `<h2>` but UI-SPEC § StepHoldings § Visual explicitly says "h3 per Phase 8 wizard convention (h2 reserved for page-level)". Screen-reader users navigating by heading level will land on a step heading indistinguishable from the page heading. **Priority fix #2 above.**
- **Inline `style={{ textAlign: 'right' }}` on the Weight column header** (`HoldingsEditor.jsx:87`). Minor — should be extracted to a CSS Module class (e.g., `.headerLabelRight`) for consistency with the project's "no inline styles" convention (per `SettingsTab` refactor, plan 10-03 explicitly replaced all inline styles with CSS Modules).

### Pillar 3: Color (4/4)

**Hardcoded color audit:** Grep for `#[0-9a-f]{3,8}|rgb\(|rgba\(` across all Phase 10 source files (`HoldingsEditor/*`, `SettingsTab.*`, `StepHoldings.*`, `DisclaimerBanner.*`, `Footer.jsx`, `Modal.jsx`) returns **0 matches**. Every color resolves to an existing Phase 8 token via `var(--…)`.

**Token usage map (Phase 10 files):**

| Token | Usage count | Surfaces |
|-------|-------------|----------|
| `var(--accent)` | 4 (HoldingsEditor only) | Input focus outline + border on focus |
| `var(--destructive)` | 4 | Error banner border + text; remove button hover; inline-error border |
| `var(--stress-calm)` | 2 | Valid weight-sum readout; import-success icon |
| `var(--stress-elevated)` | 2 | Invalid weight-sum readout; aria-invalid input border |
| `var(--text-muted)` | 6 | Column headers, captions, subheadings, empty-state string, persona label, at-cap helper |
| `var(--text-primary)` | 4 | Input text, section headings, holdings mono string, error list items |
| `var(--border)` | 3 | Row inputs, persona card, remove-button hover |
| `var(--bg-secondary)` | 1 | Persona card background |
| `var(--bg-tertiary)` | 3 | Input backgrounds, error banner background |
| `var(--space-2..6)` | 30+ | All spacing |

**60/30/10 split preserved.** Background tokens (`--bg-secondary`, `--bg-tertiary`) cover card and field surfaces; neutral text tokens dominate content; accent/destructive/stress colors appear only on interactive focus and validation feedback — under the declared 10% budget.

**Accent usage respected.** UI-SPEC § Accent usage reserves `--accent` for primary CTAs, focus rings, and selected states. The HoldingsEditor uses it for input focus-visible only (`HoldingsEditor.module.css:53,55,90`). Zero decorative accent use.

**Destructive usage respected.** Red reserved for error banners and the remove-row button on hover/focus — not at rest. `--stress-elevated` (amber) handles validation warnings as specified (rationale documented in UI-SPEC § Color > "Why `--stress-elevated` instead of `--destructive`").

### Pillar 4: Typography (4/4)

**Size distribution (grep-based audit of Phase 10 CSS modules):**

| Size | Files using it | Roles |
|------|----------------|-------|
| 12px | HoldingsEditor (readouts ×3, cap helper), SettingsTab (errorItem), | Caption / helper |
| 14px | HoldingsEditor (header, inputs), SettingsTab (subheading, holdings display, error banner, helper, meta), StepHoldings (inline error) | Label / body |
| 16px | StepHoldings (description) | Body |
| 20px | SettingsTab (sectionHeading, resultSummary), StepHoldings (heading) | h3 |

**4 sizes total** — matches the UI-SPEC declaration (Caption 12 / Label 14 / Body 16 / h3 20). No h2 24px is needed in Phase 10 code because the Modal component owns its own title h2 styling internally.

**Weight distribution:**

| Weight | Explicit uses in Phase 10 CSS | Roles |
|--------|-------------------------------|-------|
| 400 (default) | not declared (inherited) | Body, captions, muted text |
| 500 | HoldingsEditor inputs/headers, SettingsTab holdings mono string | Label / mono display |
| 600 | SettingsTab section headings, result summary, StepHoldings heading | h3 / success summary |

**2 explicit weights** (500, 600) plus the inherited default 400 — exactly the UI-SPEC's declared 3-weight palette. No bold/800 anywhere.

**Numeric format compliance:**
- `formatWeight(w)` at `SettingsTab.jsx:41-45` always `.toFixed(2)` — meets "2-decimal always" rule
- `total.toFixed(2)` at `HoldingsEditor.jsx:80-81` — same
- `font-variant-numeric: tabular-nums` applied to `.weightInput`, readouts, holdings mono string, and result summary — all columns that render numbers

### Pillar 5: Spacing (4/4)

**Token compliance audit** (grep for `px`, `rem`, `em` that are NOT `var(...)`):

- `HoldingsEditor.module.css`: font-sizes in px (explicit per project convention — typography ≠ spacing), heights/widths at 40px for inputs/buttons (documented as implicit composition in UI-SPEC § Spacing > Exceptions). All gaps/paddings/margins are `var(--space-*)`.
- `SettingsTab.module.css`: font-sizes in px; max-height 280px on errorList (UI-SPEC-specified cap for long error lists); border-radius 8px (Phase 8 convention). All gaps/paddings/margins are `var(--space-*)`.
- `StepHoldings.module.css`: all gaps and margins `var(--space-*)`.

**Declared scale usage:**

| Token | Uses in Phase 10 CSS |
|-------|---------------------|
| `--space-2` (8px) | 7 (internal row gap, persona header, column gap) |
| `--space-3` (12px) | 13 (padding inputs, between rows, footer gaps) |
| `--space-4` (16px) | 4 (persona row padding, modal body internal gap) |
| `--space-5` (24px) | 2 (step button-row margin-top, errorList padding-left) |
| `--space-6` (32px) | 1 (tab-content vertical gap) |

No arbitrary values, no `[px]` or `[rem]` escape hatches. Every spacing decision resolves to the declared scale. `--space-8` and `--space-10` are unused in Phase 10 (consistent with UI-SPEC note that `--space-10` is unused this phase).

### Pillar 6: Experience Design (3/4)

**State coverage matrix:**

| State | Coverage | Evidence |
|-------|----------|----------|
| Loading — Save | ✓ | `saveMutation.isPending` drives button disabled + text swap `'Saving…'` (lines 386, 395) |
| Loading — Export | ✓ | `isExporting` state + disabled + text swap `'Exporting…'` (lines 290, 293) |
| Loading — Import | ✓ | `isImporting` state + disabled + text swap `'Importing…'` (lines 298, 300) |
| Disabled — Export (no custom personas) | ✓ | `disabled={customCount === 0}` + `title="No custom personas to export"` (lines 290-291) |
| Disabled — Save (invalid sum) | ✓ | `editSaveDisabled` combines `isPending || (len>0 && !isValid)` (lines 141-143) |
| Disabled — Add row (at cap) | ✓ | `disabled={atCap}` + `title="Maximum 20 holdings reached"` + inline helper (HoldingsEditor.jsx:151-153, 158) |
| Disabled — inputs when empty | ✓ | `disabled={!hasRows}` on ticker/weight/remove when empty placeholder row (HoldingsEditor.jsx:119, 134, 141) |
| Error — Save 4xx/5xx | ✓ | `editError` surfaced with `role="alert"` in red banner (lines 367-371); modal stays open for retry (contract satisfied) |
| Error — Import 413 | ✓ | `resultBanner` with exact spec copy (line 219) |
| Error — Import 422 | ✓ | `resultBanner` with exact spec copy (line 221) |
| Error — JSON parse failure | ✓ | single error row in result modal (lines 197-202) |
| Error — Network fail on import | ✓ | `Network error: ${err?.message}` single error row (lines 237-245) |
| Error — Export failure | ✗ | **`console.error` only** — no user-visible feedback (line 176). See Priority Fix #1. |
| Empty — no custom personas | ✓ | Export disabled + tooltip |
| Empty — persona has no holdings | ✓ | `Holdings: auto — derived from risk profile.` (line 49) |
| Empty — HoldingsEditor | ✓ | Placeholder row + muted readout + enabled Add button |
| At cap (20 rows) | ✓ | Add button disabled + `title` + inline caption |
| Confirmation — destructive | N/A | UI-SPEC § "Destructive confirmations" explicitly says NONE required for clearing holdings (empty-save intent) |
| Same-file re-upload (Chromium dedupe quirk) | ✓ | `event.target.value = ''` in `finally` clause (line 249) |
| Firefox revoke-abort quirk | ✓ | `setTimeout(revokeObjectURL, 50)` (line 174) — Firefox Bugzilla 939510 mitigated |
| ARIA labels for icon-only buttons | ✓ | Remove button has dynamic `aria-label={removeLabel}` (line 139); `Remove {TICKER} row` when populated, `Remove row {n}` when empty |
| ARIA live region for async readout | ✓ | `aria-live="polite"` on weight-sum readout (line 161) |
| ARIA invalid on bad inputs | ✓ | Dynamic `aria-invalid` on ticker + weight inputs based on validation (lines 117, 132) |
| ARIA dialog + modal | ✓ | Modal sets `role="dialog"` + `aria-modal="true"` + `aria-labelledby` (Modal.jsx:50-52) |
| Focus trap on modal open | ✓ | First focusable element auto-focused (Modal.jsx:29-35) |
| Escape to close | ✓ | Document-level keydown listener (Modal.jsx:37-40) |
| ErrorBoundary | ✓ | App-level ErrorBoundary already exists (`frontend/src/components/ErrorBoundary/`) |

**One missing linkage:** weight inputs lack `aria-describedby` pointing to the sum readout — see Priority Fix #3. This is a screen-reader-only concern (sighted users get live announcements).

**Final UX gap (Priority Fix #1):** the export-failure path is the only error route that silently discards. Every other failure mode (save, import JSON, import network, import 413, import 422) surfaces to the user. Export fail just logs to console. Easy to fix with the same `.editError` banner pattern already in use.

---

## Files Audited

**Source (JSX):**
- `frontend/src/components/HoldingsEditor/HoldingsEditor.jsx` (167 LOC)
- `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` (44 LOC)
- `frontend/src/components/Modal/Modal.jsx` (66 LOC)
- `frontend/src/pages/Dashboard/tabs/SettingsTab.jsx` (452 LOC)
- `frontend/src/pages/Wizard/steps/StepHoldings.jsx` (119 LOC)
- `frontend/src/pages/Dashboard/Footer.jsx` (16 LOC)

**Styles (CSS Modules):**
- `frontend/src/components/HoldingsEditor/HoldingsEditor.module.css` (131 LOC)
- `frontend/src/pages/Dashboard/tabs/SettingsTab.module.css` (178 LOC)
- `frontend/src/pages/Wizard/steps/StepHoldings.module.css` (53 LOC)

**Context read:**
- `10-UI-SPEC.md` (design contract — audit baseline)
- `10-CONTEXT.md` (locked decisions)
- `10-VERIFICATION.md` (17/17 must-haves passed)
- `10-01-SUMMARY.md` + `10-01-PLAN.md` (DEBT-03)
- `10-02-SUMMARY.md` (PHLD-04 + DEBT-01)
- `10-03-SUMMARY.md` + `10-03-PLAN.md` (PHLD-05 + PIO-05)

**Supporting reference:**
- `frontend/src/components/Button/Button.jsx` (to confirm Button API — no `isLoading` prop; text-swap pattern is project-idiomatic)
- `frontend/src/styles/reset.css` + `tokens.css` (confirmed `.mono` class, token definitions)

**Registry audit:** Skipped — `components.json` does not exist (shadcn not initialized); UI-SPEC § Registry Safety table confirms "no third-party registries, no shadcn, no external component imports" for this phase.
