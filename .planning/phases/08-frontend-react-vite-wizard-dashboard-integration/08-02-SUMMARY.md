---
phase: 08-frontend-react-vite-wizard-dashboard-integration
plan: 02
subsystem: ui
tags: [react, wizard, zod, zustand, tanstack-query, react-router, css-modules, vitest, playwright, frontend, persona-creation, draft-persistence, xss-prevention, accessibility]

# Dependency graph
requires:
  - phase: 08-frontend-react-vite-wizard-dashboard-integration
    provides: "08-01 frozen contracts — apiClient.apiFetch, useAppStore wizard slice + setActivePersona, Button (3 variants), IconCheck/IconChevron, /wizard router placeholder, design tokens (--space-*, --accent, --bg-*, --text-*, --destructive, --focus-outline-offset)"
  - phase: 07-backend-forecast-signals-infrastructure
    provides: "POST /api/personas (cp_<uuid> creation with deployConfig derived server-side from riskTolerance via DEPLOY_TEMPLATES); 422 ValidationError contract"
provides:
  - "7-question Investment Strategy Wizard at /wizard (replaces 08-01 placeholder)"
  - "Pure mapAnswersToPersona function — 5 canonical archetypes verified to produce 5 distinct {riskTolerance, capital, investorType} triples (P-WZ-1)"
  - "WIZ-04 branching: age=18-29 inserts Q5.1 retirement-horizon step; age=60+ clamps aggressive risk to moderate with explicit (capped) annotation in preview"
  - "Draft persistence with WIZARD_SCHEMA_VERSION=1: load/clear/isResumableDraft helpers; resume modal on mount when draft is resumable; silent discard on schemaVersion mismatch (P-WZ-2)"
  - "WizardPreview shows derived persona name (editable, max 100 chars), risk tolerance, capital, investor type, deployConfig template, and expandable rationale panel"
  - "WizardSuccess auto-navigates to /dashboard?persona=<newId> after 2s; setActivePersona called so dashboard lands with new persona pre-selected"
  - "Reusable accessible RadioGroup component (native input + label visually-hidden, arrow-key cycling, focus-visible outline)"
  - "Reusable Modal component (overlay, focus management, Escape close, click-outside close) — usable by 08-03 for any modal flow"
  - "Per-step Zod schemas + master AnswersSchema + WIZARD_SCHEMA_VERSION constant exported from wizardSchema.js"
  - "computeStepSequence(answers) — pure function used by WizardContainer to derive the visible step list and by P-WZ-4 backtrack tests"
affects:
  - 08-03-dashboard (consumes Modal + RadioGroup if dashboard adds modals; consumes setActivePersona via wizard handoff URL ?persona=<id>)

# Tech tracking
tech-stack:
  added:
    - "Zod schemas in frontend (zod@3.25.76 already in 08-01 deps; first concrete usage)"
    - "@tanstack/react-query useMutation for POST /api/personas commit (already in 08-01 deps)"
  patterns:
    - "Step components are pure presentation: receive { answers, onAnswer, onNext, onBack, validationError, isFirstStep } via props; never import the store directly (P-ST-1 prop drilling avoidance via single-orchestrator pattern)"
    - "Pure-function logic isolated under pages/Wizard/lib/ with Vitest unit tests; WizardContainer wires logic to React state but performs no derivation itself"
    - "Branching is data-driven: computeStepSequence(answers) is the single source of truth for the rendered step list; UI never special-cases branches"
    - "RadioGroup pattern (visually-hidden input + clickable label) reusable across any radio-style picker; Playwright tests use label-text click to bypass label-intercepts-pointer-events guard"
    - "Draft persistence wraps Zustand persist storage shape (state.wizard.draft + schemaVersion) — no separate localStorage entries, no parallel write paths"
    - "Auto-navigation pattern: WizardSuccess uses useEffect + setTimeout(2000) cleared via return cleanup; user can short-circuit by clicking the visible CTA"

