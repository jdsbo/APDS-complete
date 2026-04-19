---
gsd_state_version: 1.0
milestone: v2.1
milestone_name: Polish & Lexicon
status: executing
stopped_at: Completed 09-03-persona-holdings-service-debt-02-PLAN.md
last_updated: "2026-04-19T01:29:08.155Z"
last_activity: 2026-04-19
progress:
  total_phases: 2
  completed_phases: 0
  total_plans: 4
  completed_plans: 3
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-19)

**Core value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.
**Current focus:** Phase 09 — backend-lexicon-holdings-import-export-tech-debt

## Current Position

Phase: 09 (backend-lexicon-holdings-import-export-tech-debt) — EXECUTING
Plan: 4 of 4
Status: Ready to execute
Last activity: 2026-04-19

Progress: [░░░░░░░░░░] 0% (0/2 phases complete)

## Performance Metrics

**Velocity (v1.0 + v1.1 + v2.0 reference):**

- Total plans completed: 21 (v1.0: 11 + v1.1: 4 + v2.0: 6)
- v2.0 total: 17 tasks across 6 plans, ~2 days
- Coarse-grained 2-phase pattern shipped v1.1 (11 reqs) and v2.0 (30 reqs) successfully

**v2.1 Current Trend:**

- Last 5 plans: 09-01 (1m 42s, 2 tasks, 4 files)
- Trend: —

**Phase 09 Plan Executions:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| 09-01 holding-schema-persona-schema | 1m 42s | 2 | 4 |
| Phase 09-backend-lexicon-holdings-import-export-tech-debt P02 | 6min | 3 tasks | 8 files |
| Phase 09 P03 | 7m 38s | 5 tasks | 9 files |

## Accumulated Context

### Decisions (v2.1)

- Loughran-McDonald lexicon integrated as new keyword source (does not replace v2.0 keyword approach — both used; LM weighted 2× higher)
- Custom holdings extends personaSchema with optional `holdings` field — same shape as portfolioSchema holdings (ticker, weight)
- forecastService and reportBuilder prefer `persona.holdings` over `holdingsFromDeployConfig` / `PRESET_HOLDINGS.retail` when present (closes INT-MED-1 root cause)
- Import/export uses JSON; persona IDs stripped on import (regenerated as cp_*) to prevent cross-machine ID collision
- Import idempotent on name collision — duplicate names get "(imported)" suffix instead of being rejected
- Tech debt fixes bundled into the phase that owns the affected layer (DEBT-02 backend → Phase 9; DEBT-01 + DEBT-03 frontend → Phase 10)
- Coarse granularity: 2 phases (backend then frontend) following the proven v1.1/v2.0 split pattern
- PHLD-01 schema layer shipped (09-01): extracted shared `src/schemas/holdingSchema.js`; both portfolioSchema.js and personaSchema.js import + re-export it; personaCreateSchema gains optional `holdings: z.array(holdingSchema).optional()` field
- LM-01..05 shipped (09-02): Loughran-McDonald lexicon integrated at `src/data/loughran-mcdonald-lexicon.json`; `scoreSentiment` return shape changed from number to `{ netScore, kwScore, lmScore, lexiconSource, lmCategories }`; `LM_WEIGHT = 2` colocated in signalService.js; `lexiconSource` surfaced on `/api/signals/:ticker` envelope
- `readFileSync + JSON.parse` chosen over ESM import-attributes for LM lexicon to avoid cache-bust issues with `freshSignalService` test helper (Pitfall 8)
- Shipped curated ~192-entry LM lexicon (all LM-05 test words covered) because SRAF not network-reachable; build script committed for offline regeneration of full ~4,150-entry dictionary
- `.gitignore` scope fix: bare `data/` → `/data/` anchored at root so `src/data/` (shipped code) is tracked while runtime root `data/` remains ignored
- PHLD-01/02/03 + DEBT-02 shipped (09-03): extracted shared `src/services/holdingsDerivation.js`; personaStore accepts + persists optional `holdings` with 1.0 ± 0.01 weight-sum validation; PATCH `holdings: null` clears the field via destructuring-based update; forecast.js + reportBuilder.js both use 3-step precedence (persona.holdings → preset → deploy_config_fallback); reportBuilder output envelope carries `holdingsSource` label; DEBT-02 INT-MED-1 gap closed atomically in `dc7db36` (reportBuilder.js fix + test rewrite in same commit)
- Schema deviation Rule 3 (09-03): extended `personaUpdateSchema` with `.nullable()` on holdings field so PATCH `{holdings: null}` passes Zod validation and reaches the service layer (create schema unchanged)

### Phase Structure

| Phase | Layer | Requirements | Count |
|-------|-------|--------------|-------|
| 9 | Backend | LM-01..05, PHLD-01..03, PIO-01..04, DEBT-02 | 13 |
| 10 | Frontend | PHLD-04, PHLD-05, PIO-05, DEBT-01, DEBT-03 | 5 |

### Carried forward from v2.0

- Phase 7-8 patterns: route split, /api/version cache headers, frontend Vitest+Playwright, design tokens, Zustand+TanStack Query state triad
- Existing services unchanged: marketData, stressEngine, portfolioStore, personaStore, personaResolver, newsService
- Services to extend: signalService (LM lexicon), personaSchema (holdings field), personaStore (holdings validation), forecastService (use persona.holdings), reportBuilder (DEBT-02 fix)
- New backend artifacts: src/data/loughran-mcdonald-lexicon.json, GET/POST /api/personas/export + /import endpoints
- New frontend artifacts: StepHoldings.jsx wizard step, HoldingsEditor component, Settings export/import controls

### Pending Todos

None captured.

### Blockers/Concerns

- LM-03 requires sourcing Loughran-McDonald master dictionary from Notre Dame SRAF (license-compatible, ≤2MB) — verify availability before Phase 9 implementation
- Pre-existing E2E test contract drifts (rate-limit headers, 400→422) carried over from v1.x — not addressed in v2.1, tracked in v1.1 deferred-items

## Session Continuity

Last session: 2026-04-19T01:29:08.150Z
Stopped at: Completed 09-03-persona-holdings-service-debt-02-PLAN.md
Resume file: None
