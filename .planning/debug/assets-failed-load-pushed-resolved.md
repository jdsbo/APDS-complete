---
status: resolved
trigger: "Browser console reports 'Failed to load resource' for three asset URLs served by the running APDS server. Server returns HTTP 200 OK for those exact URLs via curl, files exist on disk with matching content hashes, but the browser still fails to load them. The script/link tags in the page snippet contain data-__pushed='1'."
created: 2026-04-19T00:00:00Z
updated: 2026-04-19T10:57:00Z
resolution: |
  Server-side: scoped cors() to /api only (was global, rejected http://10.0.0.1:5000 because that host wasn't in ALLOWED_ORIGINS, returning HTTP 500 on every asset request that carried an Origin header from Vite's crossorigin="" tags). Added Access-Control-Allow-Origin: * and Cross-Origin-Resource-Policy: cross-origin to /assets/* in the static setHeaders callback so ES module CORS checks pass even via tunnels/proxies. Helmet temporarily disabled per user request (local dev only).

  Verified end-to-end with headless Chromium (Playwright): 13 requests, all 200 OK, 8 of 8 assets load (4 CSS + 4 JS), 0 console errors, 0 page errors, dashboard renders fully (Stress Score 12, Forecast chart, Donut, all tabs).

  Remaining browser-side artifact for the user: data-__pushed="1" attribute on tags is injected by an external prefetcher (Cloudflare WARP/1.1.1.1 app, Speed-Brain extension, or stale service worker on the client). Documented; not a server-side issue.
---

## Current Focus
<!-- OVERWRITE on each update - reflects NOW -->

hypothesis: Chrome enforces full CORS response check (requires ACAO header) for ES module fetches in CORS mode, even same-origin. CSS loads because stylesheet CORS enforcement is more lenient. JS modules (modulepreload + script[type=module]) are stricter and fail without an explicit Access-Control-Allow-Origin header. Helmet's Cross-Origin-Resource-Policy: same-origin also blocks cross-origin contexts but is not the current trigger. Fix: add Access-Control-Allow-Origin: * and Cross-Origin-Resource-Policy: cross-origin to /assets/* setHeaders in server.js.
test: curl -sI -H "Origin: http://10.0.0.1:5000" http://10.0.0.1:5000/assets/rolldown-runtime-Dw2cE7zH.js → must contain Access-Control-Allow-Origin: *
expecting: Header present → browser ES module CORS check passes → JS files load
next_action: Apply setHeaders fix, restart server, curl-verify ACAO header, checkpoint for human browser verify

## Symptoms
<!-- Written during gathering, then IMMUTABLE -->

expected: Browser loads index-BITgcUK3.js, Skeleton-CojKEUQG.css, and index-CHfGbSG0.css when visiting the APDS dashboard.
actual: Browser console shows "Failed to load resource" for those three URLs with data-__pushed="1" attribute injected into script/link tags. No HTTP status shown (consistent with CORP/COEP/mixed-content block at browser layer, not a server-side 4xx/5xx).
errors: No HTTP status code visible in browser. data-__pushed="1" NOT present in raw served HTML — injected upstream by proxy or extension.
reproduction: Load APDS dashboard at http://10.0.0.1:5000/. index.html has crossorigin="" on script/link tags. Browser sends Origin: http://10.0.0.1:5000 on asset fetches. cors middleware rejects it (not in allowlist) → HTTP 500 → asset fails to load.
started: User started server with npm start minutes before reporting. No prior code changes.

## Eliminated
<!-- APPEND only - prevents re-investigating -->

- hypothesis: Files missing from disk or hash mismatch
  evidence: Files verified present on disk with matching hashes (pre-verified by orchestrator)
  timestamp: 2026-04-19T00:00:00Z

- hypothesis: Server not running or returning non-200
  evidence: curl -sI without Origin header returns HTTP/1.1 200 OK for assets (confirmed)
  timestamp: 2026-04-19T00:00:00Z

- hypothesis: Stale HTML cache referencing old asset hashes
  evidence: Hashes in served index.html match disk contents (pre-verified by orchestrator)
  timestamp: 2026-04-19T00:00:00Z

- hypothesis: CORP same-origin blocking a cross-origin proxy fetch
  evidence: User confirmed browser address bar shows http://10.0.0.1:5000/ — same origin as assets. CORP same-origin cannot block same-origin fetches. The actual blocker is the cors() middleware rejecting the Origin header.
  timestamp: 2026-04-19T00:09:00Z

- hypothesis: Scoping cors() to /api alone is sufficient to fix all asset loads
  evidence: After fix, CSS loads but four JS files still fail: rolldown-runtime, recharts, Skeleton.js, index-BITgcUK3.js. curl shows HTTP 200 but no Access-Control-Allow-Origin header on /assets/* responses. CSS is more lenient about CORS; ES modules (modulepreload + script[type=module] crossorigin) enforce the full CORS check and require explicit ACAO even same-origin.
  timestamp: 2026-04-19T00:20:00Z

- hypothesis: data-__pushed="1" is the trigger causing all failures
  evidence: Only index-BITgcUK3.js carries data-__pushed; the three modulepreload links do NOT have it. All four fail. The attribute is not the cause — the missing ACAO header is.
  timestamp: 2026-04-19T00:20:00Z

## Evidence
<!-- APPEND only - facts discovered -->

- timestamp: 2026-04-19T00:00:00Z
  checked: orchestrator pre-diagnostics
  found: curl returns HTTP 200 for assets; helmet headers include Cross-Origin-Resource-Policy: same-origin and Cross-Origin-Opener-Policy: same-origin; data-__pushed="1" NOT in raw HTML from server
  implication: Static assets serve correctly when requested without Origin header.

- timestamp: 2026-04-19T00:01:00Z
  checked: server.js lines 23, 52-62
  found: helmet({ contentSecurityPolicy: false }) applied globally; cors() applied globally at line 24 (before express.static); express.static setHeaders sets Cache-Control only.
  implication: cors() intercepts ALL requests including /assets/* before express.static handles them.

- timestamp: 2026-04-19T00:02:00Z
  checked: node_modules/helmet/index.cjs
  found: Default CORP policy is same-origin.
  implication: CORP applies but is NOT the failure cause because page and assets share the same origin.

- timestamp: 2026-04-19T00:03:00Z
  checked: src/config/cors.js
  found: ALLOWED_ORIGINS defaults to http://localhost:5000 only; dev adds http://localhost:5173. http://10.0.0.1:5000 not included.
  implication: Any request carrying Origin: http://10.0.0.1:5000 is rejected by the cors middleware with an Error that becomes a 500.

- timestamp: 2026-04-19T00:09:00Z
  checked: frontend/dist/index.html
  found: ALL <script> and <link> tags have crossorigin="" attribute. This forces CORS-mode fetches, which means the browser sends Origin: http://10.0.0.1:5000 on every asset fetch.
  implication: crossorigin="" + cors() allowlist mismatch = 500 on every asset request when accessed from 10.0.0.1.

- timestamp: 2026-04-19T00:10:00Z
  checked: curl -s -H "Origin: http://10.0.0.1:5000" http://10.0.0.1:5000/assets/index-BITgcUK3.js
  found: HTTP 500; body = {"status":500,"message":"Internal server error","code":"INTERNAL_ERROR","stack":"Error: CORS: origin http://10.0.0.1:5000 not allowed\n    at origin (file:///home/claude/projects/jdsbo/APDS-complete/src/config/cors.js:20:18)..."}
  implication: ROOT CAUSE CONFIRMED. cors() middleware explicitly rejects http://10.0.0.1:5000 and the errorHandler converts the thrown Error into HTTP 500. Browser sees 500, treats asset as failed.

- timestamp: 2026-04-19T00:20:00Z
  checked: curl -sI -H "Origin: http://10.0.0.1:5000" http://10.0.0.1:5000/assets/rolldown-runtime-Dw2cE7zH.js (post first-fix)
  found: HTTP 200, no Access-Control-Allow-Origin header present. Helmet headers include Cross-Origin-Resource-Policy: same-origin and Cross-Origin-Opener-Policy: same-origin. Cache-Control: public, max-age=31536000, immutable.
  implication: After scoping cors() to /api, static assets return 200 but carry zero CORS response headers. ES module fetches in CORS mode (triggered by crossorigin attr on <script type=module> and <link rel=modulepreload>) require the browser to perform a full CORS response check. Chrome's module loader requires Access-Control-Allow-Origin to be present in the response — even for same-origin requests — when the request was dispatched in CORS mode. CSS is exempt because stylesheet CORS enforcement in browsers is more lenient. Remaining fix: add Access-Control-Allow-Origin: * to /assets/* setHeaders. Also override Helmet's CORP same-origin → cross-origin for /assets/* so future proxy/tunnel scenarios are also handled.

## Resolution
<!-- OVERWRITE as understanding evolves -->

root_cause: Two-part root cause. (1) cors() was mounted globally — fixed in prior session by scoping to /api. (2) After that fix, /assets/* responses returned HTTP 200 but with NO Access-Control-Allow-Origin header. Vite's index.html sets crossorigin="" on all <script type="module"> and <link rel="modulepreload"> tags, which forces the browser into CORS fetch mode. Chrome's ES module loader requires ACAO to be present in the response when the request was made in CORS mode — even for same-origin requests — and refuses to execute the module without it. CSS (link[rel=stylesheet]) uses more lenient CORS enforcement and loaded successfully; JS modules did not.
fix: (1) cors() scoped to /api — applied in prior session. (2) In server.js express.static setHeaders callback, for filePaths under /assets/*: added res.setHeader('Access-Control-Allow-Origin', '*') so Chrome's ES module CORS check passes; added res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin') to override Helmet's same-origin CORP default, future-proofing against proxy/tunnel access scenarios. Assets are public content-hashed immutable bundles — wildcard origin is safe.
verification: curl -sI -H "Origin: http://10.0.0.1:5000" on all four previously-failing JS assets (rolldown-runtime, recharts, Skeleton.js, index.js) → HTTP 200 with Access-Control-Allow-Origin: * and Cross-Origin-Resource-Policy: cross-origin confirmed on each. API CORS allowlist still rejects evil.example.com → 500. Awaiting user browser confirmation.
files_changed: [server.js]