key-files:
  created:
    - "frontend/src/pages/Wizard/lib/wizardQuestions.js (110 lines) — 7 base questions + Q5.1 conditional + per-question heading/description constants (verbatim from CONTEXT.md)"
    - "frontend/src/pages/Wizard/lib/wizardSchema.js (88 lines) — 8 per-step Zod schemas + master AnswersSchema + WIZARD_SCHEMA_VERSION = 1"
    - "frontend/src/pages/Wizard/lib/wizardSteps.js (38 lines) — BASE_STEPS + computeStepSequence(answers) inserting retirementHorizon for age=18-29"
    - "frontend/src/pages/Wizard/lib/mapAnswersToPersona.js (90 lines) — deriveRiskTolerance + deriveInvestorType + deriveCapital + deriveName + composed mapAnswersToPersona; pure functions"
    - "frontend/src/pages/Wizard/lib/draftPersistence.js (80 lines) — DRAFT_KEY + loadDraft + clearDraft + isResumableDraft; schemaVersion gating"
    - "frontend/src/pages/Wizard/lib/mapAnswersToPersona.test.js (175 lines) — 16 Vitest cases including 5-archetype Set.size === 5 distinctness assertion (P-WZ-1)"
    - "frontend/src/pages/Wizard/lib/wizardSchema.test.js (160 lines) — 21 Vitest cases covering per-step schemas + computeStepSequence branching"
    - "frontend/src/pages/Wizard/lib/draftPersistence.test.js (105 lines) — 13 Vitest cases including schemaVersion mismatch auto-clear"
    - "frontend/src/pages/Wizard/WizardContainer.jsx (215 lines) — orchestrator: state, branching, commit, draft mount detection, resume modal"
    - "frontend/src/pages/Wizard/WizardContainer.module.css (32 lines) — container layout per UI-SPEC (640px max-width card on bg-primary)"
    - "frontend/src/pages/Wizard/WizardProgress.jsx (35 lines) — role=progressbar with current/total caption + filled bar"
    - "frontend/src/pages/Wizard/WizardProgress.module.css (28 lines) — bar with prefers-reduced-motion guard"
    - "frontend/src/pages/Wizard/steps/StepLayout.module.css (155 lines) — shared layout, button rows, custom inputs, preview panel, rationale panel, success card"
    - "frontend/src/pages/Wizard/steps/StepAge.jsx (32 lines)"
    - "frontend/src/pages/Wizard/steps/StepCapital.jsx (75 lines) — with conditional custom-amount numeric input"
    - "frontend/src/pages/Wizard/steps/StepHorizon.jsx (28 lines)"
    - "frontend/src/pages/Wizard/steps/StepDownturn.jsx (28 lines)"
    - "frontend/src/pages/Wizard/steps/StepGoal.jsx (44 lines) — native <select> per CONTEXT.md decisions"
    - "frontend/src/pages/Wizard/steps/StepRetirementHorizon.jsx (85 lines) — conditional, age=18-29 only, with custom-years numeric input"
    - "frontend/src/pages/Wizard/steps/StepInvestorType.jsx (32 lines)"
    - "frontend/src/pages/Wizard/steps/StepExperience.jsx (32 lines)"
    - "frontend/src/pages/Wizard/steps/WizardPreview.jsx (130 lines) — derives persona, editable name, DEPLOY_TEMPLATES_PREVIEW mirror, expandable rationale, age-clamp + experience-upgrade annotations"
    - "frontend/src/pages/Wizard/steps/WizardSuccess.jsx (35 lines) — IconCheck + auto-navigate after 2s + manual CTA"
    - "frontend/src/components/RadioGroup/RadioGroup.jsx (75 lines) — accessible visually-hidden input + clickable label pattern with arrow-key cycling and focus-visible outline"
    - "frontend/src/components/RadioGroup/RadioGroup.module.css (78 lines)"
    - "frontend/src/components/Modal/Modal.jsx (60 lines) — overlay + dialog with Escape close, click-outside close, focus management"
    - "frontend/src/components/Modal/Modal.module.css (28 lines)"
    - "tests/wizard.spec.mjs (305 lines) — 7 Playwright E2E tests + cleanup hook"
  modified:
    - "frontend/src/pages/Wizard/index.jsx — placeholder replaced with WizardContainer mount"

