---
phase: 10
plan: 10-01
subsystem: frontend
tags: [tech-debt, refactor, disclaimer, debt-03, dry, tdd]
requirements: [DEBT-03]
requires:
  - phase: 8
    provides: "DisclaimerBanner component with full + compact variants"
provides:
  - "DisclaimerBanner 'footer' variant — third variant rendering the exact dashboard footer copy 'Not investment advice. Consult a licensed financial advisor.' as a bare <p className={styles.footer}>"
  - "Single source of truth for footer disclaimer copy — FOOTER_COPY constant lives ONLY in DisclaimerBanner.jsx after Footer.jsx refactor"
  - "DisclaimerBanner.test.jsx — 5-case Vitest regression suite covering full / compact / footer variants + role=note exclusivity + unknown-variant fallback"
  - ".footer CSS class in DisclaimerBanner.module.css (font-size 12px, color var(--text-muted), margin 0)"
affects:
  - "frontend/src/pages/Dashboard/Footer.jsx — FOOTER_COPY constant deleted; component now delegates copy to <DisclaimerBanner variant='footer' />"
  - "frontend/src/pages/Dashboard/Footer.module.css — `.footer p` rule removed (typography ownership migrated to DisclaimerBanner); outer `.footer` wrapper unchanged"
tech-stack:
  added: []
  patterns:
    - "Add-new-variant refactor (not repurpose-existing) — preserves locked copy on signal cards + VersionBanner + News tab"
    - "Character-for-character assertion via `textContent` string equality, not partial regex match"
    - "Variant branch ordering preserves default short-circuit (footer → compact → full)"
key-files:
  created:
    - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx"
  modified:
    - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx"
    - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css"
    - "frontend/src/pages/Dashboard/Footer.jsx"
    - "frontend/src/pages/Dashboard/Footer.module.css"
decisions:
  - "Added a NEW 'footer' variant (third variant) rather than repurposing 'compact' — 'compact' still renders the shorter 'Not investment advice.' string used by Phase 8 signal cards + VersionBanner, so reusing it would have broken those surfaces"
  - "Variant branch ordering: footer → compact → full (default). Unknown variants fall back to `full` (verified by Test 5)"
  - "CSS `.footer` class added to DisclaimerBanner.module.css with font-size 12px / color var(--text-muted) / margin 0 — byte-for-byte match to the former Footer.module.css `.footer p` rule"
  - "Footer.jsx JSDoc refactored to mention the variant by name (not as JSX literal) so grep for `DisclaimerBanner variant=\"footer\"` yields exactly one match (the JSX usage), satisfying the strict acceptance-criterion count"
metrics:
  duration: "3m 7s"
  tasks_completed: 3
  files_created: 1
  files_modified: 4
  commits: 2
  completed_date: "2026-04-19"
---

# Phase 10 Plan 01: Disclaimer Footer Variant Summary

**One-liner:** Added a new `footer` variant to `<DisclaimerBanner />` that renders the locked dashboard footer copy verbatim, refactored `Footer.jsx` to consume it, and confirmed zero user-visible change via a 5-case Vitest suite plus the 8-test Playwright dashboard regression — closing v2.0 tech-debt INT-LOW-1 (DEBT-03).

## Tasks Executed

| # | Task | Commit | Status |
| - | ---- | ------ | ------ |
| 1 | Add DisclaimerBanner footer variant with Vitest suite (TDD) | `b040fe8` | PASS (5/5 new tests green) |
| 2 | Refactor Footer.jsx to use DisclaimerBanner, remove FOOTER_COPY, run Playwright regression | `91914e2` | PASS (8/8 dashboard E2E green, 82/82 in-scope unit tests green) |
| 3 | Align ROADMAP + REQUIREMENTS copy to locked `variant="footer"` decision | no-op (see Deviations) | PRE-COMPLETED |

## Files Touched

| File | Delta | Change |
| ---- | ----- | ------ |
| `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` | +13 lines | Added `FOOTER_COPY` constant + `variant === 'footer'` branch; JSDoc variant union extended with `'footer'` |
| `frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css` | +11 lines | Appended `.footer` class (font-size 12px, color `var(--text-muted)`, margin 0) — byte-for-byte match to former Footer rule |
| `frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx` | +47 lines (new) | 5 Vitest cases — full/compact/footer character-match + role=note exclusivity on footer + unknown-variant fallback |
| `frontend/src/pages/Dashboard/Footer.jsx` | −6 / +3 lines | Deleted `FOOTER_COPY` constant; now renders `<DisclaimerBanner variant="footer" />`; import-only 3-LOC body |
| `frontend/src/pages/Dashboard/Footer.module.css` | −5 lines | Removed `.footer p` rule (typography owned by DisclaimerBanner now); outer `.footer` wrapper unchanged |

Net delta: **+63 / −11 lines** across 5 files (including the new test file). Pure refactor — no new runtime behavior.

## Test Commands — Green Output

### Vitest unit (DisclaimerBanner only)

```
$ cd frontend && npm test -- DisclaimerBanner.test --run

RUN  v4.1.4 /home/claude/projects/jdsbo/APDS-complete/frontend

Test Files  1 passed (1)
     Tests  5 passed (5)
  Duration  876ms
```

### Vitest full frontend suite (in-scope files — excluding HoldingsEditor which is plan 10-02 territory)

```
$ cd frontend && npm test -- --run --exclude='**/HoldingsEditor/**'

Test Files  8 passed (8)
     Tests  82 passed (82)
  Duration  6.15s
```

### Playwright dashboard regression

