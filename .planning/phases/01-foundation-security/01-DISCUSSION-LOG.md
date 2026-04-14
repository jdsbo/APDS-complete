# Phase 1: Foundation + Security - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-14
**Phase:** 01-foundation-security
**Areas discussed:** Error Response Shape, Helmet CSP Strategy, Rate Limit Sizing, CORS Origin Policy
**Mode:** Auto (--auto flag — all decisions auto-selected from research recommendations)

---

## Error Response Shape

| Option | Description | Selected |
|--------|-------------|----------|
| status + message + code | Standard Express error JSON shape | ✓ |
| status + message + details | More verbose with nested detail object | |
| RFC 7807 Problem Details | Full standard with type URI and instance | |

**User's choice:** [auto] status + message + code (recommended default)
**Notes:** Research identified 6 route handlers using brittle `err.message.includes()` pattern. Custom AppError class replaces this.

---

## Helmet CSP Strategy

| Option | Description | Selected |
|--------|-------------|----------|
| CSP disabled initially | Start with contentSecurityPolicy: false, tighten later | ✓ |
| CSP with permissive defaults | Enable but allow unsafe-inline, unsafe-eval | |
| Full CSP lockdown | Strict CSP from day one | |

**User's choice:** [auto] CSP disabled initially (recommended — pitfall prevention)
**Notes:** Research flagged that default Helmet CSP silently breaks SPAs with inline scripts. Pre-built SPA in public/ needs inspection before CSP can be configured safely.

---

## Rate Limit Sizing

| Option | Description | Selected |
|--------|-------------|----------|
| 500/15min global, 30/min quotes | Calibrated for dashboard polling patterns | ✓ |
| 100/15min global | Too restrictive — fires on legitimate use | |
| 1000/15min global | Too permissive — insufficient protection | |

**User's choice:** [auto] 500/15min global, 30/min quotes (research-calibrated)
**Notes:** Dashboard polls 5 endpoints every 60 seconds = 300+ req/hour minimum. Global limit must accommodate this.

---

## CORS Origin Policy

| Option | Description | Selected |
|--------|-------------|----------|
| ALLOWED_ORIGINS env var | Configurable with localhost default | ✓ |
| Hardcoded localhost only | Simple but inflexible | |
| Open CORS (current) | Insecure — documented concern | |

**User's choice:** [auto] ALLOWED_ORIGINS env var (recommended)
**Notes:** Replaces open `cors()` call documented as critical security issue in CONCERNS.md.

---

## Claude's Discretion

- Error code naming convention
- Exact helmet option configuration beyond CSP
- Rate limit response headers
- JSON body size limit value

## Deferred Ideas

None — auto mode stayed within phase scope.
