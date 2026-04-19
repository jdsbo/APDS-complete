# Roadmap: APDS — Portfolio Defense System

## Milestones

- ✅ **v1.0** — Phases 1-4 (shipped 2026-04-17) — Production hardening: errors, security, logging, validation, observability, tests
- ✅ **v1.1 Custom Personas** — Phases 5-6 (shipped 2026-04-18) — Custom investor persona CRUD with preset protection
- ✅ **v2.0 Smart Advisor** — Phases 7-8 (shipped 2026-04-19) — Guided investment advisor: wizard, Monte Carlo forecasting, news-driven signals, React+Vite frontend
- 🚧 **v2.1 Polish & Lexicon** — Phases 9-10 (started 2026-04-19) — Loughran-McDonald sentiment lexicon, custom persona holdings, persona import/export, v2.0 tech debt

See `.planning/milestones/` for archived milestone details.

## Phases

<details>
<summary>✅ v1.0 (Phases 1-4) — SHIPPED 2026-04-17</summary>

- [x] Phase 1: Foundation + Security (3/3 plans) — completed 2026-04-14
- [x] Phase 2: Logging + Data Integrity (2/2 plans) — completed 2026-04-17
- [x] Phase 3: Validation + Observability (3/3 plans) — completed 2026-04-17
- [x] Phase 4: Test Coverage (3/3 plans) — completed 2026-04-17

</details>

<details>
<summary>✅ v1.1 Custom Personas (Phases 5-6) — SHIPPED 2026-04-18</summary>

- [x] Phase 5: Schema + Store + Report Integration (2/2 plans) — completed 2026-04-18
- [x] Phase 6: Routes + Preset Protection (2/2 plans) — completed 2026-04-18

See `.planning/milestones/v1.1-ROADMAP.md` for full details.

</details>

<details>
<summary>✅ v2.0 Smart Advisor (Phases 7-8) — SHIPPED 2026-04-19</summary>

- [x] Phase 7: Backend — Forecast, Signals, Infrastructure (3/3 plans) — completed 2026-04-18
- [x] Phase 8: Frontend — React+Vite, Wizard, Dashboard, Integration (3/3 plans) — completed 2026-04-19

See `.planning/milestones/v2.0-ROADMAP.md` for full details.

</details>

### v2.1 Polish & Lexicon — ACTIVE

- [ ] **Phase 9: Backend — Lexicon, Holdings, Import/Export, Tech Debt** — Loughran-McDonald lexicon integration, persona holdings schema/service wiring, import/export endpoints, reportBuilder fallback fix
- [x] **Phase 10: Frontend — Holdings UI, Import/Export UI, Tech Debt** — Wizard holdings step, HoldingsEditor modal, Settings export/import controls, wizard cache invalidation, Footer disclaimer DRY (completed 2026-04-19)

## Phase Details

### Phase 9: Backend — Lexicon, Holdings, Import/Export, Tech Debt
**Goal**: Backend gains finance-tuned sentiment scoring, supports user-defined holdings on custom personas, enables persona portability via JSON import/export, and resolves the v2.0 audit's backend integration gap (custom personas no longer silently fall back to retail PRESET_HOLDINGS).
**Depends on**: Phase 8 (v2.0 Smart Advisor backend — signalService, forecastService, reportBuilder, personaStore, personaSchema)
**Requirements**: LM-01, LM-02, LM-03, LM-04, LM-05, PHLD-01, PHLD-02, PHLD-03, PIO-01, PIO-02, PIO-03, PIO-04, DEBT-02
**Success Criteria** (what must be TRUE):
  1. GET `/api/signals/:ticker` returns a `lexiconSource` array indicating which dictionaries contributed (e.g., `["keyword", "loughran-mcdonald"]`), and known LM examples score correctly (litigious → bearish, robust earnings → bullish, uncertain → neutral)
  2. POST/PUT `/api/personas` accepts an optional `holdings` field (array of `{ticker, weight}`) that validates weight-sum 1.0 ± 0.01 and is persisted in `data/personas.json`
  3. GET `/api/defense-report?persona=cp_*` derives holdings from the custom persona's own `holdings` (when present) instead of falling back to `PRESET_HOLDINGS.retail` — Monte Carlo forecast and reportBuilder both honor the persona-specific allocations
  4. GET `/api/personas/export` downloads a JSON file (Content-Disposition attachment) containing all custom personas with presets excluded
  5. POST `/api/personas/import` ingests a previously exported JSON file, regenerates `cp_*` IDs, appends "(imported)" suffix on duplicate names, and returns a `{imported, skipped, errors}` summary on partial failure
