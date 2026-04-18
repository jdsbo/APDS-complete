---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Smart Advisor
status: defining_requirements
stopped_at: Milestone v2.0 started — defining requirements
last_updated: "2026-04-18T15:10:00.000Z"
last_activity: 2026-04-18
progress:
  total_phases: 0
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-18)

**Core value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.
**Current focus:** Milestone v2.0 — Smart Advisor (new React frontend, wizard, Monte Carlo predictions, news-driven signals)

## Current Position

Phase: Not started (defining requirements)
Plan: —
Status: Defining requirements
Last activity: 2026-04-18 — Milestone v2.0 started

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity (v1.0 + v1.1 reference):**

- Total plans completed: 15 (v1.0: 11 + v1.1: 4)
- Average duration: ~90-240s per plan
- v1.1 total execution: ~20 min for 4 plans

**v2.0 Current Trend:**

- Last 5 plans: —
- Trend: —

*Updated after each plan completion*

## Accumulated Context

### Decisions (v2.0)

- Frontend constraint lifted — v2.0 Redesign introduces React + Vite SPA replacing pre-built bundle
- News source: NewsAPI.org (free tier, requires NEWSAPI_KEY env var)
- Forecasting: Monte Carlo simulation (1000 runs default, configurable)
- Persistence stays JSON — no database migration in v2.0
- Wizard creates Custom Personas via v1.1 CRUD — no new persona storage layer

### Carried forward from v1.1

- cp_ prefix enforced at store layer (personaStore.js)
- resolvePersona: preset → custom → NotFoundError (no silent retail fallback)
- ForbiddenError / PRESET_IMMUTABLE semantics for preset writes
- buildReport accepts optional overridePersona arg

### Pending Todos

- Wizard question flow design — how many questions, branching logic, mapping to riskTolerance/capital/investorType
- NewsAPI rate limit strategy — free tier allows 100 req/day, need caching + scheduling
- Monte Carlo input requirements — historical volatility per ticker, correlation matrix, confidence bands

### Blockers/Concerns

- None currently (v1.1 complete, clean slate)

## Session Continuity

Last session: 2026-04-18 — v1.1 shipped, v2.0 started
Stopped at: Milestone v2.0 requirements definition
Resume file: None
