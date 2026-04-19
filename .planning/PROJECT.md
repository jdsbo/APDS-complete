# APDS — Portfolio Defense System

## What This Is

A live financial portfolio stress monitoring dashboard that fetches real market data (SPY, QQQ, VIX, HYG, GLD) and computes stress scores to help investors assess portfolio risk. Supports three preset investor personas (Retail $1M, JPM Wealth $850M, BlackRock Institutional $2.4B) plus user-created custom personas, with actionable defense reports across five views: Summary, Analysis, Action, Deploy, and Insights.

## Core Value

Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

## Requirements

### Validated

- ✓ Live market quote fetching via Yahoo Finance API (SPY, QQQ, VIX, HYG, GLD, TLT, IWM, SHY) — existing
- ✓ In-memory quote caching with 60-second TTL and fallback prices — existing
- ✓ Stress score computation (0-100 scalar from VIX, SPY, HYG, GLD signals) — existing
- ✓ Three preset investor personas with capital, risk tolerance, and deployment config — existing
- ✓ Defense report generation with stress regime, action tier, sentiment, signals — existing
- ✓ Portfolio CRUD with JSON file persistence — existing
- ✓ Watchlist CRUD with quote enrichment — existing
- ✓ Portfolio stress testing with beta-adjusted drawdown calculation — existing
- ✓ Five-view SPA frontend (Summary, Analysis, Action, Deploy, Insights) — existing
- ✓ REST API with health check, quotes, defense report, portfolio, and watchlist endpoints — existing
- ✓ Express server serving pre-built frontend as static assets — existing
- ✓ Security hardening (CORS, headers, rate limiting) — v1.0 Phase 1
- ✓ Structured error handling with typed errors — v1.0 Phase 1
- ✓ Structured pino logging with correlation IDs — v1.0 Phase 2
- ✓ Data integrity (isLiveData fix, freshness fields) — v1.0 Phase 2
- ✓ Zod input validation on all endpoints — v1.0 Phase 3
- ✓ Component health check + graceful shutdown — v1.0 Phase 3
- ✓ Unit, integration, and E2E test coverage — v1.0 Phase 4
- ✓ Custom Persona CRUD (create, edit, delete with name, capital, risk tolerance) — v1.1
- ✓ Defense Report generation for each custom persona — v1.1
- ✓ Preset personas (Retail, JPM, BlackRock) remain fixed and uneditable (403 PRESET_IMMUTABLE) — v1.1
- ✓ Custom persona JSON persistence in data/personas.json — v1.1
- ✓ cp_ prefix enforcement preventing preset-ID collision — v1.1
- ✓ Auto-derived deployConfig from riskTolerance (conservative/moderate/aggressive templates) — v1.1
- ✓ Unified persona resolver (preset → custom → NotFoundError, no silent retail fallback) — v1.1

### Active

- [ ] Loughran-McDonald sentiment lexicon (replace v2.0 keyword approach)
- [ ] Custom persona holdings (extends v1.1 persona schema)
- [ ] Persona import/export (JSON download/upload)
- [ ] Wizard cache invalidation fix (INT-HIGH-1)
- [ ] reportBuilder custom-persona holdings derivation (INT-MED-1)
- [ ] Footer disclaimer DRY (INT-LOW-1)

### v2.0 Validated (Smart Advisor)

- ✓ Investment strategy wizard with 7 questions + age branching + draft persistence — v2.0 Phase 8
- ✓ Monte Carlo growth forecast with bootstrap joint-day sampling + P10/P50/P90 bands + 1/5/10/20y horizons — v2.0 Phase 7
- ✓ News-driven buy/sell signals via NewsAPI.org with 30-min cache + 95/100 daily budget + fail-soft — v2.0 Phase 7
- ✓ React 19 + Vite 8 frontend replacing pre-built SPA — v2.0 Phase 8
- ✓ Hero+tabs dashboard with 5 tabs and lazy-loaded forecast chart — v2.0 Phase 8
- ✓ /api/version endpoint + cache-busting + USE_LEGACY_SPA fallback — v2.0 Phase 8
- ✓ Persistent "Not investment advice" disclaimer banner — v2.0 Phase 8
- ✓ Backend route split (8 per-resource files) + per-route rate limiters — v2.0 Phase 7

