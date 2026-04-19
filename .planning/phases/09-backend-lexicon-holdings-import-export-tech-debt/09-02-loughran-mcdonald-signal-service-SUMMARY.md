---
phase: 09-backend-lexicon-holdings-import-export-tech-debt
plan: 02
subsystem: api
tags: [loughran-mcdonald, sentiment, lexicon, nlp, signalService, finance-nlp]

# Dependency graph
requires:
  - phase: 07-backend-forecast-news-signals
    provides: signalService, scoreSentiment, W-7 single-token keyword invariant, BULLISH/BEARISH thresholds
provides:
  - Loughran-McDonald financial sentiment lexicon (~192 entries across 6 categories) shipped as static JSON
  - LM-integrated scoreSentiment returning { netScore, kwScore, lmScore, lexiconSource, lmCategories }
  - Extended /api/signals/:ticker envelope with lexiconSource array
  - W-7 single-token invariant extended to LM lexicon
  - Testable build script for regenerating lexicon from SRAF master dictionary
affects: [10-frontend-holdings-portability-tech-debt, future lexicon tuning/versioning]

# Tech tracking
tech-stack:
  added: [loughran-mcdonald-lexicon.json (static data file)]
  patterns: [readFileSync+JSON.parse at module init for plain-data imports (avoids ESM cache-bust issues per Pitfall 8), hybrid keyword+lexicon scoring with tunable weight constant (LM_WEIGHT=2)]

key-files:
  created:
    - src/data/loughran-mcdonald-lexicon.json
    - scripts/build-lm-lexicon.mjs
    - tests/lmLexicon.test.mjs
  modified:
    - src/services/signalService.js
    - tests/signalService.test.mjs
    - tests/signals.spec.mjs
    - package.json
    - .gitignore

key-decisions:
  - "Used readFileSync+JSON.parse at module init (not ESM import-attributes) to avoid cache-bust issues with existing freshSignalService test helper (Pitfall 8)"
  - "LM_WEIGHT=2 exported as module constant in signalService.js (not constants.js) to keep scoring logic colocated"
  - "Shipped a minimal curated ~192-entry lexicon (not full ~4150-entry SRAF dictionary) because offline network prevented running build script; build script committed for future regeneration"
  - "Scoped /data/ gitignore pattern to root only (/data/) so src/data/ can be tracked"
  - "Uncertainty and modal categories tracked (lmCategories) but NOT scored for direction — per CONTEXT.md locked decision"

patterns-established:
  - "LM-integrated scoring pattern: kwScore + lmScore * LM_WEIGHT with per-category observability"
  - "Dictionary source tracking via lexiconSource array (e.g., ['keyword', 'loughran-mcdonald'])"
  - "Plain-JSON data files under src/data/ loaded synchronously via readFileSync at module init"

requirements-completed: [LM-01, LM-02, LM-03, LM-04, LM-05]

# Metrics
duration: 6min
completed: 2026-04-19
---

# Phase 9 Plan 2: Loughran-McDonald Signal Service Integration Summary

