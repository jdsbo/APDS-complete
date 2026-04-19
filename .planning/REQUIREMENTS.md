# Requirements: APDS — Portfolio Defense System

**Defined:** 2026-04-19
**Core Value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

## v2.1 Requirements — Polish & Lexicon

Requirements for v2.1 — improves v2.0 Smart Advisor quality with finance-tuned sentiment, ships deferred features, and closes v2.0 audit findings.

### Loughran-McDonald Sentiment Lexicon

- [x] **LM-01**: signalService integrates the Loughran-McDonald financial sentiment dictionary as a new keyword source — positive, negative, uncertainty, litigious, modal-strong, modal-weak word lists
- [x] **LM-02**: Sentiment scoring combines v2.0 simple keywords + LM lexicon; LM matches weighted 2× since LM is finance-tuned
- [x] **LM-03**: LM data ships in `src/data/loughran-mcdonald-lexicon.json` (≤2MB, license-compatible, sourced from Notre Dame SRAF master dictionary)
- [x] **LM-04**: GET `/api/signals/:ticker` response includes a `lexiconSource` field listing which dictionaries contributed (e.g., `["keyword", "loughran-mcdonald"]`)
- [x] **LM-05**: Unit tests assert LM-classified examples score correctly: "litigious risk" → bearish; "robust earnings beat" → bullish; "uncertain outlook" → neutral

### Custom Persona Holdings

- [x] **PHLD-01**: personaCreateSchema/personaUpdateSchema accept optional `holdings` field (array of `{ticker, weight}`); same shape as portfolioSchema; weights must sum to 1.0 ± 0.01 if provided
- [x] **PHLD-02**: When `persona.holdings` is present, forecastService uses them directly instead of `holdingsFromDeployConfig` fallback (closes INT-MED-1 root cause)
- [x] **PHLD-03**: When `persona.holdings` is present, `reportBuilder.holdings` returns them instead of falling back to `PRESET_HOLDINGS.retail` (closes INT-MED-1)
- [x] **PHLD-04**: Wizard preview offers an optional "Customize holdings" step before commit — user can edit ticker+weight allocations or accept default deployConfig-derived holdings
- [x] **PHLD-05**: Persona Settings panel shows current holdings; Edit button opens HoldingsEditor modal

### Persona Import/Export

- [x] **PIO-01**: GET `/api/personas/export` returns JSON file containing all custom personas (presets excluded); response Content-Disposition `attachment; filename="apds-personas-{date}.json"`
- [x] **PIO-02**: POST `/api/personas/import` accepts uploaded JSON; validates via personaCreateSchema; strips incoming `id` field and regenerates `cp_*` (prevents cross-machine ID collision)
- [x] **PIO-03**: Import handles partial failures — returns `{imported: N, skipped: M, errors: [...]}` with per-persona error details
- [x] **PIO-04**: Import is idempotent on name collision — duplicate names append " (imported)" suffix rather than reject
- [x] **PIO-05**: Settings tab adds "Export personas" + "Import personas" buttons; export downloads the file; import opens file picker → uploads → shows result modal

### v2.0 Tech Debt (from milestone audit)

- [x] **DEBT-01** (INT-HIGH-1): WizardContainer.commitMutation.onSuccess calls `queryClient.invalidateQueries({queryKey: ['personas']})` — newly created persona appears in dashboard immediately without page refresh
- [x] **DEBT-02** (INT-MED-1): reportBuilder.js line 59 derives holdings from `persona.holdings` (when present per PHLD-02) → falls back to `holdingsFromDeployConfig(persona.deployConfig)` for custom personas without explicit holdings → falls back to `PRESET_HOLDINGS[id]` only for preset IDs (no more silent retail fallback for custom personas)
- [x] **DEBT-03** (INT-LOW-1): Footer.jsx renders `<DisclaimerBanner variant="footer" />` instead of inline copy; single source of truth for disclaimer text

## v1.x + v2.0 Requirements (Completed)

All 64 requirements delivered across v1.0 (23 reqs) + v1.1 (11 reqs) + v2.0 (30 reqs).

See `.planning/milestones/v1.0-*`, `v1.1-*`, `v2.0-*` for archived details.

## Future Requirements (Deferred)

- Per-persona multi-goal support (retirement + college + house — out of v2.1 scope)
- Cholesky per-asset Monte Carlo (current bootstrap joint-day is sufficient for v2.x)
- Inflation-adjusted forecast toggle
- Compare-personas overlay (side-by-side forecasts)
- Real-time news streaming (WebSocket)
- Mobile-specific responsive UX (desktop-first per PROJECT.md)

## Out of Scope (unchanged from v2.0)

| Feature | Reason |
|---------|--------|
| Mobile app | Desktop-first per PROJECT.md |
| Multi-user / authentication | Single-user local dashboard |
| Database migration | JSON persistence still sufficient |
| Auto-trade / brokerage integration | Stay descriptive, not prescriptive |
| SEC/FINRA-regulated recommendations | Legal non-starter |
| TypeScript migration | Large scope, not required |
| Full KYC / SSN collection | Not a registered RIA |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| LM-01 | Phase 9 | Complete |
| LM-02 | Phase 9 | Complete |
| LM-03 | Phase 9 | Complete |
| LM-04 | Phase 9 | Complete |
| LM-05 | Phase 9 | Complete |
| PHLD-01 | Phase 9 | Complete |
| PHLD-02 | Phase 9 | Complete |
| PHLD-03 | Phase 9 | Complete |
| PHLD-04 | Phase 10 | Complete |
| PHLD-05 | Phase 10 | Complete |
| PIO-01 | Phase 9 | Complete |
| PIO-02 | Phase 9 | Complete |
| PIO-03 | Phase 9 | Complete |
| PIO-04 | Phase 9 | Complete |
| PIO-05 | Phase 10 | Complete |
| DEBT-01 | Phase 10 | Complete |
| DEBT-02 | Phase 9 | Complete |
| DEBT-03 | Phase 10 | Complete |

**Coverage:**
- v2.1 requirements: 18 total
- Mapped to phases: 18 / 18 (100%)
- Phase 9 (backend): 13 reqs — LM-01..05, PHLD-01..03, PIO-01..04, DEBT-02
- Phase 10 (frontend): 5 reqs — PHLD-04, PHLD-05, PIO-05, DEBT-01, DEBT-03

---
*Requirements defined: 2026-04-19 for v2.1 Polish & Lexicon*
*Traceability mapped: 2026-04-19 (roadmap created)*
