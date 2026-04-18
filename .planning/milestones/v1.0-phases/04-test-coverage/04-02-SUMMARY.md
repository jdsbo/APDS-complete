---
phase: 04-test-coverage
plan: "02"
subsystem: portfolioStore
tags: [testing, integration, portfolioStore, watchlist, CRUD, file-io]
dependency_graph:
  requires: []
  provides: [TEST-02]
  affects: [src/services/portfolioStore.js, tests/portfolioStore.test.mjs]
tech_stack:
  added: []
  patterns: [dynamic-import-test-isolation, temp-dir-env-override, node-test-runner]
key_files:
  created:
    - tests/portfolioStore.test.mjs
  modified:
    - src/services/portfolioStore.js
decisions:
  - "APDS_DATA_DIR env var added via nullish coalescing (??) not logical OR (||) — preserves false-y string edge cases"
  - "Dynamic import inside before() hook ensures env var is set before module-level DATA_DIR is evaluated"
metrics:
  duration: 57s
  completed_date: "2026-04-17"
  tasks_completed: 2
  files_changed: 2
---

# Phase 04 Plan 02: portfolioStore Integration Tests Summary

## One-Liner

Integration tests for portfolio and watchlist CRUD using temp-dir isolation via APDS_DATA_DIR env-var override and Node.js dynamic import pattern.

## What Was Built

Two changes delivered test isolation for portfolioStore.js without any production-behavior changes:

1. **One-line env-var override in portfolioStore.js** — `DATA_DIR` now reads `process.env.APDS_DATA_DIR` via nullish coalescing, falling back to the original default path. No other lines changed.

2. **Integration test suite (17 tests)** — `tests/portfolioStore.test.mjs` covering full CRUD for both portfolios and watchlists, writing exclusively to a temp directory (never `data/`).

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add APDS_DATA_DIR override | 71d3f1d | src/services/portfolioStore.js |
| 2 | Write integration tests (portfolio + watchlist CRUD) | e015117 | tests/portfolioStore.test.mjs |

## Test Coverage

All 17 tests pass with `node --test tests/portfolioStore.test.mjs`:

**Portfolio CRUD (10 tests):**
- `getPortfolios` returns `[]` when no file exists (fresh temp dir)
- `createPortfolio` returns portfolio with `id`, `name`, `holdings`, `createdAt`, `updatedAt`
- `getPortfolio(id)` retrieves the created portfolio
- `getPortfolio('nonexistent')` returns `null` (not throw)
- `updatePortfolio` updates name; `updatedAt` changes; `createdAt` unchanged
- `updatePortfolio` with unknown id throws `NotFoundError` (statusCode 404)
- `deletePortfolio` removes the entry; subsequent `getPortfolio` returns `null`
- `deletePortfolio` with unknown id throws `NotFoundError` (statusCode 404)
- `createPortfolio` with weights not summing to 1.0 throws `ValidationError` (statusCode 422)
- `createPortfolio` with weights summing to 1.0 ±0.005 succeeds (within 0.01 tolerance)

**Watchlist CRUD (7 tests):**
- `createWatchlist` deduplicates and uppercases symbols (`['aapl','AAPL','msft'] → ['AAPL','MSFT']`)
- `getWatchlist(id)` returns the created watchlist
- `getWatchlist('unknown')` returns `null`
- `updateWatchlist` updates symbols
- `updateWatchlist` throws `NotFoundError` for unknown id
- `deleteWatchlist` removes the entry; subsequent `getWatchlist` returns `null`
- `deleteWatchlist` throws `NotFoundError` for unknown id

## Test Isolation Verified

- `mkdtemp` creates a per-run temp directory; `APDS_DATA_DIR` is set to it before the dynamic import
- `after()` hook removes the temp directory and deletes `process.env.APDS_DATA_DIR`
- `data/portfolios.json` and `data/watchlists.json` were confirmed unmodified after test run

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None.

## Self-Check: PASSED

- [x] `tests/portfolioStore.test.mjs` exists
- [x] `grep -n "APDS_DATA_DIR" src/services/portfolioStore.js` returns line 9
- [x] `node --test tests/portfolioStore.test.mjs` exits 0 (17/17 pass)
- [x] Commit `71d3f1d` exists (Task 1)
- [x] Commit `e015117` exists (Task 2)