key-decisions:
  - "RadioGroup uses visually-hidden native <input type='radio'> + clickable <label> — preserves screen-reader semantics, keyboard arrow-key cycling, and focus-visible outline. Playwright getByLabel().click() trips on this pattern (label intercepts pointer events on the input), so the spec uses a clickOption helper that locates the label by text and clicks it directly."
  - "Step components are pure presentation: only WizardContainer reads/writes the Zustand store. Each step receives { answers, onAnswer, onNext, onBack, validationError, isFirstStep } via props. Avoids prop drilling beyond one level and keeps step components trivially testable in isolation (P-ST-1)."
  - "computeStepSequence is pure on answers, so changing age via Back from 30-44 to 18-29 dynamically inserts retirementHorizon on next render — no stale step indices, no special re-routing logic, no duplicate-question bug (P-WZ-4)."
  - "Draft persistence reuses the Zustand persist key 'apds-app-v1' rather than a separate apds-wizard-draft-v1 entry (08-01 SUMMARY flagged the reconciliation choice). One localStorage write path, one schemaVersion field, simpler invalidation."
  - "WIZARD_SCHEMA_VERSION = 1 is the only discriminator for stored-draft compatibility; bumping it on a breaking shape change auto-discards old drafts on load. Avoids confusing 'resume this old format' UX (P-WZ-2)."
  - "DEPLOY_TEMPLATES_PREVIEW in WizardPreview mirrors the server's 5-bucket asset weights (equity/bond/gold/cash/intl) for display only. Backend's DEPLOY_TEMPLATES (in src/services/personaStore.js) uses a richer 9-field structure (immediateDefensivePct, broadeningPct, etc.). Preview shows the simplified 5-bucket view per UI-SPEC since that's what users intuit."
  - "WizardPreview's editable name input uses React-controlled state with maxLength={100} matching the backend Zod constraint. JSX renders the value through default escape — no dangerouslySetInnerHTML anywhere in the wizard tree (P-WZ-3 enforced by static grep + by Playwright XSS test with <script>window.__xss=true</script> payload)."
  - "Auto-fix: Playwright getByLabel().click() failed on every radio step because the visually-hidden input gets located but the label intercepts pointer events. Fixed by introducing clickOption(page, labelText) helper that locates label by text and clicks it. This is a Playwright-pattern fix, not a UX bug — labels work fine for users via Tab + arrow keys + Space."

patterns-established:
  - "Pattern: Wizard pure-logic isolated under pages/Wizard/lib/ — schemas, questions, branching, mapping, draft persistence all unit-testable without React. Future wizards (e.g. portfolio-creation, persona-edit) can reuse this folder structure."
  - "Pattern: Step components are stateless presentational wrappers around shared form primitives (RadioGroup, Modal, Button). Container owns all state. Branching lives in computeStepSequence, not in if/else inside components."
  - "Pattern: P-WZ-1 acceptance test (Set.size === 5 over 5 archetypes) is reusable — any future mapping function with 'must produce non-trivial diversity across user types' requirement can use the same Set-of-stringified-tuples assertion."
  - "Pattern: Playwright clickOption helper documented in tests/wizard.spec.mjs comments — any future spec using RadioGroup-style components should reuse this helper. Avoids the visually-hidden-input + label-on-top pointer-events trap."
  - "Pattern: Draft persistence schemaVersion gate (loadDraft returns null + clears storage on mismatch) is a generic migration pattern — usable for any future Zustand-persisted state with breaking shape changes."

requirements-completed: [WIZ-01, WIZ-02, WIZ-03, WIZ-04, WIZ-05]

# Metrics
duration: 14m 12s
completed: 2026-04-18
---

# Phase 8 Plan 2: Investment Strategy Wizard — 7-question persona creator with branching, draft persistence, and POST /api/personas commit Summary

**7-question wizard at /wizard with WIZ-04 age-conditional branching (Q5.1 inserted for under-30, aggressive clamped for 60+), pure mapAnswersToPersona function unit-tested for 5-archetype distinctness, schema-versioned localStorage draft persistence, results preview with rationale, and POST /api/personas commit handing off to the dashboard with the new persona pre-selected.**

## Performance

