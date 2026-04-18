# Requirements: APDS — Portfolio Defense System

**Defined:** 2026-04-18
**Core Value:** Real-time portfolio stress scoring from live market data — investors must see an accurate, up-to-date stress assessment with actionable signals at any moment.

## v1.1 Requirements

Requirements for Custom Personas milestone.

### Persona Management

- [ ] **PERS-01**: User can create a custom persona with name, capital, investorType, riskTolerance, and description
- [ ] **PERS-02**: User can list all personas (presets + custom) via a single endpoint
- [ ] **PERS-03**: User can update a custom persona's fields
- [ ] **PERS-04**: User can delete a custom persona
- [ ] **PERS-05**: Custom persona IDs are prefixed with `cp_` to prevent preset collision

### Preset Protection

- [ ] **PRES-01**: Editing a preset persona (retail, jpm, blackrock) returns 403 Forbidden
- [ ] **PRES-02**: Deleting a preset persona returns 403 Forbidden

### Report Integration

- [ ] **RPT-01**: User can generate a defense report for any custom persona via GET /api/defense-report?persona=cp_...
- [ ] **RPT-02**: Preset persona defense reports remain unchanged and unaffected

### Validation

- [ ] **PVAL-01**: Custom persona creation validates required fields via Zod schema
- [ ] **PVAL-02**: deployConfig is auto-derived from riskTolerance (not user-editable)

## v1.0 Requirements (Completed)

All 23 requirements delivered across 4 phases (Error Handling, Security, Logging, Data Integrity, Validation, Observability, Testing).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Frontend persona UI | Pre-built SPA — backend API only |
| Custom persona holdings | Separate feature, not part of CRUD MVP |
| Persona sharing/export | Single-user dashboard |
| Authentication | Single-user local dashboard |
| Database migration | JSON file persistence sufficient |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| PERS-01 | TBD | Pending |
| PERS-02 | TBD | Pending |
| PERS-03 | TBD | Pending |
| PERS-04 | TBD | Pending |
| PERS-05 | TBD | Pending |
| PRES-01 | TBD | Pending |
| PRES-02 | TBD | Pending |
| RPT-01 | TBD | Pending |
| RPT-02 | TBD | Pending |
| PVAL-01 | TBD | Pending |
| PVAL-02 | TBD | Pending |

**Coverage:**
- v1.1 requirements: 11 total
- Mapped to phases: 0
- Unmapped: 11 (pending roadmap creation)

---
*Requirements defined: 2026-04-18*
*Last updated: 2026-04-18 after milestone v1.1 definition*
