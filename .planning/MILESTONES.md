# Milestones

## v1.1 Custom Personas (Shipped: 2026-04-18)

**Phases completed:** 2 phases, 4 plans, 7 tasks

**Key accomplishments:**

- Zod persona validation schema and JSON-backed persona store with cp_ prefix, crypto.randomUUID IDs, preset-ID collision guard, and auto-derived deployConfig templates — tested via 23 new unit/integration scenarios.
- Preset-first `resolvePersona(id)` with explicit NotFoundError for unknown IDs, plus a 2-line `buildReport` extension adding optional `overridePersona` arg — custom personas now produce defense reports whose shape is byte-identical to presets, while preset callers see zero behavior change.
- Five REST endpoints (GET list, GET :id, POST, PUT, DELETE) wire Phase 5 persona store to HTTP with a PRESET_IMMUTABLE 403 guard running before any file I/O.
- GET /api/defense-report now resolves via resolvePersona (preset + custom + 404) and reportBuilder.js no longer silently masks unknown persona IDs with retail.

---