- **Duration:** 14m 12s
- **Started:** 2026-04-18T23:18:20Z
- **Completed:** 2026-04-18T23:32:32Z
- **Tasks:** 3 (Task 1 file-creation + Vitest, Task 2 file-creation + manual smoke, Task 3 Playwright TDD)
- **Files created:** 28 (5 lib + 16 component + 3 test + 1 E2E spec + 3 supporting CSS = 28; index.jsx counted as modified)
- **Files modified:** 1 (frontend/src/pages/Wizard/index.jsx — placeholder replaced)
- **Bundle size:** 118.84 KB gzipped (delta from 08-01 baseline 96.4 KB → +22 KB; well under 300 KB budget; well under 30 KB target for wizard delta)
- **Vitest:** 61/61 pass (50 new wizard-lib tests + 11 from 08-01)
- **Backend test:unit:** 161/161 pass (no regression)
- **Playwright wizard.spec.mjs:** 7/7 pass
- **Playwright personas.spec.mjs:** 17/17 pass (no regression)
- **Playwright frontend-scaffold.spec.mjs:** 3/3 pass (no regression)

## Accomplishments

- Pure-logic foundation (Task 1): Zod schemas, question option arrays, branching step sequence, persona derivation, draft persistence — all unit-tested with the canonical 5-archetype distinctness proof (P-WZ-1)
- Wizard UI (Task 2): WizardContainer orchestrator + 8 step components + reusable RadioGroup + Modal + WizardProgress + WizardPreview + WizardSuccess; replaces 08-01 placeholder at /wizard
- Playwright E2E (Task 3): 7 tests covering happy path, both branching cases, draft persistence + resume, validation, XSS prevention, localStorage cleanup
- Zero regressions: 161 backend tests + 17 personas E2E + 3 scaffold E2E + 11 prior Vitest still pass

## Task Commits

Each task was committed atomically:

1. **Task 1: pure-logic foundation** — `3532d93` (feat)
2. **Task 2: wizard UI components** — `613bd92` (feat)
3. **Task 3: Playwright E2E spec** — `0a7bb44` (test)

Final metadata commit will follow this SUMMARY.

## WIZ-01..05 Requirement Coverage

| Req | Coverage | Files |
|-----|----------|-------|
| WIZ-01 | 7-question flow rendered in correct order; Next disabled until answer selected; per-step Zod validation on Next click | wizardQuestions.js, wizardSchema.js, WizardContainer.jsx, all 8 step components, tests/wizard.spec.mjs (test 1 + 5) |
| WIZ-02 | Draft persists via Zustand persist middleware after every answer change; resume modal on mount via isResumableDraft; cleared on commit success | WizardContainer.jsx (useEffect + clearWizardDraft), draftPersistence.js, tests/wizard.spec.mjs (test 4 + 7) |
| WIZ-03 | WizardPreview.jsx shows derived persona name (editable, max 100 chars), risk tolerance, capital, investor type, deployConfig template (5-bucket mirror), and expandable "Why this result?" rationale | WizardPreview.jsx, mapAnswersToPersona.js, tests/wizard.spec.mjs (test 1) |
| WIZ-04 | computeStepSequence inserts retirementHorizon for age=18-29; deriveRiskTolerance clamps aggressive → moderate for age=60+; preview annotates "(capped — not available for age 60+)" | wizardSteps.js, mapAnswersToPersona.js, WizardPreview.jsx, tests/wizard.spec.mjs (test 2 + 3) |
| WIZ-05 | useMutation calls apiFetch('/api/personas', POST, JSON body); on 201 success: clearWizardDraft + setActivePersona + WizardSuccess renders + auto-navigate after 2s to /dashboard?persona=<id> | WizardContainer.jsx, WizardSuccess.jsx, tests/wizard.spec.mjs (test 1 + 7) |

## P-WZ-1..4 Pitfall Coverage

| Pitfall | Mitigation | Test |
|---------|------------|------|
| **P-WZ-1** (trivial all-moderate mapping) | mapAnswersToPersona derives risk from age + downturn + horizon (not just one input); 5 canonical archetypes produce 5 distinct {riskTolerance, capital, investorType} triples | mapAnswersToPersona.test.js: `Set(triples).size === 5` assertion in "5 distinct triples" test |
| **P-WZ-2** (orphaned drafts after schema change) | WIZARD_SCHEMA_VERSION = 1 constant; loadDraft returns null + clears storage on mismatch; isResumableDraft validates version + non-empty answers | draftPersistence.test.js: "loadDraft returns null AND clears storage on schemaVersion mismatch" + "isResumableDraft false for mismatched schemaVersion" |
| **P-WZ-3** (XSS via persona name) | No dangerouslySetInnerHTML anywhere in wizard; React-controlled input with maxLength={100}; default JSX escaping for rendered name | tests/wizard.spec.mjs test 6: injects `<script>window.__xss=true</script>` and asserts `window.__xss === undefined` after render. Plus static grep `! grep -rE "dangerouslySetInnerHTML\s*[=:]" frontend/src/pages/Wizard/` returns clean. |
| **P-WZ-4** (stale step state on backtrack) | answers stored as flat object keyed by stepId; computeStepSequence is pure on answers — Back from Q2 → Q1 → change age → forward Next dynamically inserts/removes retirementHorizon | wizardSchema.test.js: "computeStepSequence returns 9 steps for age=18-29" + "returns 8 steps for age=30-44 (no retirement insertion)" |

