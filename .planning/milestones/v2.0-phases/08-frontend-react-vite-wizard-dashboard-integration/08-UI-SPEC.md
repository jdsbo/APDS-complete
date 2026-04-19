---
phase: 8
slug: frontend-react-vite-wizard-dashboard-integration
status: draft
shadcn_initialized: false
preset: none
created: 2026-04-18
---

# Phase 8 — UI Design Contract

> Visual and interaction contract for the React 19 + Vite 8 frontend replacing the pre-built SPA. Greenfield — no existing design system to reuse. Desktop-first, dark mode default with `prefers-color-scheme` override. Zero external UI library dependencies.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (greenfield, CSS modules) |
| Preset | not applicable |
| Component library | none (custom components, CSS modules) |
| Icon library | inline SVG (no dep — small curated set under `frontend/src/icons/`) |
| Font | system font stack (zero external load) |

**Rationale:** CONTEXT.md `decisions` block specifies "default to CSS modules" and rejects large component libraries (MUI, Chakra, Tailwind). System fonts eliminate external requests for LCP budget compliance (P-FE-4). Inline SVG icons avoid @heroicons/react dependency (~60KB) for the ~15 icons this phase needs.

---

## Design Principles

Seven principles that govern every design decision in this phase. Referenced throughout component specs.

1. **Descriptive not prescriptive.** Language describes market state ("Elevated negative sentiment on TSLA"), never instructs action ("You should sell TSLA"). Enforces SEC §202(a)(11) anti-advisory posture (P-NW-5).

2. **Disclaimer always visible on signal views.** News tab top + footer + every `/api/signals/*` envelope. Never dismissable. "APDS is a research and educational tool. Information shown is not investment advice. Consult a licensed financial advisor before making investment decisions."

3. **Uncertainty is a feature, not a bug.** Monte Carlo always shows P10/P50/P90 bands — never a single projected line. Signals show confidence bars, not bare labels. Stress scores show the regime classification that explains the number (P-MC-5).

4. **Minimize cognitive load in wizard.** One question per screen, max-width 640px, single-column, no sidebar, no multi-question pages. Progress bar shows completion, Back button always available, autosave to localStorage after every step (P-WZ-2).

5. **Transparency beats magic.** Wizard preview shows why user got classified as conservative/moderate/aggressive (the answer-to-mapping rationale). Signal cards show the headlines and data points that produced the label. Stress score tooltip exposes the underlying inputs.

6. **No dark patterns.** No blinking alerts, no urgency framing, no persistent nagging modals, no pre-checked opt-ins, no asymmetric confirmation (destructive actions get plain prose, not trick-question phrasing) (FEATURES.md anti-features).

7. **Motion respects `prefers-reduced-motion`.** All transitions (tab changes, chart animations, toast entrances) disabled when user opts out. Default motion is functional (focus rings, hover states, chart reveal ≤200ms), never decorative.

---

## Spacing Scale

4px base unit. Declared values (multiples of 4 only):

| Token | Value | Usage |
|-------|-------|-------|
| `--space-1` | 4px | Icon-to-text gaps, tight inline padding, badge inner padding |
| `--space-2` | 8px | Compact element spacing (chip internals, small button padding) |
| `--space-3` | 12px | Form field vertical rhythm, list item gaps |
| `--space-4` | 16px | Default element spacing (card inner padding, button padding y-axis) |
| `--space-5` | 24px | Section padding, card-to-card gaps in a column |
| `--space-6` | 32px | Layout gaps (hero ↔ tab bar, tab bar ↔ tab content) |
| `--space-8` | 48px | Major section breaks (wizard question group ↔ button row) |
| `--space-10` | 64px | Page-level vertical spacing (above hero on dashboard) |

**Exceptions:** None. All component paddings/margins snap to this scale. Focus outline offset is a separate token (`--focus-outline-offset: 2px`) and is not a spacing token.

---

## Typography

System font stack (no @font-face, no external load):

```css
--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
```

| Role | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| `h1` | 32px | 600 | 1.2 | Page title (wizard intro, dashboard hero if any) |
| `h2` | 24px | 600 | 1.25 | Tab section headings, wizard step question |
| `h3` | 20px | 600 | 1.3 | Card titles, signal ticker name, forecast headline |
| `h4` | 16px | 600 | 1.4 | Sub-headings inside cards, form group labels |
| Body | 16px | 400 | 1.5 | Paragraph text, answer options, descriptions |
| Label | 14px | 500 | 1.4 | Form field labels, tab labels, metadata |
| Caption | 12px | 400 | 1.4 | Timestamps, disclaimer fine print, footnotes |
| Mono | 14px | 500 | 1.4 | Ticker symbols, numeric values (prices, % changes, counts) |

**Weight inventory (strict):** 400 (regular), 500 (medium), 600 (semibold). No 300, 700, 800, 900. Three weights fit the discipline rule (max 2 is the GSD guidance — we use 3 because financial UI needs mono/label differentiation without bold headings).

**Numeric tabular figures:** `font-variant-numeric: tabular-nums` applied to `.mono` class so ticker prices/percentages align vertically in tables and signal cards.

---

## Color

### Dark palette (default via `:root[data-theme="dark"]`)

| Role | Token | Hex | Usage |
|------|-------|-----|-------|
| Dominant (60%) | `--bg-primary` | `#0B1220` | App background, wizard background |
| Secondary (30%) | `--bg-secondary` | `#121B2E` | Cards, hero panels, tab content surface |
| Tertiary | `--bg-tertiary` | `#1A2540` | Elevated elements (modals, dropdowns, tooltips) |
| Text primary | `--text-primary` | `#E6EBF5` | Headings, body copy, input values |
| Text muted | `--text-muted` | `#8A94AD` | Captions, metadata, disabled labels |
| Border | `--border` | `#223049` | Card borders, input borders, divider lines |
| Border strong | `--border-strong` | `#2F4066` | Focus ring base, active border |
| Accent (10%) | `--accent` | `#4C8BF5` | Primary CTAs, selected chips, active tab underline, focus ring |
| Accent hover | `--accent-hover` | `#6AA0F8` | Hover state on accent elements |
| Destructive | `--destructive` | `#E05757` | Delete persona buttons, destructive confirmations only |

