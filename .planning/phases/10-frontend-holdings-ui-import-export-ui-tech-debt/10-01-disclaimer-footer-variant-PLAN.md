---
plan_id: "10-01"
plan: 1
phase: "10-frontend-holdings-ui-import-export-ui-tech-debt"
wave: 1
depends_on: []
requirements: ["DEBT-03"]
files_modified:
  - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx"
  - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css"
  - "frontend/src/pages/Dashboard/Footer.jsx"
  - "frontend/src/pages/Dashboard/Footer.module.css"
  - ".planning/ROADMAP.md"
  - ".planning/REQUIREMENTS.md"
files_created:
  - "frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    - "DisclaimerBanner accepts variant='footer' and renders exactly 'Not investment advice. Consult a licensed financial advisor.'"
    - "Footer.jsx no longer contains the FOOTER_COPY constant — the string lives only in DisclaimerBanner.jsx"
    - "Existing 'compact' and 'full' variants render unchanged copy — Phase 8 signal cards, News tab, and VersionBanner are regression-safe"
    - "Dashboard footer visual output is byte-for-byte identical to before the refactor"
  artifacts:
    - path: "frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx"
      provides: "Three variants: 'full' (default), 'compact', 'footer'. Footer variant renders <p className={styles.footer}>{FOOTER_COPY}</p>."
      contains: "variant === 'footer'"
    - path: "frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css"
      provides: ".footer class — font-size 12px, color var(--text-muted), margin 0 (matches current Footer.module.css .footer p exactly)"
      contains: ".footer"
    - path: "frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx"
      provides: "Vitest suite asserting exact copy of every variant + footer-variant character-match"
      contains: "Not investment advice. Consult a licensed financial advisor."
    - path: "frontend/src/pages/Dashboard/Footer.jsx"
      provides: "Footer wraps <DisclaimerBanner variant='footer' /> inside <footer className={styles.footer}>; FOOTER_COPY constant deleted"
      contains: "<DisclaimerBanner variant=\"footer\""
    - path: "frontend/src/pages/Dashboard/Footer.module.css"
      provides: ".footer outer wrapper styles unchanged; .footer p rule removed (now owned by DisclaimerBanner)"
      contains: ".footer"
  key_links:
    - from: "frontend/src/pages/Dashboard/Footer.jsx"
      to: "frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx"
      via: "named import"
      pattern: "import \\{ DisclaimerBanner \\} from"
    - from: "frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx"
      to: "Single source of truth for footer disclaimer string"
      via: "FOOTER_COPY constant inside DisclaimerBanner"
      pattern: "Consult a licensed financial advisor"
---

<objective>
Add a new `footer` variant to `DisclaimerBanner.jsx` that renders the exact existing Footer copy (`Not investment advice. Consult a licensed financial advisor.`) and refactor `Footer.jsx` to consume it. This establishes single-source-of-truth for the footer disclaimer string, addressing **DEBT-03** (v2.0 audit INT-LOW-1). Zero user-visible change is permitted — the refactor is gated by a character-for-character assertion and a Playwright regression.

Purpose: The footer currently holds a hardcoded copy string that duplicates the policy owned by DisclaimerBanner. When the legal language needs to change (SEC §202(a)(11) anti-advisory posture), editors must find every copy. Consolidating in DisclaimerBanner makes the copy policy auditable from one file.

Output: Extended DisclaimerBanner with a new `footer` branch, new `.footer` CSS class, new DisclaimerBanner test file, refactored Footer.jsx (3 LOC delta), simplified Footer.module.css (removes `.footer p` rule).
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md
@.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md
@frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx
@frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css
@frontend/src/pages/Dashboard/Footer.jsx
@frontend/src/pages/Dashboard/Footer.module.css

<interfaces>
<!-- Current DisclaimerBanner (frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx) -->
```jsx
const FULL_COPY =
  'APDS is a research and educational tool. Information shown is not investment advice. Consult a licensed financial advisor before making investment decisions.';
const COMPACT_COPY = 'Not investment advice.';

export function DisclaimerBanner({ variant = 'full' }) {
  if (variant === 'compact') {
    return <p className={styles.compact}>{COMPACT_COPY}</p>;
  }
  return (
    <aside className={styles.full} role="note" aria-label="Investment advice disclaimer">
      <IconInfo size={20} aria-hidden="true" />
      <p>{FULL_COPY}</p>
    </aside>
  );
}
```