## Bundle Size Delta from 08-01 Baseline

| Build | JS bundle (gzipped) | Delta |
|-------|---------------------|-------|
| 08-01 baseline | 96.4 KB | — |
| 08-02 (wizard added) | 118.84 KB | +22.44 KB |
| Budget (UI-SPEC P-FE-4) | ≤300 KB | well under |
| Plan target for 08-02 delta | <30 KB | hit (22.44 KB) |

Recharts chunk has not yet materialized (no recharts import in 08-02). Plan 08-03 will trigger the recharts chunk extraction.

## Frozen Contracts Handed to 08-03

08-03 (Dashboard) can consume these without re-implementing:

| Contract | Path | What 08-03 may use |
|----------|------|--------------------|
| Modal | frontend/src/components/Modal/Modal.jsx | Dashboard could use for delete-persona confirmation, settings dialogs, etc. |
| RadioGroup | frontend/src/components/RadioGroup/RadioGroup.jsx | Reusable for any future dashboard radio picker (theme toggle would need a different pattern) |
| Wizard slice in store | frontend/src/store/appStore.js (08-01 frozen, unchanged) | persona.activeId is already set on commit success → dashboard mounts with new persona pre-selected via /dashboard?persona=<id> handoff URL |
| persona.activeId set by wizard | useAppStore | 08-03 reads useAppStore(s => s.persona.activeId) and uses query-string ?persona=<id> override |

08-02 did NOT touch:
- frontend/src/store/appStore.js (08-01 frozen)
- frontend/src/lib/apiClient.js (08-01 frozen)
- frontend/src/components/Button/Button.jsx (08-01 frozen)
- frontend/src/icons/index.jsx (08-01 frozen — IconCheck + IconChevron consumed)
- frontend/src/routes/router.jsx (route paths unchanged; only the WizardPage component import resolves to new code)
- frontend/src/styles/tokens.css (08-01 frozen)
- frontend/src/components/Skeleton, ErrorBoundary, VersionBanner (08-01 frozen, untouched)

## Files Created/Modified

### Pure logic (Task 1)
- `frontend/src/pages/Wizard/lib/wizardQuestions.js` — 7 question option arrays + headings/descriptions verbatim from CONTEXT.md
- `frontend/src/pages/Wizard/lib/wizardSchema.js` — 8 per-step Zod schemas + master AnswersSchema + WIZARD_SCHEMA_VERSION
- `frontend/src/pages/Wizard/lib/wizardSteps.js` — BASE_STEPS + computeStepSequence(answers) for WIZ-04 branching
- `frontend/src/pages/Wizard/lib/mapAnswersToPersona.js` — deriveRiskTolerance + deriveInvestorType + deriveCapital + deriveName + composed export
- `frontend/src/pages/Wizard/lib/draftPersistence.js` — DRAFT_KEY + loadDraft + clearDraft + isResumableDraft
- `frontend/src/pages/Wizard/lib/mapAnswersToPersona.test.js` — 16 Vitest cases, 5-archetype Set.size=== 5 assertion
- `frontend/src/pages/Wizard/lib/wizardSchema.test.js` — 21 Vitest cases (per-step + computeStepSequence + AnswersSchema)
- `frontend/src/pages/Wizard/lib/draftPersistence.test.js` — 13 Vitest cases (load/clear/resumable + schemaVersion gate)