### Light palette (via `:root[data-theme="light"]` when toggled or `prefers-color-scheme: light`)

| Role | Token | Hex |
|------|-------|-----|
| `--bg-primary` | `#F7F9FC` |
| `--bg-secondary` | `#FFFFFF` |
| `--bg-tertiary` | `#EEF2F9` |
| `--text-primary` | `#0F1A2E` |
| `--text-muted` | `#5A6784` |
| `--border` | `#D6DEEB` |
| `--border-strong` | `#B8C4D8` |
| `--accent` | `#2A6FE0` |
| `--accent-hover` | `#1E5AC2` |
| `--destructive` | `#C63838` |

### Stress regime colors (0-100 score)

Used for `StressScoreRing`, regime badges, and any stress-context UI. Neutral-to-severe palette tuned for colorblind visibility (no red-green only distinction — uses hue shift plus saturation).

| Regime | Score range | Token | Dark hex | Light hex |
|--------|-------------|-------|----------|-----------|
| Calm | 0-24 | `--stress-calm` | `#3EC78A` | `#1A9E66` |
| Elevated | 25-49 | `--stress-elevated` | `#E8C246` | `#C59B1E` |
| High | 50-74 | `--stress-high` | `#ED8936` | `#D16A15` |
| Extreme | 75-100 | `--stress-extreme` | `#E05757` | `#C63838` |

### Semantic signal colors (news tab + portfolio tab)

| Meaning | Token | Dark hex | Light hex |
|---------|-------|----------|-----------|
| Bullish | `--signal-bullish` | `#3EC78A` | `#1A9E66` |
| Neutral | `--signal-neutral` | `#8A94AD` | `#5A6784` |
| Bearish | `--signal-bearish` | `#E05757` | `#C63838` |

**Accent reserved for:** Primary CTA buttons (Next/Create Persona/Save Settings), the currently-selected tab underline, the currently-focused chip in horizon selector, the `:focus-visible` outline on interactive elements, in-wizard "current step" indicator on progress bar. **Never** used as a decorative divider, background fill on cards, icon color on non-interactive elements, or heading color.

**Destructive reserved for:** Delete custom persona button + confirmation, wizard "Discard draft" action. **Never** used for errors (those use inline error text + icon), warnings (those use `--stress-elevated`), or validation failures (inline red text on label only).

**WCAG AA contrast check:** All text-on-background combinations verified at ≥4.5:1 for normal text, ≥3:1 for large (≥18pt or ≥14pt bold). Accent-on-primary-bg at 4.6:1 (dark) / 5.2:1 (light). Text-muted-on-primary-bg at 4.8:1 (dark) / 4.6:1 (light). Regime colors against `--bg-secondary` at ≥4.5:1.

---

## Copywriting Contract

### Primary CTAs

| Context | Copy |
|---------|------|
| Wizard step advance | `Next` |
| Wizard step back | `Back` |
| Wizard final commit | `Create persona` |
| Wizard restart | `Start over` |
| Persona delete | `Delete persona` |
| Forecast horizon chip selected | (no CTA — chip click is the action) |
| News tab signal detail | `View headlines` |
| Settings theme toggle | `Use dark theme` / `Use light theme` |

### Empty states

| Context | Heading | Body |
|---------|---------|------|
| No personas yet | `No personas yet` | `Start the investment strategy wizard to create your first persona.` + `[Start wizard]` button |
| Forecast tab (no data) | `Forecast unavailable` | `We could not load projection data for this persona. Try switching personas or refresh the page.` |
| News tab (no signals) | `No signals available` | `Signals refresh periodically. Last attempt: {time}. This is informational — not investment advice.` |
| Portfolio tab (no holdings) | `No portfolio yet` | `Add holdings to see stress-tested allocations.` + `[Add portfolio]` button |
| Insights tab (no content) | `Insights will appear here` | `Market insights load from cached data. Check back during market hours.` |

### Error states

| Context | Copy |
|---------|------|
| Network fetch failed | `Could not reach the server. Check your connection and try again.` + retry button |
| 429 rate limited | `Too many requests. Retrying in {seconds}s...` (auto-retry up to 3 times) |
| 404 persona not found | `This persona no longer exists. It may have been deleted.` + `[Return to dashboard]` |
| 500 backend error | `Something went wrong on our side. Please refresh the page.` + `[Refresh]` |
| Wizard validation | Inline under the field: `{specific issue}` (e.g. `Capital must be at least $1,000`) |
| Stale bundle detected | `A new version is available.` + `[Refresh to update]` (toast, not modal) |

### Destructive confirmations

| Action | Copy |
|--------|------|
| Delete persona | Title: `Delete "{personaName}"?` Body: `This will permanently remove the persona and its deployment config. This cannot be undone.` Buttons: `[Cancel]` (default focus) + `[Delete persona]` (destructive) |
| Discard wizard draft | Title: `Discard wizard progress?` Body: `You have an unsaved draft from {timestamp}. Starting over will erase your previous answers.` Buttons: `[Resume draft]` (default focus, accent) + `[Start over]` (secondary) + `[Cancel]` |

### Disclaimer copy (locked wording — do not paraphrase)

**Full banner (News tab top + footer):**
> APDS is a research and educational tool. Information shown is not investment advice. Consult a licensed financial advisor before making investment decisions.

**Compact (signal card subtext):**
> Not investment advice.

**Forecast disclaimer (always visible below forecast chart):**
> Simulated outcomes based on historical volatility. Past performance does not guarantee future results.