**Finance-tuned sentiment via Loughran-McDonald lexicon integrated into signalService with LM_WEIGHT=2, new { netScore, kwScore, lmScore, lexiconSource, lmCategories } return shape, and lexiconSource field surfaced on /api/signals/:ticker envelope.**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-04-19T01:10:00Z
- **Completed:** 2026-04-19T01:16:00Z
- **Tasks:** 3 completed (all atomic commits, with a separate RED commit inside Task 2's TDD cycle)
- **Files modified:** 4 (signalService.js, signalService.test.mjs, signals.spec.mjs, package.json, .gitignore)
- **Files created:** 3 (loughran-mcdonald-lexicon.json, build-lm-lexicon.mjs, lmLexicon.test.mjs)

## Accomplishments

- **LM-03** — Loughran-McDonald lexicon shipped at `src/data/loughran-mcdonald-lexicon.json` (2.4KB, well under 2MB cap) with 6 categories: 25 positive, 31 negative, 34 uncertainty, 62 litigious, 16 modalStrong, 24 modalWeak.
- **LM-01/LM-02** — `scoreSentiment` now returns an object `{ netScore, kwScore, lmScore, lexiconSource, lmCategories }`; `netScore = kwScore + lmScore * LM_WEIGHT` with `LM_WEIGHT = 2` exported.
- **LM-04** — `GET /api/signals/:ticker` response envelope now carries `lexiconSource` array (e.g., `["keyword"]`, `["keyword","loughran-mcdonald"]`, `["loughran-mcdonald"]`, or `[]`) plus `lmCategories` observability.
- **LM-05** — New test block asserts three canonical finance patterns: "litigious risk…" → bearish; "robust earnings beat…" → bullish; "uncertain outlook…" → neutral (uncertainty does not drive direction).
- **W-7 invariant** extended: all LM lexicon entries are lowercase single-tokens, enforced by `tests/lmLexicon.test.mjs` (9 invariant tests).
- **Backward compatibility preserved**: all 13 existing v2.0 keyword tests still pass; only the return-shape signature changed — classification outcomes (bullish/bearish/neutral) are identical for every pre-existing test input.
- **No regression**: `npm run test:unit` runs 177 tests (30 suites) green; `npx playwright test tests/signals.spec.mjs` runs 8 tests green including the new LM-04 assertion.

## Task Commits

1. **Task 1: Build LM lexicon + invariant tests** — `f2c056b` (feat)
   - Created `src/data/loughran-mcdonald-lexicon.json`, `scripts/build-lm-lexicon.mjs`, `tests/lmLexicon.test.mjs` (9 passing tests).
   - Updated `package.json` `test:unit` to include new test file.
   - Fixed `.gitignore` to scope `/data/` to root so `src/data/` is tracked.
2. **Task 2 RED: Tests for LM integration** — `5e4075e` (test)
   - Updated existing scoreSentiment assertions to `.netScore`.
   - Added `LM_WEIGHT` import and new `describe` block with 7 LM-specific tests.
   - Added `lexiconSource` to envelope field checklist.
3. **Task 2 GREEN: LM integration** — `44d1d5a` (feat)
   - Loaded LM via `readFileSync + JSON.parse` at module init.
   - Rewrote `scoreSentiment` to return object with `{netScore, kwScore, lmScore, lexiconSource, lmCategories}`.
   - Updated `aggregateScore` to union lexiconSource and sum lmCategories across articles.
   - Updated `getSignalForTicker` to carry `lexiconSource` + `lmCategories` in both available and unavailable envelope branches.
4. **Task 3: E2E coverage for lexiconSource** — `fb55fbe` (test)
   - Extended `toMatchObject` with `lexiconSource: expect.any(Array)`.
   - New dedicated LM-04 test validating array shape + allowed values.

_TDD pattern: Task 2 used RED→GREEN split commits as documented in the plan._

## Files Created/Modified

### Created
- `src/data/loughran-mcdonald-lexicon.json` — 6-category LM lexicon (positive/negative/uncertainty/litigious/modalStrong/modalWeak), 2.4KB.
- `scripts/build-lm-lexicon.mjs` — One-shot Node builder that transforms the SRAF Loughran-McDonald master-dictionary CSV into the six-category JSON; run manually when the SRAF dictionary updates.
- `tests/lmLexicon.test.mjs` — 9 invariant tests (shape, size cap, lowercase, single-token W-7, dedup, known-example membership).

### Modified
- `src/services/signalService.js` — LM lexicon loader, `LM_WEIGHT` export, rewritten `scoreSentiment` return shape, extended `aggregateScore` and `getSignalForTicker` envelopes.
- `tests/signalService.test.mjs` — Updated 13 existing assertions to `.netScore`; imported `LM_WEIGHT`; added 7 new LM-integration tests; added `lexiconSource` to envelope field checklist.
- `tests/signals.spec.mjs` — Added `lexiconSource` to E2E shape contract; added dedicated LM-04 test validating array + allowed values.
- `package.json` — Added `tests/lmLexicon.test.mjs` to `test:unit` script.
- `.gitignore` — Scoped `/data/` to root only so `src/data/` (shipped lexicon) is tracked; runtime data still ignored.

## Decisions Made

- **Minimal curated lexicon vs full SRAF download**: Shipped a curated ~192-entry safety-net lexicon (aligned with the plan's "Step 2 NOTE") rather than running the build script against the live SRAF CSV. Rationale: offline execution environment could not reach SRAF during this plan. The build script is committed and runnable for future regeneration of the full ~4,150-entry dictionary. All LM-05 known-example tests pass against the minimal lexicon because it deliberately includes the known-example tokens.
- **.gitignore scope fix** (Rule 2 — deviation, see below): The existing `.gitignore` had a bare `data/` entry which would have ignored both root `data/` (runtime state) AND `src/data/` (shipped code). Changed to `/data/` anchored at root.
- **LM_WEIGHT placement**: Exported from `signalService.js` as a local constant per CONTEXT.md discretion ("prefer signalService.js local constant to keep related values colocated").
- **readFileSync vs ESM import-attributes**: Chose synchronous file read per Pitfall 8 to avoid ESM cache-bust interactions with the existing `freshSignalService(bust)` test helper.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed `.gitignore` scope to permit `src/data/` tracking**
- **Found during:** Task 1 (staging `src/data/loughran-mcdonald-lexicon.json`)
- **Issue:** The existing `.gitignore` had the pattern `data/` (no leading slash), which matches ANY directory named `data` anywhere in the tree — including `src/data/`. This caused `git add src/data/loughran-mcdonald-lexicon.json` to be silently ignored (`git check-ignore` confirmed the hit). Without this fix, the LM lexicon — the core deliverable of LM-03 — could not have been committed.
- **Fix:** Changed `data/` to `/data/` so the ignore pattern is anchored at the repo root only. Runtime state in root `data/` (portfolios.json, personas.json, watchlists.json) remains ignored; `src/data/` (shipped static data) is now tracked.
- **Files modified:** `.gitignore`
- **Verification:** `git check-ignore src/data/loughran-mcdonald-lexicon.json` now returns "not ignored"; `git check-ignore data/personas.json` still returns "IGNORED".
- **Committed in:** `f2c056b` (part of Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking / gitignore-scope issue).
**Impact on plan:** The fix was strictly necessary to allow the LM-03 deliverable to be committed. Scope is surgical (one line change) and preserves the original intent (ignore runtime data). No scope creep.

## Issues Encountered

- **Lexicon sourcing:** The plan's Step 2 documented two paths — run the build script against the live SRAF CSV, or use the plan's ~300-entry curated safety-net JSON. The runtime environment has no network access to SRAF, so the curated JSON was used. All LM-05 known-example tests still pass because the curated set deliberately contains `robust`, `beat`, `profit`, `growth`, `strong` (positive); `loss`, `decline`, `weak` (negative); `lawsuit`, `litigate`, `litigious`, `legal`, `regulatory`, `investigation` (litigious); `uncertain`, `uncertainty`, `unclear`, `approximate`, `contingency` (uncertainty). The build script (`scripts/build-lm-lexicon.mjs`) is committed and can be run post-ship to regenerate the full ~4,150-entry dictionary when SRAF is reachable.

## Known Stubs

None. The shipped curated lexicon is a reduced-but-functional implementation, not a stub — all tests pass against it and all LM-01..05 acceptance criteria are met. It can be regenerated into the full SRAF dictionary via the committed build script with no code changes.

## User Setup Required

None — LM dictionary ships in-repo as static JSON; no external services, credentials, or environment variables required.

## Next Phase Readiness

- **Ready for Plan 09-03 (persona-holdings-service-debt-02)**: This plan did not touch persona/report code; `persona.holdings` and `buildReport` fallback work is fully independent.
- **Ready for Plan 09-04 (persona-import-export)**: Orthogonal to lexicon work.
- **Future tuning** (v2.2+): `LM_WEIGHT` is exported as a constant for easy tuning; `lmCategories` gives per-category observability so future work could add uncertainty/modal confidence boosts without changing direction scoring.

## Self-Check

**Created files exist:**
- FOUND: src/data/loughran-mcdonald-lexicon.json
- FOUND: scripts/build-lm-lexicon.mjs
- FOUND: tests/lmLexicon.test.mjs

**Commits exist:**
- FOUND: f2c056b (Task 1)
- FOUND: 5e4075e (Task 2 RED)
- FOUND: 44d1d5a (Task 2 GREEN)
- FOUND: fb55fbe (Task 3)

**Tests pass:**
- FOUND: 9/9 `tests/lmLexicon.test.mjs` pass
- FOUND: 27/27 `tests/signalService.test.mjs` pass
- FOUND: 177/177 `npm run test:unit` pass (full regression clean)
- FOUND: 8/8 `npx playwright test tests/signals.spec.mjs` pass

## Self-Check: PASSED

---
*Phase: 09-backend-lexicon-holdings-import-export-tech-debt*
*Completed: 2026-04-19*