### UI components (Task 2)
- `frontend/src/pages/Wizard/index.jsx` — MODIFIED: placeholder replaced with WizardContainer mount
- `frontend/src/pages/Wizard/WizardContainer.jsx` — orchestrator: state + branching + commit + draft mount detection + resume modal
- `frontend/src/pages/Wizard/WizardContainer.module.css` — 640px max-width card per UI-SPEC
- `frontend/src/pages/Wizard/WizardProgress.jsx` — role=progressbar with current/total caption + filled bar
- `frontend/src/pages/Wizard/WizardProgress.module.css` — 4px bar with prefers-reduced-motion guard
- `frontend/src/pages/Wizard/steps/StepLayout.module.css` — shared step layout, button rows, custom inputs, preview panel, rationale panel, success card
- `frontend/src/pages/Wizard/steps/StepAge.jsx`
- `frontend/src/pages/Wizard/steps/StepCapital.jsx` — with conditional custom-amount numeric input
- `frontend/src/pages/Wizard/steps/StepHorizon.jsx`
- `frontend/src/pages/Wizard/steps/StepDownturn.jsx`
- `frontend/src/pages/Wizard/steps/StepGoal.jsx` — native <select>
- `frontend/src/pages/Wizard/steps/StepRetirementHorizon.jsx` — conditional, age=18-29 only
- `frontend/src/pages/Wizard/steps/StepInvestorType.jsx`
- `frontend/src/pages/Wizard/steps/StepExperience.jsx`
- `frontend/src/pages/Wizard/steps/WizardPreview.jsx` — derived persona + editable name + DEPLOY template + rationale
- `frontend/src/pages/Wizard/steps/WizardSuccess.jsx` — IconCheck + auto-navigate after 2s
- `frontend/src/components/RadioGroup/RadioGroup.jsx` — visually-hidden input + clickable label
- `frontend/src/components/RadioGroup/RadioGroup.module.css` — accent border on selected, focus-visible outline
- `frontend/src/components/Modal/Modal.jsx` — overlay + dialog with Escape close + focus management
- `frontend/src/components/Modal/Modal.module.css` — 480px max-width centered

### E2E (Task 3)
- `tests/wizard.spec.mjs` — 7 Playwright tests + afterAll cleanup hook + clickOption helper

## Decisions Made

- **RadioGroup pattern (visually-hidden input + clickable label):** preserves screen-reader semantics, keyboard arrow-key cycling, and focus-visible outline. Trade-off: Playwright `getByLabel().click()` trips because the label intercepts pointer events on the hidden input. Fix is a test-side helper (`clickOption(page, labelText)`) — not a UX bug.
- **Step components are pure presentation:** only WizardContainer reads/writes the store. Trade-off: more prop wiring vs. simpler isolation testing and cleaner store hierarchy.
- **computeStepSequence is pure on answers:** changing age via Back recomputes the visible step list on next render — no stale indices, no special re-routing logic. P-WZ-4 mitigation by design.
- **Draft persistence reuses Zustand persist key 'apds-app-v1':** rather than a separate apds-wizard-draft-v1 entry. One localStorage write path, one schemaVersion field. (08-01 SUMMARY flagged this reconciliation; 08-02 chose unification.)
- **WIZARD_SCHEMA_VERSION discriminates stored-draft compatibility:** loadDraft returns null + clears storage on mismatch. Avoids "resume this old format" UX confusion.
- **DEPLOY_TEMPLATES_PREVIEW (5 bucket: equity/bond/gold/cash/intl) ≠ backend DEPLOY_TEMPLATES (9-field):** preview shows the simplified user-facing 5-bucket view per UI-SPEC; backend is authoritative for the actual deployment config. Preview includes the disclaimer "Approximate template — actual deployment configurable later" implicitly via the heading "(template)".
- **WizardPreview uses React default JSX escape for the persona name input:** no dangerouslySetInnerHTML. P-WZ-3 mitigation enforced by static grep + Playwright XSS test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Playwright getByLabel().click() trips on label-intercepts-pointer-events**
- **Found during:** Task 3 (running tests/wizard.spec.mjs)
- **Issue:** All 7 wizard E2E tests timed out on the first `page.getByLabel('30 to 44').click()` call. Playwright correctly located the visually-hidden `<input type="radio">` but the click was blocked because the styled `<label>` sits on top of the input and intercepts pointer events ("label intercepts pointer events" warning).
- **Fix:** Introduced helper `async function clickOption(page, labelText) { await page.locator('label', { hasText: labelText }).first().click(); }` and replaced all 32 `getByLabel().click()` call sites with `clickOption(page, ...)`. Labels are clickable by design — clicking a `<label for="…">` natively forwards focus and check to the input. Documented the trap in the spec's header comment.
- **Files modified:** tests/wizard.spec.mjs (rewritten with helper)
- **Verification:** All 7 tests pass after the fix; backend personas.spec.mjs (17/17), frontend-scaffold.spec.mjs (3/3), and backend test:unit (161/161) unchanged.
- **Committed in:** 0a7bb44 (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 — Playwright pattern bug, not a UX/code bug)
**Impact on plan:** Zero scope creep. The fix is test-side only; production code is unchanged. The clickOption helper is documented for reuse by 08-03 if it adds RadioGroup-based controls.