<!-- Current Footer (frontend/src/pages/Dashboard/Footer.jsx) -->
```jsx
const FOOTER_COPY = 'Not investment advice. Consult a licensed financial advisor.';
export function Footer() {
  return (
    <footer className={styles.footer}>
      <p>{FOOTER_COPY}</p>
    </footer>
  );
}
```

<!-- Current Footer.module.css .footer p rule (to be migrated to DisclaimerBanner) -->
```css
.footer p {
  font-size: 12px;
  color: var(--text-muted);
  margin: 0;
}
```

<!-- DisclaimerBanner.module.css already has .compact with identical typography. New .footer class must mirror .compact's typography but with margin:0 (no top margin, since Footer wrapper owns layout). -->
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Add DisclaimerBanner footer variant with Vitest suite</name>
  <read_first>
    - frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx (current 39 lines)
    - frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css (existing .full and .compact rules)
    - frontend/src/pages/Dashboard/Footer.module.css (source of byte-for-byte typography: font-size 12px, color var(--text-muted), margin 0)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md (§ Footer (DEBT-03 refactor) — implementation contract)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-RESEARCH.md (§ User Constraints > DEBT-03 — locked decision to ADD a new variant rather than repurpose `compact`)
  </read_first>
  <behavior>
    - Test 1 (existing full variant unchanged): `<DisclaimerBanner />` (default) renders role="note" with text starting "APDS is a research and educational tool. Information shown is not investment advice. Consult a licensed financial advisor before making investment decisions." — guard against regression in signal detail + News tab.
    - Test 2 (existing compact variant unchanged): `<DisclaimerBanner variant="compact" />` renders exactly the string `Not investment advice.` (4 words, no advisor sentence) — guard against regression in signal cards + VersionBanner.
    - Test 3 (new footer variant exact copy): `<DisclaimerBanner variant="footer" />` renders exactly the string `Not investment advice. Consult a licensed financial advisor.` — character-for-character match to current Footer.jsx FOOTER_COPY. Assert with `getByText` + string equality, NOT partial match.
    - Test 4 (footer variant semantics): footer variant renders a `<p>` with the `styles.footer` class applied; NOT wrapped in an `<aside>` (unlike the `full` variant). No `role="note"` on the footer variant — the outer `<footer>` element owns the landmark semantics.
    - Test 5 (unknown variant fallback): `<DisclaimerBanner variant="unknown" />` falls back to the `full` variant (preserves existing `variant = 'full'` default path) — covers defensive branching.
  </behavior>
  <action>
1. **Write the tests FIRST** (RED) at `frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx`:

```jsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DisclaimerBanner } from './DisclaimerBanner.jsx';

describe('DisclaimerBanner', () => {
  it('full variant (default) renders the full disclaimer copy with role="note"', () => {
    render(<DisclaimerBanner />);
    expect(screen.getByRole('note')).toHaveTextContent(
      /APDS is a research and educational tool\. Information shown is not investment advice\. Consult a licensed financial advisor before making investment decisions\./
    );
  });

  it('compact variant renders exactly "Not investment advice." (no advisor sentence)', () => {
    const { container } = render(<DisclaimerBanner variant="compact" />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    expect(p.textContent).toBe('Not investment advice.');
  });

  it('footer variant renders exactly "Not investment advice. Consult a licensed financial advisor."', () => {
    const { container } = render(<DisclaimerBanner variant="footer" />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    // DEBT-03 character-for-character contract — any drift breaks the regression gate.
    expect(p.textContent).toBe('Not investment advice. Consult a licensed financial advisor.');
  });

  it('footer variant is a bare <p> without role="note" (outer <footer> owns landmark)', () => {
    render(<DisclaimerBanner variant="footer" />);
    // role="note" belongs to `full` variant only.
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('unknown variant falls back to full (safe default)', () => {
    render(<DisclaimerBanner variant="unknown" />);
    expect(screen.getByRole('note')).toBeInTheDocument();
  });
});
```

Run `cd frontend && npm test -- DisclaimerBanner.test` — MUST FAIL (footer variant does not exist yet).

2. **Extend `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx`** (GREEN):

Add the `FOOTER_COPY` constant below `COMPACT_COPY` and add an early-return branch for the footer variant BEFORE the existing compact branch (order preserves existing-variant short-circuits). Add `'footer'` to the JSDoc variant union. After change the component body reads:

```jsx
const FOOTER_COPY = 'Not investment advice. Consult a licensed financial advisor.';

/**
 * @param {{ variant?: 'full' | 'compact' | 'footer' }} props
 */
export function DisclaimerBanner({ variant = 'full' }) {
  if (variant === 'footer') {
    return <p className={styles.footer}>{FOOTER_COPY}</p>;
  }
  if (variant === 'compact') {
    return <p className={styles.compact}>{COMPACT_COPY}</p>;
  }
  return (
    <aside
      className={styles.full}
      role="note"
      aria-label="Investment advice disclaimer"
    >
      <IconInfo size={20} aria-hidden="true" />
      <p>{FULL_COPY}</p>
    </aside>
  );
}
```

Do NOT mutate `FULL_COPY` or `COMPACT_COPY`. Do NOT change the JSX output of the existing variants.

3. **Add `.footer` class to `frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css`**:

Append after the existing `.compact` rule:

```css
.footer {
  font-size: 12px;
  color: var(--text-muted);
  margin: 0;
}
```

Rationale: byte-for-byte match to current `Footer.module.css .footer p` rule (verified in 10-UI-SPEC.md § Footer). Intentionally NO `margin: var(--space-2) 0 0 0` (the compact variant has top margin; the footer wrapper owns layout for the footer variant).

4. Re-run `cd frontend && npm test -- DisclaimerBanner.test` — ALL 5 TESTS MUST PASS.
  </action>
  <verify>
    <automated>cd frontend && npm test -- DisclaimerBanner.test --run</automated>
  </verify>
  <acceptance_criteria>
    - `frontend/src/components/DisclaimerBanner/DisclaimerBanner.test.jsx` exists and is non-empty
    - grep `"Not investment advice. Consult a licensed financial advisor."` in `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` matches exactly once (the FOOTER_COPY constant)
    - grep `variant === 'footer'` in `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` matches exactly once
    - grep `\.footer\s*\{` in `frontend/src/components/DisclaimerBanner/DisclaimerBanner.module.css` matches exactly once
    - grep `Not investment advice\.` in `frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx` matches exactly twice (COMPACT_COPY + FOOTER_COPY)
    - All 5 Vitest cases pass: `cd frontend && npm test -- DisclaimerBanner.test --run` exits 0
    - No change to the existing `FULL_COPY` or `COMPACT_COPY` string literals (grep `APDS is a research and educational tool` still matches, grep `const COMPACT_COPY = 'Not investment advice.'` still matches exactly once)
  </acceptance_criteria>
  <done>DisclaimerBanner exposes three variants. The footer variant renders the exact Footer copy. Existing compact and full variants are unchanged. Vitest suite is green. No regression in existing snapshot tests (signal cards, VersionBanner, News tab).</done>
</task>

<task type="auto">
  <name>Task 2: Refactor Footer.jsx to use DisclaimerBanner, remove FOOTER_COPY constant, run Playwright regression</name>
  <read_first>
    - frontend/src/pages/Dashboard/Footer.jsx (17 lines — full file)
    - frontend/src/pages/Dashboard/Footer.module.css (17 lines — full file)
    - frontend/src/components/DisclaimerBanner/DisclaimerBanner.jsx (after Task 1 — footer variant available)
    - tests/dashboard.spec.mjs (existing Playwright spec — verify current footer-text assertion still present and passes unchanged)
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-UI-SPEC.md (§ Footer (DEBT-03 refactor) — exact JSX contract)
  </read_first>
  <action>
1. **Replace the body of `frontend/src/pages/Dashboard/Footer.jsx`** so the file reads exactly:

```jsx
import { DisclaimerBanner } from '../../components/DisclaimerBanner/DisclaimerBanner.jsx';
import styles from './Footer.module.css';

/*
 * Footer — locked compact disclaimer always visible at the bottom of the dashboard.
 * Copy is owned by <DisclaimerBanner variant="footer" /> (single source of truth
 * per DEBT-03).
 */

export function Footer() {
  return (
    <footer className={styles.footer}>
      <DisclaimerBanner variant="footer" />
    </footer>
  );
}
```

The `FOOTER_COPY` constant is DELETED — it now lives only in `DisclaimerBanner.jsx`.

2. **Simplify `frontend/src/pages/Dashboard/Footer.module.css`** — keep the outer `.footer` wrapper rule (layout, background, border) but REMOVE the `.footer p` rule (typography now owned by `DisclaimerBanner.module.css .footer`). After the change the file reads:

```css
.footer {
  background: var(--bg-secondary);
  border-top: 1px solid var(--border);
  padding: var(--space-2) var(--space-6);
  text-align: center;
  min-height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}
```

Note: the `.footer p` rule is now intentionally absent — the `<p>` rendered by `<DisclaimerBanner variant="footer" />` already has `styles.footer` (DisclaimerBanner's, not Footer's) applied.

3. **Run the full frontend unit suite** to confirm no test fixtures depended on the old `FOOTER_COPY` export: `cd frontend && npm test -- --run`. All tests must pass (the DisclaimerBanner suite from Task 1 is included automatically).

4. **Run the Playwright dashboard regression** to confirm the rendered footer text is byte-for-byte unchanged: `npm run build --prefix frontend && npx playwright test tests/dashboard.spec.mjs` — the existing footer-text assertion must still pass. (If the spec references a specific footer locator, the test will pick up the refactored DOM; the visible text is identical so the assertion should succeed without modification.)

5. **No other files should be modified.** Settings tab, wizard, signal cards, and VersionBanner still render DisclaimerBanner via their existing variants (`full` / `compact`) — those surfaces are unaffected.
  </action>
  <verify>
    <automated>cd frontend && npm test -- --run && cd .. && npm run build --prefix frontend && npx playwright test tests/dashboard.spec.mjs --reporter=line</automated>
  </verify>
  <acceptance_criteria>
    - grep `FOOTER_COPY` in `frontend/src/pages/Dashboard/Footer.jsx` returns ZERO matches (constant removed)
    - grep `DisclaimerBanner variant="footer"` in `frontend/src/pages/Dashboard/Footer.jsx` matches exactly once
    - grep `import \{ DisclaimerBanner \}` in `frontend/src/pages/Dashboard/Footer.jsx` matches exactly once
    - grep `\.footer p` in `frontend/src/pages/Dashboard/Footer.module.css` returns ZERO matches (rule removed)
    - grep `\.footer\s*\{` in `frontend/src/pages/Dashboard/Footer.module.css` matches exactly once (outer wrapper rule retained)
    - `cd frontend && npm test -- --run` exits 0 (all unit tests green)
    - `npx playwright test tests/dashboard.spec.mjs --reporter=line` exits 0 (dashboard regression green — footer text unchanged)
    - The visible text on the footer DOM node is exactly `Not investment advice. Consult a licensed financial advisor.` (no leading/trailing whitespace drift)
  </acceptance_criteria>
  <done>Footer.jsx is a 3-LOC JSX refactor using DisclaimerBanner. FOOTER_COPY constant deleted. Footer.module.css simplified. All frontend unit tests pass. Playwright dashboard regression passes. No user-visible change.</done>
</task>

