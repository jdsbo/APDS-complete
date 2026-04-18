# Deferred Items — Phase 06

Pre-existing E2E failures discovered during Plan 06-01 execution. NOT caused by this plan. Verified by re-running the failing tests against main prior to the Plan 06-01 changes (git stash).

## Pre-existing Playwright failures (out of scope for 06-01)

1. **tests/security.spec.mjs:38 — `GET /api/quotes includes RateLimit header (draft-8)`**
   - Root cause: `express-rate-limit` upgraded to a new `standardHeaders` format. `ratelimit` header is now `"500-in-15min"; r=499; t=900, "30-in-1min"; r=29; t=60` instead of the `limit=/remaining=` format the test expects.
   - Fix required: update test regex to match the new quoted-policy token format (e.g. `/r=\d+/` and `/t=\d+/` or the full `q=N; w=N` shape).
   - Not caused by Plan 06-01: verified failing before persona routes were added.

2. **tests/security.spec.mjs:46 — `GET /api/quotes includes RateLimit-Policy header`**
   - Same root cause as #1. `ratelimit-policy` header is now `"500-in-15min"; q=500; w=900; pk=...` instead of `N;w=N`.
   - Fix required: update regex to the new shape.
   - Not caused by Plan 06-01.

3. **tests/e2e.spec.mjs:13 — `GET /api/health returns ok with live status`**
   - Root cause: `/api/health` returns 503 because one of the three component checks (marketData, fileStorage, upstreamApi) is failing in this test environment. Likely `upstreamApi` or `marketData` when Yahoo Finance is unreachable or cache cold.
   - Fix required: either assert `res.status() < 600` and `body.ok in [true, false]`, or stabilize the test environment so upstream probe passes reliably.
   - Not caused by Plan 06-01.

4. **tests/e2e.spec.mjs:269 — `POST rejects portfolio with weights != 1.0`** (and similar tests at :282, :291, :394, :401)
   - Root cause: Phase 3 (Validation + Observability) introduced Zod validation that returns 422 (Unprocessable Entity) instead of 400 (Bad Request). These Phase 4 tests predate Phase 3 and were never updated to the new contract.
   - Fix required: change `expect(res.status()).toBe(400)` to `.toBe(422)` and assert `body.code === 'VALIDATION_ERROR'` for consistency with `tests/security.spec.mjs` lines 85-115.
   - Not caused by Plan 06-01. Also not caused by any other plan in Phase 06 (these routes are untouched).

## Recommendation

Bundle these tests updates into a small follow-up plan or a Phase 6 cleanup plan. They are trivial mechanical updates (8 lines total across 2 files) but should NOT be mixed into Plan 06-01's scope which is strictly about persona routes and preset guards.