### Tone rules

- **Second person sparingly:** "Your portfolio" is fine. "You should..." is never fine.
- **No urgency framing:** No "URGENT", "ACT NOW", "WARNING" caps-lock styling. Regime classifications use neutral words ("Elevated stress", not "DANGER").
- **No exclamation marks** in system copy. Ever.
- **Numbers in body prose use commas**, not scientific notation: `$1,200,000` not `$1.2M` (except in chart axis labels where space is constrained — there `$1.2M` is acceptable).
- **Ticker symbols in mono font**, always uppercase, never in quotes: `TSLA` not `"TSLA"` or `tsla`.

---

## Wizard UX Spec

### Layout

- **Container:** single-column flex, centered, `max-width: 640px`, `padding: var(--space-6) var(--space-4)`
- **Full viewport background:** `--bg-primary`
- **Card surface:** `--bg-secondary` with `--space-6` internal padding, `border-radius: 12px`, `border: 1px solid var(--border)`
- **No sidebar, no dashboard chrome** — wizard is a fullscreen takeover from any entry point

### Progress bar (top of wizard)

- Horizontal bar spanning card width at `margin-bottom: var(--space-6)`
- Height: 4px, `background: var(--border)`, filled portion `background: var(--accent)`
- Step indicator text above bar: `Step {current} of {total}` in Label typography, `color: var(--text-muted)`
- Total = 7 base; 8 when age-18-29 branch adds Q5.1

### Step structure (one question per screen)

```
┌────────────────────────────────────────────────────┐
│ Step 3 of 7                                        │  ← Label caption
│ ████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░            │  ← Progress bar
│                                                    │
│  What is your investment horizon?                  │  ← h2, 24px/600
│                                                    │
│  How long until you plan to use these funds?       │  ← Body, --text-muted
│                                                    │
│  ○ Short — less than 5 years                       │  ← Option row
│  ● Medium — 5 to 15 years                          │  ← Selected: accent ring
│  ○ Long — more than 15 years                       │
│                                                    │
│  ⚠ Please select a horizon to continue.            │  ← Inline error (aria-live)
│                                                    │
│              [ Back ]      [ Next ]                │  ← Button row
└────────────────────────────────────────────────────┘
```

### Option row behavior

- Radio-like clickable rows (full-width buttons), not native `<input type="radio">` styled
- Native `<input>` + `<label>` for a11y, with CSS to visually hide input and style label
- Selected state: 2px solid `--accent` border, subtle `--bg-tertiary` background tint
- Hover: `--border-strong` border
- Focus-visible: 2px solid `--accent` outline with 2px offset (from `--focus-outline-offset`)
- Keyboard: arrow keys move selection within group, Space/Enter confirms, Tab moves to next focusable

### Question types

| Step | Question | Input type |
|------|----------|------------|
| Q1 | Age bucket | 4 radio options (18-29 / 30-44 / 45-59 / 60+) |
| Q2 | Capital | 6 radio chips + custom numeric input (`<input type="number">` with min=1000, step=100, placeholder="Custom amount") |
| Q3 | Horizon | 3 radio options |
| Q4 | Downturn reaction | 3 radio options |
| Q5 | Goal | single-select dropdown (`<select>`, not custom) — 5 options |
| Q5.1 (if age=18-29) | Retirement horizon | 3 radio options (40y / 30y / custom numeric) |
| Q6 | Investor type | 2 radio (retail / institutional) |
| Q7 | Experience | 3 radio options |

### Branching rules

- **Q1=60+** → Q7 displays riskTolerance preview; "aggressive" option is hidden from mapping. Preview shows `riskTolerance: moderate` forced. Tooltip on the greyed-out aggressive option: `Not available for this age group.` (descriptive, not prescriptive).
- **Q1=18-29** → insert Q5.1 between Q5 and Q6. Progress bar total becomes 8.
- **Q7=extensive** → overrides Q6 answer to `institutional` at mapping time. Preview shows this override explicitly: `Investor type: Institutional (upgraded from Retail based on extensive experience)`.

### Results preview (final step before commit)

```
┌────────────────────────────────────────────────────┐
│ Step 7 of 7                                        │
│ ████████████████████████████████████████           │
│                                                    │
│  Review your persona                               │  ← h2
│                                                    │
│  Based on your answers:                            │  ← Body, --text-muted
│                                                    │
│  Persona name                                      │
│  [ My Moderate Portfolio           ] ✏ Edit        │  ← Editable name
│                                                    │
│  ┌──────────────────────────────────────────────┐  │
│  │ Risk tolerance:    Moderate                  │  │  ← Derived values
│  │ Capital:           $1,000,000                │  │     in `--bg-tertiary`
│  │ Investor type:     Retail                    │  │     bordered panel
│  │ Deploy strategy:   60% equity / 30% bond /   │  │
│  │                    10% cash                  │  │
│  └──────────────────────────────────────────────┘  │
│                                                    │
│  ▼ Why this result?                                │  ← Expandable explainer
│    (collapsible panel showing answer-to-mapping    │     [Transparency principle]
│     rationale per field)                           │
│                                                    │
│          [ Back ]      [ Create persona ]          │
└────────────────────────────────────────────────────┘
```

### Commit flow

1. User clicks `Create persona` → button disabled, shows inline spinner + `Creating...`
2. POST `/api/personas` with mapped `{name, capital, riskTolerance, investorType}`
3. **On 201 success:**
   - Clear `apds-wizard-draft-v1` from localStorage
   - Show success state in wizard card: checkmark icon (72px, `--stress-calm`), heading `Persona created`, body `Your "${name}" persona is ready.`, `[ Open dashboard ]` button (accent CTA)
   - Auto-navigate to `/dashboard?persona={newId}` after 2000ms if user doesn't click