<task type="auto">
  <name>Task 3: Align ROADMAP + REQUIREMENTS copy to the locked footer variant decision (doc-only fix)</name>
  <read_first>
    - .planning/ROADMAP.md (Phase 10 Success Criterion #5 currently says variant="compact")
    - .planning/REQUIREMENTS.md (DEBT-03 bullet currently says variant="compact")
    - .planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-CONTEXT.md (§ DEBT-03 — the locked decision to ADD a new 'footer' variant rather than reuse 'compact')
  </read_first>
  <action>
This is a pure documentation alignment task. Both `ROADMAP.md` Phase 10 Success Criterion #5 and `REQUIREMENTS.md` DEBT-03 bullet currently say `variant="compact"`, but the locked CONTEXT.md decision is to ADD a NEW `variant="footer"` (so the existing compact variant's "Not investment advice." copy in signal cards + VersionBanner stays unchanged). This task corrects the drift.

1. Edit `.planning/ROADMAP.md` — replace the exact line:

   OLD:
   ```
     5. Footer renders the shared `<DisclaimerBanner variant="compact" />` component instead of inline text, so the disclaimer copy lives in one place
   ```
   NEW:
   ```
     5. Footer renders the shared `<DisclaimerBanner variant="footer" />` component instead of inline text, so the disclaimer copy lives in one place
   ```

2. Edit `.planning/REQUIREMENTS.md` — replace the exact line:

   OLD:
   ```
   - [ ] **DEBT-03** (INT-LOW-1): Footer.jsx renders `<DisclaimerBanner variant="compact" />` instead of inline copy; single source of truth for disclaimer text
   ```
   NEW:
   ```
   - [ ] **DEBT-03** (INT-LOW-1): Footer.jsx renders `<DisclaimerBanner variant="footer" />` instead of inline copy; single source of truth for disclaimer text
   ```

3. No other changes. Only those two lines are affected. Do NOT touch the completed v1.x/v2.0 requirement sections or the progress table.

4. Commit the docs as a small standalone commit: `docs(10-01): align ROADMAP + REQUIREMENTS variant wording to locked 'footer' decision`.

Rationale: the CONTEXT.md § DEBT-03 locked decision explicitly says "add a NEW variant rather than repurpose compact" — the `variant="compact"` copy in ROADMAP + REQUIREMENTS was authored before that decision was locked and is now stale. Tasks 1 + 2 implement the `footer` variant; this task closes the docs loop so a future audit doesn't flag an apparent spec-vs-implementation mismatch.
  </action>
  <verify>
    <automated>grep -n 'variant="compact"' .planning/ROADMAP.md .planning/REQUIREMENTS.md | grep -i 'DEBT-03\|Footer renders' || echo "OK — no compact variant references remain for DEBT-03/Footer"</automated>
  </verify>
  <acceptance_criteria>
    - grep `variant="footer"` in `.planning/ROADMAP.md` matches exactly once (inside Phase 10 Success Criterion #5)
    - grep `variant="footer"` in `.planning/REQUIREMENTS.md` matches exactly once (inside DEBT-03 bullet)
    - grep `variant="compact"` in `.planning/ROADMAP.md` returns ZERO matches for the DEBT-03 / Footer-renders line (other mentions of `compact` elsewhere in ROADMAP, if any, must remain untouched)
    - grep `variant="compact"` in `.planning/REQUIREMENTS.md` returns ZERO matches for the DEBT-03 bullet
    - `git diff .planning/ROADMAP.md .planning/REQUIREMENTS.md` shows exactly two changed lines (one per file), both a single-word swap `compact` → `footer` inside the `variant="..."` attribute
  </acceptance_criteria>
  <done>ROADMAP + REQUIREMENTS docs say `variant="footer"` for DEBT-03, matching the locked CONTEXT.md decision and the implementation produced by Tasks 1 + 2. No implementation files touched by this task.</done>
</task>

</tasks>

<verification>
Phase-10-01 verification checklist:
1. `cd frontend && npm test -- DisclaimerBanner.test --run` — 5 tests pass
2. `cd frontend && npm test -- --run` — full frontend suite green
3. `npx playwright test tests/dashboard.spec.mjs --reporter=line` — dashboard regression green
4. Manual grep confirms single source of truth:
   - `grep -r "Consult a licensed financial advisor" frontend/src/` returns ONLY `DisclaimerBanner.jsx` (and its test file)
5. Semgrep-style invariant: the exact string `Not investment advice. Consult a licensed financial advisor.` appears in exactly TWO frontend files: `DisclaimerBanner.jsx` (source) and `DisclaimerBanner.test.jsx` (assertion).
6. Docs alignment (Task 3): `grep 'variant="footer"' .planning/ROADMAP.md .planning/REQUIREMENTS.md` matches twice; `grep 'variant="compact"' .planning/ROADMAP.md .planning/REQUIREMENTS.md | grep -i 'DEBT-03\|Footer renders'` returns empty.
</verification>

<success_criteria>
- DisclaimerBanner has three variants (`full`, `compact`, `footer`) with three corresponding test cases
- Footer.jsx delegates its disclaimer text to `<DisclaimerBanner variant="footer" />`
- FOOTER_COPY constant exists in exactly one place: DisclaimerBanner.jsx
- Visible dashboard footer pixel output is unchanged (validated by Playwright regression)
- Existing `full` / `compact` variants are not modified — Phase 8 signal cards, News tab, VersionBanner tests still pass
- DEBT-03 requirement traceably satisfied
- ROADMAP.md Phase 10 Success Criterion #5 and REQUIREMENTS.md DEBT-03 bullet say `variant="footer"` (aligned with the locked CONTEXT.md decision)
</success_criteria>

<output>
After completion, create `.planning/phases/10-frontend-holdings-ui-import-export-ui-tech-debt/10-01-disclaimer-footer-variant-SUMMARY.md` with:
- Tasks executed (Task 1 + Task 2 + Task 3)
- Git commits produced (RED, GREEN, docs)
- Files touched and LOC delta (including ROADMAP.md + REQUIREMENTS.md single-line edits)
- Test command output confirming green
- Mapping to DEBT-03 requirement
- Any deviations from plan (expected: none; this is a pure refactor plus a docs alignment)
</output>
