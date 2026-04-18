---
phase: 01-foundation-security
plan: "01"
subsystem: errors-config
tags: [error-handling, environment-validation, dotenv, foundation]
dependency_graph:
  requires: []
  provides: [AppError, NotFoundError, ValidationError, UpstreamError, validateEnv]
  affects: [server.js, src/routes/api.js, src/services/portfolioStore.js]
tech_stack:
  added: [dotenv@^17.4.2]
  patterns: [error-class-hierarchy, fail-fast-startup-validation]
key_files:
  created:
    - src/errors/AppError.js
    - src/config/env.js
    - .env.example
  modified:
    - package.json
    - package-lock.json
decisions:
  - "Four error classes exactly (AppError, NotFoundError, ValidationError, UpstreamError) — no more per D-02"
  - "UPPER_SNAKE_CASE error codes without ERR_ prefix matching codebase constant style"
  - "Native JS validation for PORT (no schema library) — 20-line solution per RESEARCH.md"
  - "dotenv.config() at module top-level (not inside validateEnv) to ensure load order correctness"
  - "Defaults written back to process.env so downstream imports reading process.env directly see consistent values"
metrics:
  duration: "80s"
  completed_date: "2026-04-14"
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 2
---

# Phase 01 Plan 01: Error Classes and Env Validation Summary

## One-liner

Typed AppError class hierarchy (4 classes) and fail-fast environment validator with dotenv integration.

## What Was Built

### Task 1: AppError class hierarchy (commit: 5d7e186)

Created `src/errors/AppError.js` with four exported error classes:

- `AppError` — base class extending `Error`, sets `statusCode`, `code`, `isOperational = true`, calls `Error.captureStackTrace`
- `NotFoundError` — 404, code `NOT_FOUND`, default message "Resource not found"
- `ValidationError` — 400, code `VALIDATION_ERROR`, default message "Validation failed"
- `UpstreamError` — 502, code `UPSTREAM_ERROR`, default message "Upstream service error"

All subclasses inherit `isOperational = true` and maintain correct `instanceof` chain through `AppError`.

### Task 2: Env validation module and .env.example (commit: da7f251)

Created `src/config/env.js` with `validateEnv()` that:
- Calls `dotenv.config()` at module top-level for correct load order before any consumer reads `process.env`
- Validates PORT is a number between 1 and 65535, throws descriptive `"Invalid PORT: ..."` error on failure
- Applies defaults: PORT=5000, NODE_ENV=development, LOG_LEVEL=info, ALLOWED_ORIGINS=http://localhost:{PORT}
- Writes validated values back to `process.env` for downstream consistency
- Returns typed config object `{ PORT: number, NODE_ENV, LOG_LEVEL, ALLOWED_ORIGINS }`

Created `.env.example` documenting all four supported environment variables with defaults and descriptions.

Installed `dotenv@^17.4.2` as production dependency.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None. Both modules are fully functional:
- `src/errors/AppError.js` — ready to use; Plan 03 will wire into routes and services
- `src/config/env.js` — ready to call at server startup; Plan 02 will integrate into `server.js`

## Self-Check: PASSED

All files present:
- FOUND: src/errors/AppError.js
- FOUND: src/config/env.js
- FOUND: .env.example
- FOUND: .planning/phases/01-foundation-security/01-01-SUMMARY.md

All commits present:
- FOUND: 5d7e186 (feat: AppError hierarchy)
- FOUND: da7f251 (feat: env validation module)