```
$ npm run build --prefix frontend && npx playwright test tests/dashboard.spec.mjs --reporter=line

Running 8 tests using 1 worker
[1/8] renders hero + tab bar + footer with locked disclaimer copy
[2/8] persona switching keeps active tab without page navigation
[3/8] Forecast tab: horizon chips + FCST-07 disclaimer visible
[4/8] News tab: persistent disclaimer banner top + bottom (SIG-05, P-NW-5)
[5/8] Signal card click navigates to detail page (SIG-06)
[6/8] Settings tab: theme toggle switches html data-theme attribute
[7/8] Recharts is in a separate lazy chunk (P-FE-4)
[8/8] client router has no /api routes (P-FE-3 regression guard)
  8 passed (8.9s)
```

Test (1) is the DEBT-03 gate — it asserts the footer still renders exactly `'Not investment advice. Consult a licensed financial advisor.'`. Pass.

## Requirements Mapping

| ID | Requirement | Evidence |
| -- | ----------- | -------- |
| DEBT-03 (INT-LOW-1) | Footer.jsx renders `<DisclaimerBanner variant="footer" />` instead of inline copy; single source of truth for disclaimer text | `grep -c FOOTER_COPY frontend/src/pages/Dashboard/Footer.jsx` = **0**; `grep -c 'DisclaimerBanner variant="footer"' frontend/src/pages/Dashboard/Footer.jsx` = **1**; `grep -rl "Consult a licensed financial advisor" frontend/src/` returns ONLY the DisclaimerBanner source + its test file |

## Deviations from Plan

### Rule 3 - Blocking: Task 3 pre-completed in prior planning pass

- **Task:** Task 3 — Align ROADMAP.md Phase 10 Success Criterion #5 and REQUIREMENTS.md DEBT-03 bullet from `variant="compact"` to `variant="footer"`.
- **Found during:** Task 3 read-first step.
- **Blocker:** The `OLD:` string the plan expected (`variant="compact"`) does not exist in either file. Both files already say `variant="footer"` — presumably corrected during milestone roadmap authoring (commit `0305642 docs: create milestone v2.1 roadmap`) before this plan was finalized.
- **Fix:** No-op — the task's intent (docs aligned with locked CONTEXT.md decision) is already satisfied. Skipped the textual replacement but verified the invariant:
  - `grep -cF 'variant="footer"' .planning/ROADMAP.md` = **1** ✓
  - `grep -cF 'variant="footer"' .planning/REQUIREMENTS.md` = **1** ✓
  - `grep -n 'variant="compact"' .planning/ROADMAP.md .planning/REQUIREMENTS.md | grep -i 'DEBT-03\|Footer renders'` = empty ✓
  - Plan's automated check prints: `OK — no compact variant references remain for DEBT-03/Footer`
- **Files modified:** none
- **Commit:** none (no delta — git commit protocol says "do not create an empty commit")

### Rule 3 - Blocking: Task 2 grep-count pedantry fix

- **Found during:** Task 2 acceptance-criteria grep check.
- **Issue:** The acceptance criterion required `grep 'DisclaimerBanner variant="footer"' Footer.jsx` to match **exactly once**, but my initial Footer.jsx included the literal `<DisclaimerBanner variant="footer" />` phrase twice — once in the JSDoc comment explaining the component, once as the actual JSX. Grep returned 2.
- **Fix:** Reworded the JSDoc to say "the DisclaimerBanner footer variant" in prose instead of repeating the JSX attribute form. Post-fix grep = 1 ✓.
- **Files modified:** `frontend/src/pages/Dashboard/Footer.jsx` (1-line comment reword inside Task 2's existing commit — no extra commit).

## Out-of-Scope Observations (Deferred — Plan 10-02 Territory)

During Task 2's `npm test -- --run` pass, one test in `src/components/HoldingsEditor/weightSum.test.js` failed (`isWeightSumValid accepts sums within tolerance of 1.0` — expected `true`, received `false`). This file is owned by the parallel-executing plan 10-02 (Holdings Editor) and is NOT caused by plan 10-01's changes. Per the SCOPE BOUNDARY rule, I did not fix it. Plan 10-02 will encounter the same failure in its own execution loop and handle it there. Running Vitest with `--exclude='**/HoldingsEditor/**'` confirms **82/82 in-scope tests green** with plan 10-01 changes applied.

## Authentication Gates

None. Plan 10-01 is a pure local-file refactor with no external service interaction.

## Self-Check

### Files — exist on disk

- [x] FOUND: `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx`
- [x] FOUND: `frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css`
- [x] FOUND: `frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx` (new)
- [x] FOUND: `frontend/src/pages/Dashboard/Footer.jsx`
- [x] FOUND: `frontend/src/pages/Dashboard/Footer.module.css`

### Commits — exist in git log

- [x] FOUND: `b040fe8` — feat(10-01): add DisclaimerBanner footer variant (DEBT-03 Task 1)
- [x] FOUND: `91914e2` — refactor(10-01): Footer.jsx delegates disclaimer to DisclaimerBanner (DEBT-03 Task 2)
- [N/A] Task 3 no-op — no commit expected (see Deviations)

### Grep invariants — satisfied

- [x] `grep -c FOOTER_COPY frontend/src/pages/Dashboard/Footer.jsx` = 0 (constant removed)
- [x] `grep -c 'DisclaimerBanner variant="footer"' frontend/src/pages/Dashboard/Footer.jsx` = 1 (exact JSX usage)
- [x] `grep -c 'variant === '"'"'footer'"'"'' frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` = 1
- [x] `grep -rl 'Consult a licensed financial advisor' frontend/src/` = 2 files (DisclaimerBanner.jsx + its test)
- [x] `grep -cF 'variant="footer"' .planning/ROADMAP.md` = 1
- [x] `grep -cF 'variant="footer"' .planning/REQUIREMENTS.md` = 1

## Self-Check: PASSED