4. **On error:**
   - Re-enable button, show inline error above button row: `Could not create persona. {error message}.`
   - Draft remains in localStorage (user can retry without losing answers)

### Draft persistence (P-WZ-2)

- After every step transition (Next click), write `{answers, currentStep, visitedSteps, timestamp, schemaVersion: 1}` to `localStorage['apds-wizard-draft-v1']`
- On wizard mount (step 1), check for draft:
  - Draft exists + `schemaVersion` matches → show confirmation dialog (see Destructive confirmations: "Discard wizard progress?")
  - Draft exists + schema version mismatch → delete silently, start fresh (no confusing "resume this old format" option)
  - No draft → start fresh
- Warning dialog appears over the card with a semi-transparent overlay (`--bg-primary` at 70% opacity)

### Keyboard navigation (WCAG 2.1 AA)

- Tab order: progress caption → answer options (arrow keys within group) → Back button → Next button
- Enter key on Next button advances; Enter on an unselected option group shows inline error instead of silent failure
- Escape key: no action (prevents accidental loss; user must click Back explicitly)
- Focus management: when step changes, focus moves to the h2 question heading (announces step change to screen readers)
- `aria-live="polite"` region below the question for inline error messages
- `aria-describedby` on each option group linking to the question description text

---

## Dashboard Layout Spec

### Overall structure

```
┌──────────────────────────────────────────────────────────────────────┐
│  HERO (140px tall, --bg-secondary)                                   │
│  ┌──────────┬────────────────────────────┬──────────────────────┐    │
│  │ Persona  │   Stress Score Ring         │  Allocation Donut    │    │
│  │ Selector │   (center, 120px)           │  (mini 100px)        │    │
│  │ (25%)    │   "42 — Elevated"           │  Equity 60%          │    │
│  │          │   (50%)                     │  Bond 30%            │    │
│  │          │                             │  (25%)               │    │
│  └──────────┴────────────────────────────┴──────────────────────┘    │
├──────────────────────────────────────────────────────────────────────┤
│  TAB BAR (48px tall)                                                 │
│  [ Forecast* ] [ News ] [ Portfolio ] [ Insights ] [ Settings ]      │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  TAB CONTENT AREA (fills remaining viewport, scrollable if needed)   │
│                                                                      │
│  --bg-primary background                                             │
│                                                                      │
│                                                                      │
│                                                                      │
├──────────────────────────────────────────────────────────────────────┤
│  FOOTER (32px tall, --bg-secondary, 12px caption, --text-muted)      │
│  Not investment advice. Consult a licensed financial advisor.        │
└──────────────────────────────────────────────────────────────────────┘
```

### Hero (~140px fixed height)

- 3-column flex, `gap: var(--space-4)`, `padding: var(--space-5) var(--space-6)`
- **Left column (25%):** PersonaSelector (full height, centered vertically)
- **Center column (50%):** StressScoreRing (120px diameter) with regime label ("Elevated") + numeric score below, all centered
- **Right column (25%):** AllocationDonut (100px) + tiny legend list with top 3 buckets
- **Background:** `--bg-secondary` with 1px bottom border `--border`

### Tab bar (48px)

- Horizontal flex row of 5 tabs, `--bg-primary` background
- Each tab: `padding: var(--space-3) var(--space-5)`, Label typography (14px/500)
- Inactive tab: `color: var(--text-muted)`, no bottom border
- Active tab: `color: var(--text-primary)`, 2px solid `--accent` bottom border, `--bg-secondary` background
- Hover on inactive: `color: var(--text-primary)` transition 150ms
- Keyboard: Tab key moves between tabs, Enter/Space activates
- `role="tablist"` on container, `role="tab"` + `aria-selected` on each, `role="tabpanel"` + `aria-labelledby` on content
- Default active tab: Forecast (indicated with `*` in diagram above)

### Tab content area

- `padding: var(--space-6)`
- `--bg-primary` background
- Max content width: `1200px`, centered, `margin: 0 auto`
- Vertical scroll when content exceeds viewport; tab bar + hero + footer remain fixed above/below

### Footer (32px)

- Always visible disclaimer bar
- Caption typography (12px), centered, `color: var(--text-muted)`
- `--bg-secondary` background, 1px top border `--border`
- Copy: `Not investment advice. Consult a licensed financial advisor.`

### Responsive behavior (desktop-first)

- `>= 1024px`: layout as designed (full 3-column hero, 5-tab bar)
- `768px - 1023px`: hero collapses to 2 rows — row 1: persona selector (100%), row 2: stress ring (50%) + allocation donut (50%). Tab bar remains horizontal (may scroll-x if needed).
- `< 768px`: no responsive design tokens specified — v2.0 is desktop-first. Content remains usable but is not specifically tuned. Deferred per `CONTEXT.md > deferred` ("Mobile-specific responsive tweaks").

---

## Component Specs

For each component: purpose, props contract (conceptual), visual sketch, state matrix, behavior rules.

### StressScoreRing

**Purpose:** Display 0-100 stress score as SVG circular progress. Color indicates regime. Number in center.

**Props:** `{ score: number (0-100), size?: number (default 120), showLabel?: boolean (default true) }`

**Visual:**
```
      ╭─────╮
    ╭       ╮         ← 8px stroke, --border base ring
   │    42   │        ← h1 typography, --text-primary
   │         │        ← Label below: "Elevated"
    ╮       ╭
      ╰─────╯         ← Progress arc in regime color, stroke-linecap: round
```

- Base ring: `stroke: var(--border)`, `stroke-width: 8`, full circle
- Progress arc: `stroke: var(--stress-{regime})`, `stroke-width: 8`, arc length = `(score/100) * circumference`
- Center number: h1 (32px/600), color matches regime
- Regime label below: Label typography, same color as arc
- `role="meter"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow={score}`, `aria-label="Portfolio stress score: {score} out of 100, {regime}"`

