# APDS — Portfolio Defense System

## What This Is

A live financial portfolio stress monitoring dashboard that fetches real market data (SPY, QQQ, VIX, HYG, GLD) and computes stress scores to help investors assess portfolio risk. Serves three investor personas (Retail $1M, JPM Wealth $850M, BlackRock Institutional $2.4B) with actionable defense reports across five views: Summary, Analysis, Action, Deploy, and Insights.

## Core Value

Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

## Requirements

### Validated

- ✓ Live market quote fetching via Yahoo Finance API (SPY, QQQ, VIX, HYG, GLD, TLT, IWM, SHY) — existing
- ✓ In-memory quote caching with 60-second TTL and fallback prices — existing
- ✓ Stress score computation (0-100 scalar from VIX, SPY, HYG, GLD signals) — existing
- ✓ Three investor personas with capital, risk tolerance, and deployment config — existing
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

### Active

- [ ] Custom Persona CRUD (create, edit, delete with name, capital, risk tolerance, deployment strategy)
- [ ] Defense Report generation for each custom persona
- [ ] Preset personas (Retail, JPM, BlackRock) remain fixed and uneditable
- [ ] Custom persona JSON persistence (like portfolios)

### Out of Scope

- Authentication/authorization — single-user local dashboard, no multi-tenant needs
- Database migration — JSON file persistence is sufficient for current scale
- Frontend rebuild — existing SPA is pre-built and functional
- Real-time WebSocket streaming — 60-second polling is adequate for stress monitoring

## Context

- **Existing codebase:** Brownfield Node.js/Express project with layered architecture (routes → services → data access)
- **Frontend:** Pre-built vanilla JS SPA served as static assets from `public/`
- **Data source:** Yahoo Finance API via `yahoo-finance2` library
- **Persistence:** JSON files in `data/` directory (portfolios.json, watchlists.json)
- **Testing:** Playwright E2E tests exist in `tests/e2e.spec.mjs`
- **v1.0 complete:** Security, logging, validation, testing all hardened
- **Personas:** Currently hardcoded in constants.js — 3 preset personas with fixed config

## Constraints

- **Tech stack**: Node.js/Express with ES modules — existing architecture, no migration
- **Data source**: Yahoo Finance API — external dependency, rate limits apply
- **Frontend**: Pre-built SPA — backend changes only, no frontend modifications
- **Persistence**: JSON file storage — no database introduction in this milestone

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Keep JSON file persistence | Sufficient for single-user dashboard, avoids DB complexity | — Pending |
| Backend-only improvements | Frontend is pre-built and functional, focus effort on API quality | — Pending |
| Yahoo Finance as sole data source | Already integrated, adequate for portfolio monitoring | — Pending |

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
## Current Milestone: v1.1 Custom Personas

**Goal:** User kann eigene Investor-Personas erstellen, bearbeiten und löschen — jede mit eigenem Defense Report.

**Target features:**
- Custom Persona CRUD (Name, Kapital, Risikotoleranz, Deployment-Strategie)
- Defense Report für jede Custom Persona
- Presets (Retail, JPM, BlackRock) bleiben fix/unantastbar
- Persistenz in JSON (wie Portfolios)

---
*Last updated: 2026-04-18 after milestone v1.1 start*