**Plans**: 4 plans
Plans:
- [x] 09-01-holding-schema-persona-schema-PLAN.md — Extract shared `holdingSchema` and add optional `persona.holdings` field (PHLD-01 schema layer)
- [x] 09-02-loughran-mcdonald-signal-service-PLAN.md — Ship Loughran-McDonald lexicon JSON and integrate into `scoreSentiment`; surface `lexiconSource` on `/api/signals/:ticker` (LM-01..05)
- [x] 09-03-persona-holdings-service-debt-02-PLAN.md — Extend `personaStore` with holdings + sum validation, extract `holdingsDerivation`, fix `reportBuilder.js:59` 3-step precedence with atomic test rewrite (PHLD-01 service, PHLD-02, PHLD-03, DEBT-02)
- [x] 09-04-persona-import-export-PLAN.md — GET `/api/personas/export` + POST `/api/personas/import` with rate-limit, size-cap 200, partial-failure summary, name-collision suffixing, route mount order (PIO-01..04)

### Phase 10: Frontend — Holdings UI, Import/Export UI, Tech Debt
**Goal**: Users can customize holdings during the wizard or via a Settings editor, export/import their custom personas through the UI, and see newly created personas immediately in the dashboard hero with a single source of truth for the disclaimer copy.
**Depends on**: Phase 9 (consumes new backend endpoints + persona `holdings` schema field + `lexiconSource` signal field)
**Requirements**: PHLD-04, PHLD-05, PIO-05, DEBT-01, DEBT-03
**Success Criteria** (what must be TRUE):
  1. Wizard offers an optional "Customize holdings" step before commit where users edit ticker+weight rows or accept the deployConfig-derived defaults; submitted holdings persist with the new persona
  2. Settings panel displays each custom persona's current holdings and an Edit button that opens the HoldingsEditor modal with weight-sum validation feedback
  3. Settings tab includes Export and Import persona buttons; Export downloads the JSON file, Import opens a file picker and shows an outcome modal summarizing imported / skipped / errors
  4. Completing the wizard immediately refreshes the dashboard persona list and hero metadata without requiring a page reload (queryClient invalidates the `personas` query on commit success)
  5. Footer renders the shared `<DisclaimerBanner variant="footer" />` component instead of inline text, so the disclaimer copy lives in one place
**Plans**: 3 plans
Plans:
- [x] 10-01-disclaimer-footer-variant-PLAN.md — Add DisclaimerBanner footer variant + refactor Footer.jsx (DEBT-03)
- [x] 10-02-holdings-editor-wizard-step-debt-01-PLAN.md — Ship HoldingsEditor component + Wizard holdings step + WizardContainer cache invalidation (PHLD-04, DEBT-01)
- [x] 10-03-settings-edit-import-export-PLAN.md — Settings Edit Holdings modal + Export/Import UI (PHLD-05, PIO-05)
**UI hint**: yes

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation + Security | v1.0 | 3/3 | Complete | 2026-04-14 |
| 2. Logging + Data Integrity | v1.0 | 2/2 | Complete | 2026-04-17 |
| 3. Validation + Observability | v1.0 | 3/3 | Complete | 2026-04-17 |
| 4. Test Coverage | v1.0 | 3/3 | Complete | 2026-04-17 |
| 5. Schema + Store + Report Integration | v1.1 | 2/2 | Complete | 2026-04-18 |
| 6. Routes + Preset Protection | v1.1 | 2/2 | Complete | 2026-04-18 |
| 7. Backend — Forecast, Signals, Infrastructure | v2.0 | 3/3 | Complete | 2026-04-18 |
| 8. Frontend — React+Vite, Wizard, Dashboard, Integration | v2.0 | 3/3 | Complete | 2026-04-19 |
| 9. Backend — Lexicon, Holdings, Import/Export, Tech Debt | v2.1 | 0/4 | Planned | — |
| 10. Frontend — Holdings UI, Import/Export UI, Tech Debt | v2.1 | 3/3 | Complete    | 2026-04-19 |