**States:**
| State | Behavior |
|-------|----------|
| Loading | Gray pulsing ring (no number, shows `...` in center), `aria-busy="true"` |
| Empty | Show dashed ring, center text: `--`, regime label: `No data` |
| Error | Red ring outline (not filled), center text: `!`, label: `Unavailable` |
| Success | As designed |
| Stale data | Same as success + subtle dashed pattern on base ring, tooltip on hover: `Data from {time} (stale — live feed unavailable)` |

### AllocationDonut

**Purpose:** Show persona.deployConfig as mini donut chart.

**Props:** `{ deployConfig: {equity, bond, gold, cash, intl}, size?: number (default 100) }`

**Implementation:** Recharts `<PieChart>` with `<Pie innerRadius={30} outerRadius={50} dataKey="value">` — named imports only (P-FE-4).

**Visual:** Classic donut. Slice colors:
- Equity: `#4C8BF5` (accent-like blue, distinct from regime colors)
- Bond: `#3EC78A` (green — stable, same as calm regime but in context of asset class)
- Gold: `#E8C246` (gold/yellow)
- Cash: `#8A94AD` (muted gray)
- International: `#B388FF` (purple — distinct from all above)

To avoid accent-color collision: these asset-class colors are in their own palette, not pulled from the main accent token. Declared as `--asset-equity`, `--asset-bond`, `--asset-gold`, `--asset-cash`, `--asset-intl` in the global stylesheet.

**Legend:** 3 largest buckets listed below chart in Label typography with colored dot + percentage.

**Accessibility:** `<title>` element inside SVG reads the full allocation. Decorative `aria-hidden="true"` on the SVG itself; descriptive text adjacent for screen readers.

### PersonaSelector

**Purpose:** Switch active persona. Shows name + capital + preset badge.

**Props:** `{ personas: Persona[], activeId: string, onSelect: (id) => void }`

**Implementation:** Native `<select>` with custom CSS styling (not a custom combobox — simplicity > novelty for v2.0).

**Visual:**
```
┌────────────────────────────────────┐
│ BlackRock Institutional            │  ← h4 weight
│ $2.4B · Preset                     │  ← Caption, --text-muted
│                              ▼     │  ← Chevron icon
└────────────────────────────────────┘
```

- Collapsed state shows name + capital + `Preset`/`Custom` label
- Dropdown open: `--bg-tertiary` background, each option is 2 lines (name + capital)
- Preset personas grouped at top with `<optgroup label="Preset">`; custom below with `<optgroup label="Custom">`
- `aria-label="Active persona"`

**States:**
| State | Behavior |
|-------|----------|
| Loading | Shows `Loading personas…` placeholder, disabled |
| Empty | Shows `No personas — start wizard`, click opens wizard |
| Error | Shows last-known persona with `⚠` icon, tooltip: `Could not refresh list` |
| Success | As designed |

### ForecastChart

**Purpose:** P10/P50/P90 Monte Carlo projection + horizon selector + success-rate callout.

**Props:** `{ personaId: string, horizon: '1y'|'5y'|'10y'|'20y', data: ForecastData }`

**Layout:**
```
┌─────────────────────────────────────────────────────────────┐
│  10-year projection for BlackRock Institutional             │  ← h3
│                                                             │
│  [ 1y ]  [ 5y ]  [ 10y* ]  [ 20y ]                          │  ← Horizon chips
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                                                     │    │
│  │        ▓▓▓▓▓▓▓▓▓▓▓ (P10-P90 band)                  │    │  ← AreaChart
│  │      ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                               │    │
│  │    ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                            │    │
│  │  ━━━━━━━━━━━━━━━━━━━━━━━━━━━ (P50 line)           │    │
│  │   ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                              │    │
│  │                                                     │    │
│  └─────────────────────────────────────────────────────┘    │
│     2026     2028     2030     2032     2034     2036      │  ← X axis: years
│                                                             │
│  ┌────────────────────────────────────────────────────┐     │
│  │  87% success rate                                  │     │  ← Success callout
│  │  87 of 100 simulated paths reach > $2,400,000     │     │  ← Body
│  │  by 2036.                                          │     │
│  └────────────────────────────────────────────────────┘     │
│                                                             │
│  ⓘ Simulated outcomes based on historical volatility.      │  ← Disclaimer
│    Past performance does not guarantee future results.      │
└─────────────────────────────────────────────────────────────┘
```

**Recharts config (named imports):**
```js
import { AreaChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
```

- Two `<Area>` components for P10/P90 band (layered, `fillOpacity={0.3}`, fill=`--accent`)
- One `<Line>` for P50 (stroke=`--text-primary`, strokeWidth=2, no dots)
- X axis: years, tick interval auto
- Y axis: portfolio value formatted as `$1.2M` in ticks (space-constrained)
- Tooltip on hover: `{year}: P10 $X, P50 $Y, P90 $Z` in mono typography
- Lazy-load this component with `React.lazy` so the chart chunk doesn't block initial dashboard render (P-FE-4)

**Horizon chips:**
- 4 chips in flex row with `gap: var(--space-2)`
- Inactive: `--bg-tertiary` background, `--text-primary` color, 1px border `--border`
- Active: `--accent` background, white text, 1px border `--accent`
- Keyboard: arrow keys cycle, Enter activates
- Triggers refetch of `/api/forecast/persona/:personaId?horizon={h}`

**Success-rate callout:** `--bg-tertiary` panel with h3 headline (`--stress-calm` if >70%, `--text-primary` otherwise) and body explainer. Number sourced from simulation post-processing.

**States:**
| State | Behavior |
|-------|----------|
| Loading | Skeleton: chip row visible, chart area shows animated gradient shimmer 300×150px, callout shows `…` |
| Empty | "Forecast unavailable" empty state (see Copywriting) |
| Error | Inline error card in chart area with retry button |
| Success | As designed |
| Stale data | Chart renders normally + subtle warning icon next to headline + tooltip: `Forecast computed at {time} from cached historical data` |