### Out of Scope

- Authentication/authorization — single-user local dashboard, no multi-tenant needs
- Database migration — JSON file persistence is sufficient for current scale
- Frontend rebuild — existing SPA is pre-built and functional
- Real-time WebSocket streaming — 60-second polling is adequate for stress monitoring
- Custom holdings per custom persona — deferred to v2+ (requires stock lookup, weight validation, drawdown modeling)
- Persona import/export (JSON/CSV) — no stated requirement

## Context

- **Tech stack:** Node.js/Express with ES modules, Zod validation, pino logging, Playwright E2E
- **Frontend:** Pre-built vanilla JS SPA served as static assets from `public/`
- **Data source:** Yahoo Finance API via `yahoo-finance2` library
- **Persistence:** JSON files in `data/` directory (portfolios.json, watchlists.json, personas.json)
- **Testing:** Unit tests via node:test, integration tests for file-backed stores, Playwright E2E for security/data contracts and persona CRUD
- **Shipped:** v1.0 (production hardening) + v1.1 (custom personas)
- **Known tech debt:** Pre-existing E2E test contract drift (rate-limit header format, Phase 4 tests asserting 400 instead of 422) — documented in `.planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md`

## Constraints

- **Tech stack**: Node.js/Express with ES modules — existing architecture, no migration
- **Data source**: Yahoo Finance API — external dependency, rate limits apply
- **Frontend**: React + Vite — v2.0 Redesign introduces a new SPA replacing the pre-built bundle
- **Persistence**: JSON file storage — no database introduction planned

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Keep JSON file persistence | Sufficient for single-user dashboard, avoids DB complexity | ✓ Good — worked across v1.0 and v1.1 |
| Backend-only improvements | Frontend is pre-built and functional, focus effort on API quality | ✓ Good — shipped two milestones without frontend work |
| Yahoo Finance as sole data source | Already integrated, adequate for portfolio monitoring | ✓ Good — fallback prices cover unreachable cases |
| cp_ prefix on custom persona IDs | Prevents preset-ID collision (retail/jpm/blackrock) | ✓ Good — caught no false positives, zero collisions |
| resolvePersona with no retail fallback | Unknown IDs should surface as 404, not silently return retail | ✓ Good — fixed Pitfall 6 from research |
| DEPLOY_TEMPLATES auto-derived at create time | Users can't be expected to fill 9 allocation percentages | ✓ Good — presets remain consistent with templates |
| Route-layer 403 PRESET_IMMUTABLE guard | Explicit rejection before any file I/O | ✓ Good — defense-in-depth with store-layer guard |
| Coarse-grained phases (2 per milestone) | Batches related work to reduce overhead | ✓ Good — v1.1 shipped 11 requirements in 2 phases |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
## Current Milestone: v2.1 Polish & Lexicon

**Goal:** Improve v2.0 Smart Advisor quality — replace v2.0's simple keyword-based sentiment with the research-validated Loughran-McDonald financial sentiment lexicon, ship deferred features (custom persona holdings, persona import/export), and close the 3 v2.0 audit findings.

**Target features:**
- Loughran-McDonald sentiment lexicon for accurate finance-specific sentiment
- Custom persona holdings (ticker+weight allocations on custom personas)
- Persona import/export (JSON roundtrip)
- Tech debt fixes (wizard cache invalidation, reportBuilder custom holdings, disclaimer DRY)

**Locked technical choices:**
- Reuses all v2.0 infrastructure (frontend scaffold, apiClient, store, route split, services)
- Loughran-McDonald: integrate as a new keyword source in signalService — keep existing keyword approach as fallback
- Custom holdings: extend personaSchema with optional `holdings` field, follow portfolioSchema pattern
- Import/export: 2 new endpoints (GET/POST /api/personas/export, /api/personas/import)
- No new architectural changes — additive only

---
*Last updated: 2026-04-19 after milestone v2.1 start*
