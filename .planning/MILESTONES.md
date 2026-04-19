# Milestones

## v2.0 Smart Advisor (Shipped: 2026-04-19)

**Phases completed:** 2 phases, 6 plans, 17 tasks

**Key accomplishments:**

- Ready for 07-02 (forecast) and 07-03 (signals):
- 1. [Rule 3 - Blocking] yahoo-finance2 v3 runtime construction
- 1. [Rule 1 - Bug] Inconsistent scoring-test assertion vs behavior spec
- React 19.2.5 + Vite 8.0.8 monorepo-style frontend with frozen contracts (apiClient, Zustand store, design tokens, router) ready for 08-02 wizard and 08-03 dashboard to extend; SPA flip with USE_LEGACY_SPA fallback and /api/version stale-bundle detection in place.
- 7-question wizard at /wizard with WIZ-04 age-conditional branching (Q5.1 inserted for under-30, aggressive clamped for 60+), pure mapAnswersToPersona function unit-tested for 5-archetype distinctness, schema-versioned localStorage draft persistence, results preview with rationale, and POST /api/personas commit handing off to the dashboard with the new persona pre-selected.
- 1. [Rule 3 - Blocking] Test file extension .test.js rejected by Vite 8 / Oxc parser

---

## v1.1 Custom Personas (Shipped: 2026-04-18)

**Phases completed:** 2 phases, 4 plans, 7 tasks

**Key accomplishments:**

- Zod persona validation schema and JSON-backed persona store with cp_ prefix, crypto.randomUUID IDs, preset-ID collision guard, and auto-derived deployConfig templates — tested via 23 new unit/integration scenarios.
- Preset-first `resolvePersona(id)` with explicit NotFoundError for unknown IDs, plus a 2-line `buildReport` extension adding optional `overridePersona` arg — custom personas now produce defense reports whose shape is byte-identical to presets, while preset callers see zero behavior change.
- Five REST endpoints (GET list, GET :id, POST, PUT, DELETE) wire Phase 5 persona store to HTTP with a PRESET_IMMUTABLE 403 guard running before any file I/O.
- GET /api/defense-report now resolves via resolvePersona (preset + custom + 404) and reportBuilder.js no longer silently masks unknown persona IDs with retail.

---