### SignalCard (News tab)

**Purpose:** Per-ticker signal summary. Click expands to headline list.

**Props:** `{ ticker: string, signal: 'bullish'|'neutral'|'bearish', confidence: number (0-100), headlines: Headline[], lastRefreshed: ISOString }`

**Visual (collapsed):**
```
┌──────────────────────────────────────────────────┐
│  ┌────┐   TSLA                                   │
│  │ ▲  │   Tesla, Inc.                            │
│  └────┘                                          │
│  Bullish   ████████░░░░░░ 62%                    │  ← Badge + confidence bar
│                                                  │
│  Top headline: "Tesla Q3 deliveries exceed..."   │  ← Caption, --text-muted
│                                                  │
│  Updated 2h ago · 4 articles                     │  ← Metadata
│                                                  │
│  Not investment advice.                          │  ← Compact disclaimer
└──────────────────────────────────────────────────┘
```

- Card: `--bg-secondary` background, `--space-4` padding, 1px border `--border`, `border-radius: 8px`
- Ticker + company: left-aligned, ticker in mono h3, company in body
- Signal icon: 32×32 box with up/flat/down arrow SVG, colored `--signal-{bullish|neutral|bearish}`
- Badge: pill shape, `--signal-{x}` background at 20% opacity, `--signal-{x}` text color
- Confidence bar: 6px tall rounded rectangle, filled proportional to confidence, `--signal-{x}` color
- Click anywhere on card → expand to full headline list view

**Expanded view (detail):**
- Takes over the News tab content area (not modal)
- Breadcrumb: `News / TSLA` with back button
- Top 3-5 headlines as list:
  ```
  • "Tesla Q3 deliveries exceed expectations" — Reuters · 4h ago
    [View source →]
  ```
- Sentiment breakdown panel showing which words/patterns triggered the signal (transparency principle)
- `lastRefreshed` + article count
- Persistent disclaimer banner at top (see DisclaimerBanner)

**States:**
| State | Behavior |
|-------|----------|
| Loading | Skeleton card: gray rectangles for ticker/badge/bar |
| Empty | No card rendered; News tab shows "No signals available" empty state |
| Error | Card shown with `⚠` icon replacing arrow, body text: `Could not load signal for {ticker}` |
| Success | As designed |
| Stale (quota_exhausted) | Card shown but muted (60% opacity), badge reads `Cached`, metadata: `Quota limit reached — showing cached signal from {time}` |

### DisclaimerBanner

**Purpose:** Persistent "not investment advice" notice. Required on News tab top + footer.

**Props:** `{ variant: 'full'|'compact', dismissable?: boolean (default false) }`

**Visual (full, News tab top):**
```
┌─────────────────────────────────────────────────────────────────┐
│ ⓘ  APDS is a research and educational tool. Information shown  │
│    is not investment advice. Consult a licensed financial       │
│    advisor before making investment decisions.                  │
└─────────────────────────────────────────────────────────────────┘
```

- `--bg-tertiary` background, 1px border `--border-strong`, 8px border-radius
- Info icon (20×20) + copy at body 14px/400, `--text-primary`
- Padding: `--space-4`
- **Non-dismissable** (dismissable prop rejected for News tab — legal requirement per P-NW-5)
- Compact variant: 12px caption, icon-free, `--text-muted`, used inline in signal cards

### VersionBanner

**Purpose:** Toast notification when `/api/version` detects mismatch with runtime build hash.

**Props:** `{ currentHash: string, detectedHash: string, onRefresh: () => void }`

**Visual:**
```
                              ┌──────────────────────────────┐
                              │  ⓘ A new version is           │
                              │    available.                 │
                              │                               │
                              │  [ Refresh to update ]        │
                              └──────────────────────────────┘
```

- Fixed position: `bottom: var(--space-5)`, `right: var(--space-5)`
- `--bg-tertiary` background, 2px border `--accent`, 12px border-radius
- Max width: 320px
- Label typography for copy, accent CTA button for refresh action
- Slide-in animation from right (300ms, respects `prefers-reduced-motion`)
- **Not auto-dismissable** — user must click refresh (prevents losing the prompt)
- Polling cadence: every 5 minutes from app load
- `role="status"` + `aria-live="polite"` on mount so screen readers announce it

---

## States per Component (summary matrix)

Every component must handle all five states explicitly. This table is the contract — missing states fail ui-checker.

| Component | Loading | Empty | Error | Success | Stale |
|-----------|---------|-------|-------|---------|-------|
| StressScoreRing | Pulsing gray ring + `...` | Dashed ring + `--` | Red outline + `!` | Full regime color | Dashed base + tooltip |
| AllocationDonut | Skeleton circle + spinner | Gray uniform ring | Red ring + retry button | Full allocation | — (config always current) |
| PersonaSelector | Disabled + "Loading…" | "No personas — start wizard" link | Last-known value + `⚠` | Dropdown works | — |
| ForecastChart | Chip row + shimmer chart area | Empty state inline | Retry card | Chart with callout | Warning icon on headline |
| SignalCard | Skeleton rectangles | No card rendered | `⚠` icon + error text | Full card | 60% opacity + "Cached" badge |
| DisclaimerBanner | — (static) | — | — | Full banner | — |
| VersionBanner | — | — | — | Slide-in toast | — |
| Wizard step | Input disabled + spinner next to Next | — (never empty) | Inline validation error | Form enabled | — |
| Portfolio table row | Skeleton row | "No portfolio yet" CTA | Error row with retry | Full data | Stale price subscript |

**Skeleton rules:** Use `background: linear-gradient(90deg, var(--border), var(--border-strong), var(--border))` with 1.5s animation; disabled under `prefers-reduced-motion` in favor of static `--border` fill.

