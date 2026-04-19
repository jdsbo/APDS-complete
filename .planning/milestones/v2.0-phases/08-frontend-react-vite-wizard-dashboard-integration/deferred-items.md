# Deferred Items — Phase 08

Items discovered during Phase 08 execution that are out of scope and tracked here per the GSD scope-boundary rule.

## Legacy SPA Playwright tests in tests/e2e.spec.mjs (8 tests obsoleted by SPA flip)

These tests target the v1.x pre-built SPA in `public/` that the 08-01 SPA flip replaced (server now serves `frontend/dist/` by default). They navigate to `BASE` (root URL) and assert v1.x DOM strings ("APDS" branding, "Stress" heading, "AI Analysis" section, "Signal Domain" overview, sidebar navigation literals "Summary"/"Analysis"/"Action"/"Deploy"/"Insights", "Recovery" estimate panel, "Contributing Factors" panel, "SPY"/"QQQ"/"VIX" inline ticker bar). The new React SPA renders an entirely different DOM (hero+tabs, no sidebar, no inline ticker bar) and does not output the legacy literal strings.

Failing tests (8):

1. `tests/e2e.spec.mjs:474` — `Frontend: Dashboard › displays APDS branding`
2. `tests/e2e.spec.mjs:488` — `Frontend: Dashboard › displays live ticker bar with real prices`
3. `tests/e2e.spec.mjs:505` — `Frontend: Dashboard › displays AI Analysis section`
4. `tests/e2e.spec.mjs:511` — `Frontend: Dashboard › displays signal domain overview`
5. `tests/e2e.spec.mjs:517` — `Frontend: Dashboard › sidebar navigation present`
6. `tests/e2e.spec.mjs:528` — `Frontend: Dashboard › displays recovery estimate`
7. `tests/e2e.spec.mjs:534` — `Frontend: Dashboard › displays contributing factors`
8. (any other `Frontend: Dashboard ›` test asserting v1.x literals — see suite for full list)

**Why deferred:**
- Caused by Phase 08-01 SPA flip (intentional, per UI-06 / D-01) — not by Plan 08-03.
- Replacing them mechanically would need a UX scope decision (which v1.x assertions translate to which 08-03 React component contracts). Some assertions (e.g., sidebar navigation) no longer apply.
- New equivalents exist already: `tests/dashboard.spec.mjs` (08-03 spec) covers hero / tab bar / disclaimer / theme toggle / signal navigation against the React SPA.

**Recommendation:** A small follow-up plan — say `08-04-cleanup-legacy-e2e.md` or post-v2.0 cleanup — should either delete the v1.x `Frontend: Dashboard ›` tests or rewrite each assertion against the React DOM. The corresponding API tests (`API: Health`, `API: Defense Report`, etc.) in the same file remain valid and pass — only the `Frontend: Dashboard ›` describe block is obsolete.

## Pre-existing failures (carried forward from earlier phases)

Not caused by Phase 08. Documented in `.planning/milestones/v1.1-phases/06-routes-preset-protection/deferred-items.md`. Summary:

- `tests/security.spec.mjs:38, :46` — `RateLimit` and `RateLimit-Policy` header format drift (express-rate-limit upgrade).
- `tests/e2e.spec.mjs:13` — `GET /api/health` returns 503 when upstream probe fails (intermittent in test env).
- `tests/e2e.spec.mjs:310, :323, :332` (and similar in :435, :442) — Phase 4 portfolio/watchlist tests assert HTTP 400 but Phase 3 introduced Zod validation returning 422.

Total carried-forward failures: 7. Combined with the 8 SPA flip casualties, the full E2E suite reports 15 failing tests against the post-08-03 build — none caused by 08-03 work.