## Issues Encountered

- Playwright label-intercepts-pointer-events trap (documented above as Rule 1 deviation; fixed inline).
- No other issues. Vite 8 build, Vitest run, server boot, and persona POST all worked first time.

## User Setup Required

None — no external service configuration required for the wizard. The wizard depends only on the backend's POST /api/personas endpoint (already operational from Phase 7).

## Next Phase Readiness

**Ready for 08-03 (Dashboard):**
- `useAppStore(s => s.persona.activeId)` will be set by wizard commit (handoff URL `/dashboard?persona=<id>`)
- `Modal` and `RadioGroup` components available for any dashboard modals/pickers
- `mapAnswersToPersona` is exported but not strictly needed by 08-03 (dashboard reads personas from /api/personas, not wizard answers)
- All 08-01 frozen contracts (apiClient, store other slices, Button, design tokens, router placeholder for /dashboard, recharts manualChunks pre-split) untouched

**No blockers for 08-03.** Both 08-02 and 08-03 share 08-01's foundation; 08-02 adds wizard-specific files under pages/Wizard/ + components/RadioGroup/ + components/Modal/ — none conflict with the dashboard's pages/Dashboard/ + dashboard-specific components.

**Carried-forward concern (from 08-01):**
- Pre-existing 8 E2E failures (rate-limit header format + Phase-4 400→422 contract drift) remain documented in milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md. 08-02 did not touch any rate-limit or v1.1 schema code.

---
*Phase: 08-frontend-react-vite-wizard-dashboard-integration*
*Completed: 2026-04-18*

## Self-Check: PASSED

Verified after writing SUMMARY:

- `[ -f frontend/src/pages/Wizard/lib/wizardSchema.js ]` → FOUND
- `[ -f frontend/src/pages/Wizard/lib/wizardQuestions.js ]` → FOUND
- `[ -f frontend/src/pages/Wizard/lib/wizardSteps.js ]` → FOUND
- `[ -f frontend/src/pages/Wizard/lib/mapAnswersToPersona.js ]` → FOUND
- `[ -f frontend/src/pages/Wizard/lib/draftPersistence.js ]` → FOUND
- `[ -f frontend/src/pages/Wizard/WizardContainer.jsx ]` → FOUND
- `[ -f frontend/src/pages/Wizard/WizardProgress.jsx ]` → FOUND
- `[ -f frontend/src/pages/Wizard/steps/WizardPreview.jsx ]` → FOUND
- `[ -f frontend/src/pages/Wizard/steps/WizardSuccess.jsx ]` → FOUND
- `[ -f frontend/src/pages/Wizard/steps/StepAge.jsx ]` and 7 sibling step components → FOUND
- `[ -f frontend/src/components/RadioGroup/RadioGroup.jsx ]` → FOUND
- `[ -f frontend/src/components/Modal/Modal.jsx ]` → FOUND
- `[ -f tests/wizard.spec.mjs ]` → FOUND
- `git log --oneline | grep 3532d93` → FOUND (Task 1 commit)
- `git log --oneline | grep 613bd92` → FOUND (Task 2 commit)
- `git log --oneline | grep 0a7bb44` → FOUND (Task 3 commit)
- 161/161 backend tests pass (no regression)
- 61/61 Vitest tests pass (50 new + 11 from 08-01)
- 7/7 wizard E2E pass; 17/17 personas E2E pass; 3/3 frontend-scaffold E2E pass
- Bundle 118.84 KB gzipped (under 300 KB budget; +22 KB delta from 08-01)
- `! grep -rE "dangerouslySetInnerHTML\s*[=:]" frontend/src/pages/Wizard/ frontend/src/components/` returns CLEAN (P-WZ-3)