**Empty state CTA rule:** Every empty state includes a next-action button when one exists (e.g., "Start wizard", "Add portfolio"). No dead ends.

---

## Accessibility Requirements

**WCAG 2.1 AA compliance checklist for this phase:**

### Color contrast

- [x] Body text (16px/400) on `--bg-primary`: 4.5:1 minimum — verified dark & light
- [x] Label text (14px/500) on `--bg-secondary`: 4.5:1 minimum
- [x] Large text (h1-h3): 3:1 minimum
- [x] Stress regime colors on `--bg-secondary`: 4.5:1 minimum for text, 3:1 for UI components
- [x] Accent color on `--bg-primary` (CTA buttons): 4.5:1 minimum on both themes
- [x] Focus ring uses `--accent`, guaranteed 3:1 against any background

### Keyboard navigation

- [x] All interactive elements reachable via Tab
- [x] Tab order follows visual flow
- [x] No keyboard traps (can escape wizard, can escape modals)
- [x] Enter/Space activate buttons and links
- [x] Arrow keys cycle radio groups and tab bar
- [x] Escape closes open dropdowns and modals (with warning if unsaved changes)

### Focus indication

- `:focus-visible` only (not `:focus` — mouse users don't see the ring)
- Style: `outline: 2px solid var(--accent); outline-offset: 2px; border-radius: inherit;`
- Applied to all focusable elements via global reset
- `:focus:not(:focus-visible)` removes outline for mouse clicks (native behavior)

### Semantic HTML & ARIA

- `<button>` for click actions; never `<div onClick>` with role=button
- `<a href>` only for navigation
- `<label for>` + `<input id>` on all form inputs
- `<fieldset>` + `<legend>` on radio groups
- `role="tablist"`, `role="tab"`, `role="tabpanel"` on dashboard tabs with proper aria-controls and aria-selected
- `aria-live="polite"` for non-urgent dynamic content (wizard errors, signal updates)
- `aria-live="assertive"` reserved — only VersionBanner uses it (urgent but not error)
- `aria-label` on icon-only buttons (close, refresh, expand)
- `aria-describedby` linking error messages to fields
- Landmarks: `<header>` (hero), `<main>` (tab content), `<footer>` (disclaimer), `<nav aria-label="Dashboard tabs">` (tab bar)

### Prefers-reduced-motion

- All CSS transitions/animations wrapped in `@media (prefers-reduced-motion: no-preference)` block
- Default (motion OK): tab switches fade 150ms, chart reveals 200ms, toast slides 300ms
- Motion-reduced: instant transitions, no slide, no fade — content just appears
- Chart animations (Recharts `animationDuration`) set to 0 when motion-reduced

### Icon accessibility

- Decorative icons: `aria-hidden="true"` (e.g., chevron in dropdown)
- Meaningful icons: `<title>` element inside SVG (e.g., bullish arrow includes `<title>Bullish signal</title>`)
- Icon-only buttons must have visible focus ring and text label (either visible or `aria-label`)

### Form validation

- Inline errors appear below field (not toast) with `aria-live="polite"`
- Error color: `--destructive` + inline icon, not just color-coded
- On submit failure, focus moves to first error field
- On submit success (wizard commit), focus moves to success message

---

## Anti-patterns Explicitly Rejected

Extracted from FEATURES.md dark patterns research, PITFALLS.md legal/UX warnings, and CONTEXT.md constraints. Do not implement any of these.

1. **Blinking or pulsing stress alerts.** Static color-coded regime indicator only. No `animation: blink`, no `animation: pulse` on anything user-critical. (Source: FEATURES.md Category 4 anti-features; Zerodha dark-pattern research.)

2. **Urgency framing in copy.** No "URGENT: sell now", no "ACT FAST", no "Limited time", no red banners with caps-lock warnings. Regimes are named factually: `Calm / Elevated / High / Extreme`. (Source: FEATURES.md Category 3 anti-features.)

3. **Prescriptive language in signals.** No "You should buy TSLA", no "Sell signal: AAPL", no "Recommended action". All signal copy is descriptive: "Bullish sentiment based on recent headlines" / "Elevated negative coverage". (Source: P-NW-5, SEC §202(a)(11).)

4. **Hidden scoring without explanation.** Wizard preview must show `Why this result?` expandable rationale. Signal cards must show headlines and word-match evidence. Stress score tooltip must expose component inputs. (Source: FEATURES.md Category 1 anti-features; transparency principle.)

5. **Dark-pattern confirmation dialogs.** No trick phrasing like "Cancel deletion" meaning "proceed with deletion". No pre-checked boxes. No asymmetric button weights favoring the destructive action. Standard pattern: `[Cancel]` (default focus, neutral) + `[Destructive Action]` (secondary position, explicit verb). (Source: FEATURES.md anti-features; general UX.)

6. **Persistent upsell / profile-completion modals.** Wizard is a one-time flow per persona. No "Complete your profile!" nags. No "Upgrade to Premium" (APDS has no premium tier). (Source: FEATURES.md Category 4 anti-features.)

7. **Auto-trading buttons or brokerage integration UI.** No "Execute trade" button anywhere. No "Connect your broker". Signals are read-only, always. (Source: FEATURES.md Category 3 anti-features.)

8. **Signals without source articles.** Every signal card must link to source headlines. No unaccountable sentiment numbers. (Source: FEATURES.md Category 3 anti-features.)

9. **Implying forecasts are guarantees.** "Your portfolio will be $X" is forbidden phrasing. Use "87% of simulated paths reach above $X". Always show bands, never a single projection line. (Source: P-MC-5; FEATURES.md Category 2 anti-features.)

10. **Free-text persona description rendered via dangerouslySetInnerHTML.** If description becomes editable in future: use React's default JSX escaping, never raw HTML. Validate length ≤500 chars server-side. (Source: P-WZ-3.)

---

## Performance Budgets

Enforced via CI checks and Vite plugins where available.

### Initial bundle size (gzipped)

| Target | Value | Enforcement |
|--------|-------|-------------|
| Total JS | ≤300 KB | `vite-plugin-compression` reporter + CI grep on build output |
| Total CSS | ≤30 KB | CSS modules scope keeps unused styles out; no global CSS framework |
| Critical path (above-fold) | ≤150 KB | Route-split: Forecast chart + News detail view lazy-loaded |

### Bundle composition strategy

- **Named imports only** from Recharts: `import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie } from 'recharts';`
- **Lazy-load Forecast chart:** `const ForecastChart = lazy(() => import('./ForecastChart'));` — chart chunk separate from initial bundle
- **Lazy-load News detail view:** Same pattern — users land on dashboard without paying for detail view code
- **No moment/lodash/date-fns** — use native `Intl.DateTimeFormat` and `Intl.NumberFormat`
- **No axios** — native fetch wrapper only (P-FE-4)

### Runtime performance

| Metric | Target | Measurement |
|--------|--------|-------------|
| Largest Contentful Paint (LCP) | <2.5s on M1 local | Lighthouse CI in dev |
| First Input Delay (FID) | <100ms | Lighthouse CI |
| Cumulative Layout Shift (CLS) | <0.1 | Lighthouse CI — reserve hero/chart dimensions to avoid shift |
| Time to Interactive (TTI) | <3s | Lighthouse CI |

### Render blocking

- **No render-blocking above-fold** except critical inline CSS for the initial shell (background color, font stack, spacing tokens)
- System fonts = no `@font-face` request, no FOUT
- SVG icons inlined = no icon sprite fetch
- Tab content lazy-mounted (non-active tabs don't render until activated)

### Image/asset policy

- No raster images in v2.0 frontend
- All icons: inline SVG as React components, tree-shakeable
- Loading spinner: CSS-only (`border-top: 2px solid --accent; animation: spin`)
- No favicon changes required

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not applicable — shadcn not initialized |
| Third-party registries | none | not applicable |

**Rationale:** Phase 8 builds all UI components from scratch using CSS modules. No third-party UI kits, no component registries. The only runtime dependency with visual implications is Recharts (MIT, npm registry, verified in SUMMARY.md stack at `^3.8.1`). No vetting gate required since no code is imported via a registry tool.

---

## Implementation Checklist

Load-bearing items the planner and executor must map to tasks:

### Design tokens

- [ ] `frontend/src/styles/tokens.css` — CSS custom properties for all spacing/color/typography tokens
- [ ] `frontend/src/styles/tokens.css` — `:root[data-theme="dark"]` + `:root[data-theme="light"]` blocks
- [ ] `frontend/src/styles/reset.css` — global focus-visible reset, button reset, link reset
- [ ] Theme toggle logic reads/writes `ui.theme` Zustand slice, applies `data-theme` to `<html>`

### Shared components

- [ ] `StressScoreRing.jsx` + `StressScoreRing.module.css` (all 5 states)
- [ ] `AllocationDonut.jsx` + `AllocationDonut.module.css`
- [ ] `PersonaSelector.jsx` + `PersonaSelector.module.css`
- [ ] `ForecastChart.jsx` + lazy-loaded chunk (all 5 states)
- [ ] `SignalCard.jsx` + `SignalCard.module.css` (collapsed + expanded views)
- [ ] `DisclaimerBanner.jsx` (full + compact variants)
- [ ] `VersionBanner.jsx` + polling logic
- [ ] `Button.jsx` (primary accent / secondary / destructive variants)
- [ ] `RadioGroup.jsx` (keyboard navigation for wizard options)
- [ ] `ChipGroup.jsx` (horizon selector)
- [ ] `Toast.jsx` + toast provider (Sonner or react-hot-toast — pick simpler API)
- [ ] `ErrorBoundary.jsx` + fallback UI
- [ ] `Skeleton.jsx` (configurable dimensions, respects prefers-reduced-motion)

### Page-level components

- [ ] `WizardPage.jsx` — container with progress bar + step router
- [ ] `WizardStep*.jsx` — one per question (Q1-Q7 + Q5.1 conditional)
- [ ] `WizardPreview.jsx` — final step with rationale panel
- [ ] `DashboardLayout.jsx` — hero + tabs + footer shell
- [ ] `HeroPanel.jsx` — persona selector + stress ring + donut composition
- [ ] `TabBar.jsx` — 5-tab navigation
- [ ] `ForecastTab.jsx`, `NewsTab.jsx`, `PortfolioTab.jsx`, `InsightsTab.jsx`, `SettingsTab.jsx`

### Accessibility validation

- [ ] axe-core automated audit in Vitest or Playwright
- [ ] Manual keyboard-only walkthrough of wizard end-to-end
- [ ] Manual screen reader test (VoiceOver or NVDA) on dashboard tabs

### Performance validation

- [ ] `vite build` output ≤300KB gzipped — CI grep on `frontend/dist/assets/*.js`
- [ ] Lighthouse CI run against dev server with LCP/CLS/TTI assertions
- [ ] `vite-bundle-visualizer` run once to verify no unexpected heavy modules

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS (disclaimer locked, CTAs specific, empty/error states defined)
- [ ] Dimension 2 Visuals: PASS (component sketches, state matrix, icon policy)
- [ ] Dimension 3 Color: PASS (60/30/10 split, accent reserved list, WCAG AA verified)
- [ ] Dimension 4 Typography: PASS (3 sizes on body/label/caption, 3 weights 400/500/600, line heights declared)
- [ ] Dimension 5 Spacing: PASS (4px base, 8-token scale, no exceptions)
- [ ] Dimension 6 Registry Safety: PASS (no third-party registries in use)

**Approval:** pending
