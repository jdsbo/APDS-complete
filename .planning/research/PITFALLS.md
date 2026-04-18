# Domain Pitfalls — v2.0 Smart Advisor

**Domain:** Guided investment advisor (wizard + Monte Carlo forecast + news signals) layered on a brownfield Express/JSON APDS
**Researched:** 2026-04-18
**Scope:** Specific mistakes when adding these features to *this* system (not generic "be careful" advice)

Each pitfall is scoped to an existing APDS primitive (resolvePersona, marketData cache, express.static, rate limiter, pino logger) so prevention is actionable inside the repo we have today.

---

## Top 5 Ranked by Blast Radius × Likelihood

| Rank | Pitfall | Blast Radius | Likelihood | Phase |
|------|---------|--------------|------------|-------|
| 1 | **NEWSAPI_KEY leaked via `VITE_` prefix** (P-FE-1) | CRITICAL — key exfiltrated from production bundle, quota drained, billing fraud | HIGH — idiomatic Vite error; one line in `.env` breaks it | Frontend Migration |
| 2 | **Monte Carlo using normal distribution on fat-tailed returns** (P-MC-2) | HIGH — P10 drawdown understated 30–50%; advisor tells a moderate investor their "worst case" is -22% when reality is -40%+ | HIGH — every tutorial Claude was trained on uses Gaussian random walks | Forecasting |
| 3 | **NewsAPI 100-req/day quota burned by per-request fetches** (P-NW-1) | HIGH — signals degrade to "unavailable" within minutes of deploy; user sees broken product | HIGH — free tier is 100/day *total*, not per-user; trivially exceeded | Signals |
| 4 | **Missing "not investment advice" disclaimer on buy/sell signals** (P-NW-5) | HIGH — legal/reputational; "buy signal" wording implies RIA-like advice under SEC §202(a)(11) | MEDIUM — easy to ship without it; hard to retrofit once cached | Signals |
| 5 | **Static SPA swap without cache-busting index.html** (P-FE-5) | HIGH — returning users get blank screen or mixed-version chunks for weeks after release | HIGH — Vite hashes JS assets but `index.html` is cached by default via `express.static` | Frontend Migration |

Rationale: #1 and #3 are both existential for the feature (secrets/quota). #2 is existential for the product claim ("accurate forecasting"). #4 is a legal/trust cliff — recoverable but expensive. #5 silently breaks every existing APDS user the moment the new bundle ships.

---

## Wizard Pitfalls

### P-WZ-1: Trivial Question → Persona Mapping ("all users end up moderate")
**Severity:** HIGH
**Phase:** Wizard (persona mapping layer)

**Warning signs:**
- Six wizard questions collapse to a single numeric score that maps to three buckets — 80%+ of real-world inputs land in "moderate" because the bucket boundaries are symmetric around the population mean.
- Post-wizard E2E test suite shows identical `riskTolerance: 'moderate'` across a matrix of very different user answers.
- No separation between *capacity* to take risk (age, timeline, income stability) and *willingness* to take risk (loss aversion questions).

**Why it happens:** A wizard feels like a persona builder, but with only three output classes (conservative/moderate/aggressive — the `DEPLOY_TEMPLATES` keys in `personaStore.js`), the input space collapses brutally. Claude's default suggestion will be to sum weighted scores and bucket them, which statistically centers everyone around the midpoint.

**Consequences:**
- Custom personas become indistinguishable — every wizard-created persona has the same `deployConfig` (since `cloneDeployConfig(riskTolerance)` only keys off three values).
- Existing presets (retail=moderate, jpm=moderate, blackrock=conservative) already demonstrate that riskTolerance alone is insufficient — `capital` and `investorType` differentiate them — so the wizard must capture those fields too, not just a risk bucket.
- Users feel the wizard is "pointless" and bypass it next time.

**Prevention:**
1. **Drive at least three persona dimensions from wizard output, not one.** Map answers to `{ riskTolerance, capital, investorType }` — matching the fields `createPersona()` already requires in `personaStore.js` line 95.
2. **Ask at least one hard differentiator per axis.** E.g. "If your portfolio dropped 30% in a month, would you buy more / hold / sell?" is a direct willingness-to-lose probe that cannot be averaged away.
3. **Add a deterministic unit test** that 5+ canonical user archetypes (young-aggressive, pre-retiree-conservative, institutional-moderate, etc.) each produce a unique `{riskTolerance, capital, investorType}` triple. Regression fails if two archetypes collide.
4. **Defer complex allocation (custom holdings/weights) — reuse the existing `DEPLOY_TEMPLATES` approach** from `personaStore.js` line 26, which is already validated in v1.1.

---

### P-WZ-2: No Draft Persistence — User Drop-Off Wipes Answers
**Severity:** HIGH
**Phase:** Wizard (state layer)

**Warning signs:**
- Closing the browser mid-wizard loses all answers; refresh = start over.
- Mobile users (iOS Safari tab suspension) report "it reset when I came back."
- Support question: "Do I have to do this in one sitting?"

**Why it happens:** The default React wizard tutorial pattern stores state in a top-level `useState` or Context — gone on unmount. Since APDS is a single-user local dashboard, there's no server-side "user session" concept to fall back on.

**Consequences:** 3-step wizards are fine; 6-step + Monte Carlo preview wizards are not. Every drop-off = abandoned persona = never-created custom persona = v2.0 feature looks unused in analytics.

**Prevention:**
1. **Persist wizard draft to `localStorage` after every step.** Key: `apds_wizard_draft_v1` (versioned so future schema changes can invalidate cleanly).
2. **On wizard mount, check for draft and offer "Resume or start over?"** — never silently restore (confusing if the user forgot).
3. **Clear the draft key on successful `POST /api/personas`** (not on final screen — only after the API 201 returns).
4. **Validate the draft against the current wizard schema on resume;** if the schema changed, show "We've updated the wizard — please start over" and discard.
5. **Do not call backend draft APIs for this.** Single-user local dashboard — localStorage is sufficient and keeps the wizard fully offline-capable.

---

### P-WZ-3: XSS via Free-Text Fields Hitting `description`
**Severity:** HIGH
**Phase:** Wizard (validation boundary)

**Warning signs:**
- Wizard has a "Tell us about your goals" free-text input.
- That text flows into `persona.description` and gets rendered in a Summary card via `dangerouslySetInnerHTML` or unescaped template literal.
- Existing Zod schema for persona creation uses `z.string()` without max-length or content sanitization.

**Why it happens:** `personaStore.createPersona()` accepts `description` and writes it verbatim to `personas.json`. v1.1 shipped assuming API-only callers (curl, Postman) — the wizard introduces an untrusted content path.

**Consequences:**
- Stored XSS when defense report renders description (if React escapes, less severe; if the new components use `dangerouslySetInnerHTML` or Markdown rendering, critical).
- JSON file bloat if no length limit — `description: "A".repeat(10_000_000)` accepted.

**Prevention:**
1. **Tighten the Zod schema at the route boundary**, not in the wizard UI: `description: z.string().max(500).trim().optional()` — fail at `src/routes/personas.js` before any file I/O (consistent with v1.0 Phase 3 validation pattern).
2. **Never use `dangerouslySetInnerHTML` on persona fields.** React's default JSX escaping is sufficient.
3. **If markdown preview is desired, use a sanitizer** (e.g., `dompurify` with a strict allowlist — no `<script>`, no `<iframe>`, no `javascript:` URLs, no `onerror` attributes).
4. **Add an E2E test** that creates a persona with `description: "<img src=x onerror=alert(1)>"` and asserts the rendered report does not execute script (text appears literal).

---

### P-WZ-4: Wizard Backtrack Loses Later Answers
**Severity:** MEDIUM
**Phase:** Wizard (state layer)

**Warning signs:**
- User clicks "Back" from step 5 to step 2, answers step 2 differently, clicks "Next" — finds steps 3/4/5 are gone or reset.
- Alternatively: steps 3/4/5 are preserved but contain answers that no longer make sense given the step 2 change (e.g., user changed "I'm retired" to "I'm 25" but their step 4 answer about RMDs is still there).

**Why it happens:** Wizards implemented as a single linear flow don't invalidate downstream state when upstream answers change. Two common bugs, both bad.

**Prevention:**
1. **Store all answers in a flat object keyed by question ID**, not positionally. `{ age: 45, riskQuestion1: 'hold', ... }`. Going backward and forward mutates fields, not step order.
2. **Mark each step's schema as dependent on upstream answers** where applicable. If step 2 changes a gating value, explicitly reset downstream fields and show a banner: "We've updated your answers to reflect this change."
3. **Do not allow forward navigation past an unanswered step** — the `Next` button stays disabled until the current step's Zod schema validates.

---

## Monte Carlo Pitfalls

### P-MC-1: Non-Deterministic Tests — Flaky CI
**Severity:** HIGH
**Phase:** Forecasting (simulation engine)

**Warning signs:**
- `tests/monteCarlo.spec.mjs` asserts `expect(p50).toBeCloseTo(1_500_000)` and fails randomly once every 50 CI runs.
- `Math.random()` used directly in the simulation loop.
- Test output contains different numbers every run — no way to diff a regression from simulation noise.

**Why it happens:** Every JS Monte Carlo tutorial uses `Math.random()`, which is not seedable in Node.js stdlib. Without a seed, two simulation runs produce different outputs, and probability assertions like `p50 ≈ x` have inherent sampling noise that can't be tightened.

**Consequences:**
- CI flakes — fixes become "run it again" instead of "investigate."
- Snapshot tests impossible. Regression detection nearly impossible.

**Prevention:**
1. **Inject a seeded RNG**, not `Math.random()`. Use a small dedicated library (e.g. `seedrandom` on npm) or hand-write a Mulberry32 / xorshift128 — both are ~20 lines and MIT-licensed.
2. **Signature:** `runMonteCarlo({ holdings, years, runs, seed })`. Tests pass `seed: 42`; production omits it and gets `Math.random()` fallback.
3. **Snapshot the output** for known seeds: `expect(runMonteCarlo({seed:42, ...}).p50).toBe(1_498_312)` — exact integer, no `toBeCloseTo` needed.
4. **Use `node:test` consistent with v1.0 Phase 4** test infrastructure — no new test runner.

---

### P-MC-2: Normal Distribution on Fat-Tailed Returns (understates crash risk 30–50%)
**Severity:** CRITICAL
**Phase:** Forecasting (return generation)

**Warning signs:**
- `Math.random()` + inverse CDF of the normal distribution (Box-Muller) used to generate daily returns.
- No mention of kurtosis, skew, or historical crash sampling in the code.
- P10 drawdown shown to a retail user is `-22%` for a 100% equity portfolio (real-world S&P 500 10th percentile 1-year drawdown is closer to -35%).

**Why it happens:** Textbooks and the overwhelming majority of JS tutorials use Geometric Brownian Motion (GBM) with `returns ~ N(mu, sigma)`. Real financial returns are leptokurtic — 2008 was a 5-sigma event under Gaussian assumptions, yet it has happened multiple times in the data.

**Consequences:**
- **Systematically understates tail risk.** Per Kitces, fat-tailed models raise estimated 95th-percentile drawdown by 30–50%. A user sees "P10: -22%" and deploys more aggressively than they would if shown "-35%."
- **Product-trust failure** when reality diverges from the simulation in the first real correction.
- This is the *entire product claim* for the forecasting feature — getting it subtly wrong makes the whole feature worse than not shipping it.

**Prevention:**
1. **Sample from historical SPY returns (bootstrap), not a parametric distribution.** Yahoo Finance via `yahoo-finance2`'s `historical()` returns daily close; compute log-returns, sample with replacement. This inherits whatever fat tails the real market has.
2. **Or use a Student's t-distribution with df=4–6** (parametric fat-tail baseline — ~40 lines of code, no history needed).
3. **Overlay VIX-based volatility scaling** — when current VIX > 25, scale sigma up. APDS already fetches VIX; expose `getQuotes()['^VIX'].price` to the forecaster.
4. **Unit-test the distribution properties**: kurtosis of generated sample > 3 (required for fat tails), NOT ≈ 3 (normal).
5. **Document the assumption explicitly** in the UI: "Returns modeled from historical S&P 500 daily data, 2005–present. Past performance does not guarantee future results." This is also disclaimer material (see P-NW-5).

---

### P-MC-3: Ignoring Correlation — Diversification Benefit Overstated
**Severity:** HIGH
**Phase:** Forecasting (multi-asset simulation)

**Warning signs:**
- Simulation generates returns for SPY, QQQ, TLT, GLD *independently*.
- Portfolio variance shown is much lower than a real diversified portfolio (because uncorrelated assets smooth each other's bumps).
- P10 drawdown for a "60/40 equity/bond" portfolio is unrealistically mild (e.g., `-8%`) because the model thinks bonds always zag when equities zig.

**Why it happens:** Sampling each asset's returns independently is mathematically simpler and gives visually pleasing results, but real assets become *more correlated* during crises, not less. TLT's `drawdownBeta: -0.3` in `PRESET_HOLDINGS` (constants.js line 54) reflects normal-market correlation; in 2022, TLT and SPY both dropped together.

**Consequences:**
- Defense report's Monte Carlo view *contradicts* the stress-tested scenarios the user can already see in the existing APDS Analysis view.
- Users exposed to understated tail risk make worse allocation decisions.

**Prevention:**
1. **Use a single market factor as the shock driver.** Generate one daily SPY return from a fat-tailed distribution; compute each asset's return as `beta_asset * spy_return + idio_noise`. Reuses the `drawdownBeta` values already in `PRESET_HOLDINGS`.
2. **Or bootstrap full historical joint returns** — sample one historical *day* from the joint return matrix, preserving natural correlations exactly. Simpler and more faithful.
3. **Test regime-dependent correlation** — run simulation with a "crisis regime" where all betas move toward 1.0 (the fact that correlations rise in crashes is well-documented).
4. **Don't let `runMonteCarlo` accept per-asset independent distribution parameters** — the API should force a joint or single-factor interface so devs can't accidentally call it wrong.

---

### P-MC-4: Yahoo Finance Historical Rate Limit + 1000-Run Amplification
**Severity:** HIGH
**Phase:** Forecasting (historical data fetching)

**Warning signs:**
- Each Monte Carlo run fetches historical bars from Yahoo Finance.
- 1000 runs × 5 assets = 5000 historical queries — rate limited within seconds.
- Frontend shows spinner for 30+ seconds then "failed to load."

**Why it happens:** Treating the Monte Carlo engine as stateless leads to re-fetching history per run. Yahoo's free rate limits (handled via `yahoo-finance2` with its existing caching patterns for `quote()`) do not help for `historical()` — that endpoint is much more throttled. Plus, 20 years × 5 assets × 1000 runs = 25M iterations; the bottleneck isn't CPU, it's the I/O storm.

**Consequences:**
- User clicks "Run forecast" → API times out → rage click → quota exhaustion cascade.
- Forecasting feature becomes the fastest way to DoS your own Yahoo Finance budget, affecting the main quote endpoint too.

**Prevention:**
1. **Fetch historical returns ONCE per ticker, cache for 24 hours** — mirror the existing `CACHE_TTL_MS`-style pattern from `marketData.js` line 10 but with a longer TTL (24h) since daily bars don't change intraday. Key: `historicalCache[symbol] = { returns: [...], fetchedAt: timestamp }`.
2. **Prefetch on a background schedule** (once per day at midnight) rather than on first user request — pattern already exists in the market data cache refresh. Add a daily timer that warms the cache.
3. **Persist the historical cache to disk** (`data/historical-cache.json`) so server restart doesn't cost another round of Yahoo calls. Follows the JSON-file persistence pattern from v1.0.
4. **Simulation reads from cache only** — `runMonteCarlo()` signature: `({ historicalReturns, seed, runs })`. If the cache is missing, fail fast with a clear error; don't attempt to fetch from within the simulation.
5. **Set a hard ceiling** `runs <= 10_000` via Zod validation on the forecast route to prevent runaway requests.

---

### P-MC-5: Point Estimate vs. Confidence Bands — Misleading UX
**Severity:** MEDIUM
**Phase:** Forecasting (presentation layer)

**Warning signs:**
- Growth chart shows a single line labeled "Projected value" — no uncertainty depicted.
- P50 reported as a headline number: "Your portfolio will be $2.4M in 10 years."
- No P10 ("your unlucky case is $X") shown, or if shown, hidden in a tooltip.

**Why it happens:** Single-line charts are prettier. Recharts (the chosen library) has `<AreaChart>` + range components but every starter tutorial uses `<LineChart>`.

**Consequences:** Users anchor to the median, ignore downside, feel betrayed when reality deviates. This is the core failure mode of every retail Monte Carlo tool per the Kitces / Cordant research.

**Prevention:**
1. **Default view shows P10/P50/P90 as a shaded band** via Recharts' `<Area>` with `dataKey="p90"` stacked on `dataKey="p10"`.
2. **Use probabilistic language in labels**: "There's a 10% chance your portfolio is below $X" — not "Your portfolio will be $Y."
3. **Never display P50 alone without at least one other percentile** — enforce in the component's prop signature (require all three).
4. **Include a "probability of meeting goal" stat** if the user entered a target — e.g., "73% of simulated paths reach $2M by year 10."

---

## News Signal Pitfalls

### P-NW-1: NewsAPI.org Free Tier (100 req/day) Exhausted in Minutes
**Severity:** CRITICAL
**Phase:** Signals (data fetching)

**Warning signs:**
- Per-request calls to `newsapi.org/v2/everything?q=${ticker}` — each page load for each user burns one request.
- With 5 tickers × 10 page loads = 50 requests per user per session. Quota exhausts at 2 users.
- 24-hour article delay on free tier means even if fresh requests succeed, content is stale.
- 429 responses from NewsAPI start appearing by mid-morning.

**Why it happens:** NewsAPI's free "Developer" plan allows **100 requests per 24 hours, total** (source: newsapi.org/pricing). Not per user, not per key-per-endpoint — total. Articles are delayed by 24 hours on the free tier. The naive pattern of "fetch on every render" exhausts the quota almost immediately.

**Consequences:**
- Signals unavailable within minutes of launch.
- If the key is in the frontend bundle (see P-FE-1), anyone can also burn the quota deliberately.
- Paid tier starts at $40/month — budget implication if free tier fails.

**Prevention:**
1. **Cache news responses server-side for at least 1 hour per ticker** — use the same in-memory + TTL pattern from `marketData.js` (CACHE_TTL_MS). Build `src/services/newsCache.js` mirroring the structure of `marketData.js`. Cache key: `news[ticker]`.
2. **Worst case daily budget: 24 tickers × 1 request/hour × 24 hours = 576 — still too high.** Reduce to one refresh per 4 hours per ticker → 6 * 24 = 144/day, still too high. Cap tracked tickers in `TRACKED_SYMBOLS` or share the cache across all users for core symbols (SPY, QQQ, VIX, etc. — same symbols already tracked in `marketData.js` line 3).
3. **Batch multiple tickers into a single OR query** where NewsAPI supports it (`q=AAPL OR MSFT OR NVDA`) — one request, many results, filter client-side-but-still-server-side.
4. **Disk-persist the news cache** to `data/news-cache.json` so server restart doesn't lose all cached news and burn the quota again.
5. **Never call NewsAPI from the frontend.** All calls happen in `src/services/newsCache.js` server-side. Frontend hits `/api/signals/:ticker` which is *our* cache.
6. **Fail soft, not hard** — when quota is exhausted, return `{ signal: 'unavailable', reason: 'quota_exhausted' }` with a cached stale version plus a warning field. Do NOT 500. Pattern: reuse the `warnings: [...]` field already established in `marketData.js` line 88.

---

### P-NW-2: Ticker Ambiguity — "Apple" Matches Fruit Articles
**Severity:** HIGH
**Phase:** Signals (matching layer)

**Warning signs:**
- Query `q=apple` returns articles about Apple Inc., apple pie recipes, and Isaac Newton's apple.
- Sentiment score computed over all returned articles produces near-zero net signal because non-stock articles dilute real ones.
- "APPLE" flagged as positive when an article says "Apple juice sales are up."

**Why it happens:** NewsAPI keyword search is string-based; "APPLE" as a query matches the fruit, a company, a record label, a TV show. Same for META (metaverse prefix), TWTR (formerly Twitter), RING (Amazon subsidiary).

**Consequences:**
- Signals are *worse* than random — they're systematically biased by whatever non-finance content exists for that word.
- User sees "Buy AAPL — positive sentiment" on a day when AAPL stock is actually tanking because the "positive" articles were about apple recipes trending.

**Prevention:**
1. **Always query with the company's full legal name plus ticker context**: `q="Apple Inc." OR AAPL` not `q=apple`. Build a per-ticker disambiguation map at registration time.
2. **Keep a ticker-to-company-name lookup table** seeded with curated values for the symbols already tracked in `TRACKED_SYMBOLS` (constants.js line 3). Don't rely on wildcards.
3. **Filter results by source category** — NewsAPI supports `category=business`. Prepend to every query.
4. **Reject articles where the ticker or company name does not appear in the first 200 characters** — a cheap relevance filter.
5. **Use a confidence threshold** — signal is only shown if at least N relevant articles (e.g., N=3) match. Fewer than 3 → signal is "low confidence, no signal shown" rather than forcing a call.

---

### P-NW-3: Stale Cache Inverts the Signal
**Severity:** HIGH
**Phase:** Signals (freshness/observability)

**Warning signs:**
- Cache TTL set very long (24h+) "to save quota" — but now a morning crash news story shows yesterday's "buy signal."
- No `cachedAt` or `freshness` field returned to the client — user cannot tell how old the signal is.
- A positive signal persists for hours after a negative event because the cache key doesn't invalidate on material news.

**Why it happens:** Conflict between P-NW-1 (cache aggressively to save quota) and signal freshness requirements. The existing APDS handles this well for quotes (60s TTL + `isLive: true/false` in response per `marketData.js` line 38) — the news service must do the same.

**Consequences:**
- User sees stale "Buy" signal the morning of an earnings miss; takes the trade; blames the app. Magnifies P-NW-5 (liability).

**Prevention:**
1. **Return `{signal, fetchedAt, ttlSeconds, stale: boolean}` from every signal endpoint** — matching the `{isLive, cacheAge, warnings}` contract already used in `marketData.js` line 99.
2. **Display cache age in the UI next to every signal.** "Updated 3 hours ago."
3. **Tier TTLs by signal type**: breaking news (30 min), trend signal (2 hour), long-horizon sentiment (6 hour). Short TTLs for fresh/actionable signals, long TTLs for slow-moving context.
4. **Signal only marked "actionable" if `cacheAge < 1 hour`** — otherwise UI shows it as "historical context" not a buy/sell.
5. **Add correlation ID pattern** (already set up in v1.0 Phase 2 pino logger) to every outbound NewsAPI call to debug "why is this signal stale for this request."

---

### P-NW-4: Naive Keyword Sentiment (Ignoring Context)
**Severity:** MEDIUM
**Phase:** Signals (scoring layer)

**Warning signs:**
- Counting positive/negative word occurrences: "crash" +1 negative, "soared" +1 positive.
- Headline "Stock did NOT crash today" scores negative because it contains "crash."
- No domain-adapted lexicon (general sentiment lexicons miss finance-specific terms).

**Why it happens:** Building sentiment from scratch in an evening is tempting. Generic lexicons (AFINN, VADER) are trained on Twitter/social data, not finance.

**Prevention:**
1. **Don't build sentiment from scratch for v2.0.** Use NewsAPI's built-in sentiment if available, or a finance-tuned library (`finbert-tone` for server use, or `sentiment` npm package with a custom finance lexicon overlay).
2. **Alternatively, start with signal-as-frequency**: number of relevant articles per day is itself a useful signal (volume = attention). Skip sentiment for v2.0 and add it in v2.1 once infrastructure is stable.
3. **Set a minimum confidence threshold** — if the sentiment scorer returns a score near neutral (-0.2 to +0.2), don't render a signal at all. Render "no signal" instead.
4. **Show the source headlines** that contributed to the signal — users can self-verify and flag bad signals. This is honest UX and also a safety valve.

---

### P-NW-5: No "Not Investment Advice" Disclaimer (Legal / Reputational)
**Severity:** CRITICAL
**Phase:** Signals (product / legal surface)

**Warning signs:**
- UI labels say "Buy signal" or "Sell signal" without modifier.
- No disclaimer on the Signals view or in the API response.
- No ToS accepted at first run.

**Why it happens:** Developer instinct is to ship the feature; legal framing is an afterthought. Under SEC rules (Investment Advisers Act §202(a)(11)), "a person in the business of advising others … as to the value of securities or as to the advisability of investing" is an Investment Adviser — compensation is a separate test, but the wording of "buy/sell signal" can edge toward that definition regardless of the compensation question. Liability surface, even for a demo app, is non-trivial.

**Prevention:**
1. **Use non-advisory wording throughout**: "Recent positive news coverage" instead of "Buy signal." "Elevated negative sentiment" instead of "Sell signal."
2. **Add a persistent disclaimer banner** on every signal-adjacent view: *"APDS is a research and educational tool. The information shown is not investment advice. Consult a licensed financial advisor before making investment decisions."*
3. **Add the disclaimer to every API response envelope** that includes a signal: `{signal, ..., disclaimer: 'Not investment advice'}`.
4. **Record user acknowledgment** on first wizard run (a simple `localStorage` flag is fine for a single-user local dashboard — don't need server-side consent tracking).
5. **Consult qualified counsel** before shipping to anyone outside of personal use — flag this explicitly in the v2.0 completion checklist.

---

### P-NW-6: NEWSAPI_KEY Missing at Startup — Silent Degradation
**Severity:** MEDIUM
**Phase:** Signals (configuration)

**Warning signs:**
- Server starts fine; signals endpoint silently returns empty array when `NEWSAPI_KEY` env var is unset.
- No error logged at startup.
- Developer deploys to new env, forgets the key, users see "no news" without understanding why.

**Why it happens:** Default pattern is to read `process.env.NEWSAPI_KEY` lazily inside the fetch function.

**Prevention:**
1. **Extend the v1.0 Phase 3 `validateEnv()` at `src/config/env.js`** (the one `server.js` calls on line 2) to include `NEWSAPI_KEY` with a Zod schema — fail-fast on startup, exits before server binds. Mirrors the existing PORT validation pattern.
2. **If optional:** `NEWSAPI_KEY: z.string().optional()` and log a clear `logger.warn` at startup: "NEWSAPI_KEY not set — news signals feature disabled."
3. **Feature-flag the signals route** — if key is absent, `/api/signals/*` returns `503 Service Unavailable` with `{ error: 'NEWSAPI_KEY not configured' }`, never silently empty.

---

## Frontend Migration Pitfalls (React + Vite replacing pre-built SPA)

### P-FE-1: NEWSAPI_KEY / Secrets Leaked via `VITE_` Prefix
**Severity:** CRITICAL
**Phase:** Frontend Migration (env/config)

**Warning signs:**
- `VITE_NEWSAPI_KEY` appears in `.env` or `.env.local`.
- `client/dist/assets/index-*.js` contains the literal key string (grep it post-build — it's always there if prefixed).
- Browser DevTools → Sources shows the key in plain bundled JavaScript.
- Vite build logs `import.meta.env.VITE_NEWSAPI_KEY` resolved successfully at build time.

**Why it happens:** Vite requires the `VITE_` prefix for any env var to be exposed to client code, and the official Vite docs warn that `VITE_*` variables are bundled into client JS. A developer adds `VITE_NEWSAPI_KEY=` to get fetch() working from the browser, tells themselves "I'll fix it later," ships. The key sits in the minified bundle forever. Documented in 2026 security research (sprocketsecurity.com) as a common source-to-deployment compromise vector.

**Consequences:**
- Quota exhaustion by anyone who views the page source.
- Billing fraud if on a paid plan.
- Key is permanently public once shipped — rotation is the only remediation, and cached bundles still expose the old key.

**Prevention:**
1. **Never prefix `NEWSAPI_KEY` with `VITE_`.** Name it `NEWSAPI_KEY` (no prefix) so Vite ignores it.
2. **Frontend never calls NewsAPI directly.** All NewsAPI traffic goes through `/api/signals/*` on the existing Express server — the key lives server-side only.
3. **Add a CI grep check** on the built bundle: `grep -r "NEWSAPI\|sk_\|[0-9a-f]\{32\}" client/dist/` fails the build if anything suspicious lands there.
4. **Validate at server startup** (see P-NW-6) that the key is present *and* enforce at the Vite config level via an `envPrefix: ['VITE_']` guard that blocklists known-sensitive names.
5. **Document in a `client/.env.example`** that all backend secrets must be named without `VITE_` and never imported into client code. Pre-commit check rejects `VITE_*API_KEY` or `VITE_*SECRET` patterns.

---

### P-FE-2: CORS Breaks When Vite Dev Server Hits Express
**Severity:** MEDIUM
**Phase:** Frontend Migration (dev setup)

**Warning signs:**
- Vite dev server on `:5173`, Express on `:5000`. Fetches to `/api/*` from React hit a 404 (fetched from `:5173/api` instead of `:5000/api`), or a CORS preflight fails.
- Works locally when both are served from Express, breaks in dev when running separately.
- Correlation IDs in pino logs show requests are never reaching Express from the dev origin.

**Why it happens:** The existing `buildCorsOptions()` in `server.js` line 9 is configured for production (likely restricting origins). Vite dev uses a different origin.

**Prevention:**
1. **Configure Vite's dev proxy** in `client/vite.config.js`: `server.proxy = { '/api': 'http://localhost:5000' }` — the frontend calls relative `/api/...` paths, Vite proxies them to Express. No CORS needed in dev.
2. **In production, Express serves the built assets directly** (see `express.static` on `server.js` line 26) — same origin, no CORS issue.
3. **Do NOT add `http://localhost:5173` to production CORS allowlist** — dev-only config must not leak to prod.
4. **Keep the `/api` prefix** (already used via `app.use('/api', apiRouter)` on line 28) — this is what the dev proxy keys off of.

---

### P-FE-3: Routing Conflict — React Router Path Matches `/api`
**Severity:** MEDIUM
**Phase:** Frontend Migration (routing)

**Warning signs:**
- React Router has a `<Route path="/api/*">` or catch-all that intercepts `/api` requests client-side.
- Production: users fetch `/api/defense-report` and React Router intercepts it, rendering a 404 page instead of letting Express handle it.
- Dev proxy works; prod fails.

**Why it happens:** The `app.get('*', ...)` catch-all in `server.js` line 30 serves `index.html` for anything not matched by `/api/*` (line 28). If React Router then also tries to match `/api` client-side, confusion ensues.

**Prevention:**
1. **Route order in `server.js` is correct as-is** — `app.use('/api', apiRouter)` is registered *before* the SPA catch-all. Do not change this order during migration.
2. **React Router config must not have any `/api`-prefixed routes.** Add a lint/test assertion against the router config.
3. **For deep-linking, use `/app/*` or `/dashboard/*`** in React Router — reserve `/api` exclusively for Express.
4. **E2E test covers this**: Playwright test that hits `/api/health` in a real browser must return JSON, not HTML.

---

### P-FE-4: Bundle Size Bloat (Recharts, chart libraries, MUI-style component libs)
**Severity:** MEDIUM
**Phase:** Frontend Migration (bundle hygiene)

**Warning signs:**
- Production bundle >500KB gzipped.
- `import * as Recharts from 'recharts'` pulls all chart types.
- `import { Button } from '@mui/material'` pulls the entire theming system.

**Why it happens:** Default import patterns from tutorials. Tree-shaking catches some but not all transitive dependencies.

**Prevention:**
1. **Named imports only** from chart libs: `import { AreaChart, Area, XAxis, YAxis } from 'recharts'`. Tree-shakeable.
2. **Bundle budget in CI**: fail the build if `client/dist/assets/*.js` total gzipped > 300KB for v2.0 initial scope.
3. **Run `npx vite-bundle-visualizer`** once after first build to identify the top-10 largest modules; replace any unnecessarily large ones.
4. **Lazy-load the Monte Carlo chart page** — `const Forecast = lazy(() => import('./Forecast'))` — so the wizard and dashboard load fast even if the forecast chunk is heavier.

---

### P-FE-5: Static SPA Swap — `index.html` Cached, Users See Stale Bundle for Weeks
**Severity:** HIGH
**Phase:** Frontend Migration (cache strategy)

**Warning signs:**
- `server.js` line 26 `express.static` sets default cache headers (up to 1 year on everything depending on config).
- Returning users refresh after deploy and still see the old bundle.
- Network tab shows `(from disk cache)` on `index.html` with no revalidation.
- `public/assets/index-D8xg3hvy.js` referenced from cached `index.html` but the new build's assets are named differently (hash has changed), so the browser 404s on the referenced file.

**Why it happens:** Vite hashes the JS/CSS asset filenames (`index-abc123.js`) for content-based cache busting, but `index.html` references those hashed names. If `index.html` is browser-cached (default Express behavior for static files), the new file names aren't discovered. Classic cache-busting gap.

**Consequences:** The core story of this milestone — "replace the pre-built SPA" — manifests as a broken product for every existing user until they hard-refresh.

**Prevention:**
1. **Configure `express.static` with different cache policies for `index.html` vs. assets**:
   - `index.html`: `Cache-Control: no-cache, must-revalidate` — browser revalidates on every visit.
   - `/assets/*` (Vite's hashed bundles): `Cache-Control: public, max-age=31536000, immutable` — cached aggressively, safe because filename changes with content.
   - Pattern: `app.use(express.static(publicDir, { setHeaders: (res, filePath) => { if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache'); else res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }))`.
2. **Delete the old `public/assets/index-D8xg3hvy.js`** when the new build lands — don't leave both coexisting on disk.
3. **Smoke-test cache-bust explicitly** — Playwright E2E that pre-warms the cache with an old index.html, deploys new build, re-visits the app, asserts the new bundle's hash is loaded.
4. **Ship a version-stamp endpoint** (`/api/version` returning git SHA). The React app polls it every 5 minutes; if the SHA differs from the one embedded at build time, show a "New version available — refresh to update" banner.

---

### P-FE-6: Breaking Existing Portfolio/Watchlist Functionality During SPA Swap
**Severity:** HIGH
**Phase:** Frontend Migration (API contract preservation)

**Warning signs:**
- New React UI calls `/api/portfolios` with a payload shape that matches wishful thinking, not the actual Express route schema (e.g., numeric `capital` as string, missing `weights sum to 1.0` constraint already enforced by Zod).
- E2E tests from v1.0 Phase 4 fail with 400 validation errors.
- Regressions to the CRUD functionality that shipped in v1.0 and v1.1.

**Why it happens:** Green-field frontend development without re-reading the existing API contract. Developer assumes React is defining the contract; in reality, Express with its Zod schemas is the source of truth — the frontend must conform.

**Prevention:**
1. **Generate TypeScript types from the Zod schemas** that already exist in `src/schemas/` (v1.0 Phase 3). Use `z.infer<typeof personaSchema>` on the frontend. Single source of truth.
2. **Preserve the v1.0 + v1.1 E2E test suite** (`tests/e2e.spec.mjs`) and run it against the new React app. Any failure is a regression — must block release.
3. **Do not modify any Express route during frontend migration.** The route layer is frozen during this milestone. If a new endpoint is needed (Monte Carlo, signals), add *new* routes; don't modify existing ones.
4. **Explicit regression checklist**: Portfolio CRUD, Watchlist CRUD, Defense Report for all 3 presets, Custom Persona CRUD (v1.1), Preset protection (403 PRESET_IMMUTABLE) — every one passes before merge.

---

## Frontend State + Form Validation Pitfalls

### P-ST-1: Prop-Drilling Wizard State Through 6 Components
**Severity:** MEDIUM
**Phase:** Frontend Migration (state architecture)

**Warning signs:**
- `<Wizard><Step1 answers={a} setAnswers={sa}/><Step2 answers={a} setAnswers={sa}/>...`
- 6+ components accepting and re-passing the same `answers` object.
- Refactoring to add a new field requires touching every step component.

**Prevention:**
1. **Use React Context for wizard state** — one `WizardProvider` at the root, `useWizard()` hook in each step. Not Redux (overkill for single-user app), not Zustand (unnecessary dep) — built-in Context is sufficient.
2. **Alternatively `react-hook-form`** — manages multi-step form state in a single controller with built-in Zod resolver. Matches the existing Zod-everywhere pattern from v1.0 Phase 3.
3. **One source of truth per feature**: wizard state in wizard context, forecast params in forecast context, don't mix.

---

### P-ST-2: Re-run Monte Carlo on Every Keystroke
**Severity:** HIGH
**Phase:** Forecasting + Frontend Migration

**Warning signs:**
- Form input `onChange` → `runMonteCarlo()` → 1-3 second delay → user types the next character → simulation starts over → UI freezes.
- CPU pinned in the browser tab every time user adjusts a slider.
- Server log shows a burst of `/api/forecast` calls for every keystroke.

**Why it happens:** `useEffect` with a form field dependency and no debouncing.

**Prevention:**
1. **Debounce or throttle** — `useDebounce(params, 400)` — only re-run when user stops typing for 400ms. (React hook examples in TypeScript patterns guide.)
2. **"Run forecast" button is explicit**, not auto — no implicit simulation trigger. User sees the current params summary and clicks to execute.
3. **Cache forecast results server-side by params hash** — if `{persona, horizon, runs, seed}` matches a recent cached result, return it instantly. Same TTL pattern as market data (though with a longer TTL — forecasts for the same params are stable for hours).
4. **Show the result is stale** while a new one computes — render the old chart at 50% opacity until new data lands.

---

### P-ST-3: Losing Form State on Browser Refresh
**Severity:** MEDIUM
**Phase:** Frontend Migration (state persistence)

Already covered by P-WZ-2 for the wizard, but applies to any multi-field form: forecasting parameter form, custom persona edit form, watchlist symbols form.

**Prevention:** Same as P-WZ-2 — persist all multi-field form state to `localStorage` with a versioned key, restore on mount with an explicit "resume?" prompt for long-running forms (>2 fields).

---

### P-ST-4: Forgotten npm Scripts (dev, build, preview, start)
**Severity:** LOW
**Phase:** Frontend Migration (developer experience)

**Warning signs:**
- `package.json` still has only the v1.0 `"start": "node server.js"` — no `dev`, no `build`, no `preview`.
- New team member clones the repo, runs `npm start`, sees "APDS running on :5000" but the React app was never built — they get served the old pre-built SPA or 404s.
- CI pipeline doesn't know how to build the frontend.

**Prevention:**
1. **Workspace or monorepo layout**: top-level `package.json` orchestrates, with separate `client/` folder for Vite. Root scripts:
   - `npm run dev` → starts Vite dev server (proxies `/api` to Express) AND Express concurrently (use `concurrently` package).
   - `npm run build` → runs Vite's `build` command, copies output into `public/`.
   - `npm start` → builds frontend + runs Express (production).
   - `npm run preview` → serves built assets via Vite's preview server, bypassing Express (debugging only).
2. **CI runs `npm run build` as a mandatory step** before E2E tests run; stale `public/` files must never be committed with outdated bundles.
3. **Document in `README.md`** — even though README updates are out of scope for most milestones, this is a developer-experience contract and worth a minimal section.

---

## Phase-Specific Warnings

| Phase | Top Pitfalls to Defend Against |
|-------|-------------------------------|
| **Wizard** (Q&A flow + persona mapping) | P-WZ-1 trivial mapping, P-WZ-2 no draft persistence, P-WZ-3 XSS in description, P-WZ-4 backtrack state |
| **Forecasting** (Monte Carlo engine + UI) | P-MC-1 non-deterministic tests, P-MC-2 fat tails, P-MC-3 correlation, P-MC-4 Yahoo rate limit, P-MC-5 confidence bands, P-ST-2 debouncing |
| **Signals** (NewsAPI integration + display) | P-NW-1 quota exhaustion, P-NW-2 ticker ambiguity, P-NW-3 stale cache, P-NW-4 naive sentiment, P-NW-5 disclaimer, P-NW-6 env validation |
| **Frontend Migration** (React + Vite build) | P-FE-1 secret leak, P-FE-2 CORS, P-FE-3 routing, P-FE-4 bundle size, P-FE-5 cache busting, P-FE-6 API regression, P-ST-1 prop drilling, P-ST-4 npm scripts |

---

## Cross-Cutting Reuse Checklist

Every phase should confirm reuse of existing v1.0/v1.1 infrastructure before writing new code:

- [ ] **Zod validation** at every new route boundary (pattern: v1.0 Phase 3 Zod schemas)
- [ ] **Pino logger with correlation IDs** for every new service call (pattern: v1.0 Phase 2 `src/middleware/logger.js`)
- [ ] **`validateEnv()` extended** with `NEWSAPI_KEY` and any new env vars (pattern: `src/config/env.js` fail-fast on startup)
- [ ] **Cache structure mirrors `marketData.js`**: in-memory + TTL + `isLive`/`stale` flag + `warnings[]` field (pattern: `src/services/marketData.js`)
- [ ] **Error types from `src/errors/AppError.js`**: `NotFoundError`, `ValidationError`, `ForbiddenError` (pattern: v1.1 persona store)
- [ ] **Typed errors mapped to HTTP status** via existing `errorHandler` middleware
- [ ] **Disk persistence via `data/*.json`** for forecast cache and news cache (pattern: `data/portfolios.json`, `data/personas.json`)
- [ ] **E2E coverage via Playwright** — extend `tests/e2e.spec.mjs` (v1.0 Phase 4 pattern)

---

## Sources

- [Kitces — Fat Tails In Monte Carlo vs Safe Withdrawal Rates](https://www.kitces.com/blog/monte-carlo-analysis-risk-fat-tails-vs-safe-withdrawal-rates-rolling-historical-returns/) — HIGH confidence (industry-standard financial advisor publication)
- [The Retirement Cafe — Monte Carlo and Tales of Fat Tails](http://www.theretirementcafe.com/2018/07/monte-carlo-and-tales-of-fat-tails.html?m=1) — MEDIUM confidence
- [Cordant Wealth — What Monte Carlo Projections Leave Out](https://www.cordantwealth.com/what-monte-carlo-projections-leave-out/) — MEDIUM confidence
- [NewsAPI.org — Pricing](https://newsapi.org/pricing) — HIGH confidence (official)
- [NewsAPI.org — Terms](https://newsapi.org/terms) — HIGH confidence (official)
- [Newsdata.io — Free News APIs that work in 2026](https://newsdata.io/blog/best-free-news-api/) — MEDIUM confidence (competitor review)
- [Vite Official Docs — Env Variables and Modes](https://vite.dev/guide/env-and-mode) — HIGH confidence (official, explicitly warns about `VITE_` client exposure)
- [Sprocket Security — Hunting Secrets in JavaScript via Vite Misconfiguration (Feb 2026)](https://www.sprocketsecurity.com/blog/hunting-secrets-in-javascript-at-scale-how-a-vite-misconfiguration-lead-to-full-ci-cd-compromise) — HIGH confidence (security vendor, detailed incident report)
- [ClarityDev — Build a Multistep Form With React Hook Form](https://claritydev.net/blog/build-a-multistep-form-with-react-hook-form) — MEDIUM confidence (practitioner tutorial)
- [Bird Eats Bug — Managing State in a Multi-Step Form](https://birdeatsbug.com/blog/managing-state-in-a-multi-step-form) — MEDIUM confidence
- [Oblivious Investor — Can You Give Investment Advice Without RIA](https://obliviousinvestor.com/can-you-give-investment-advice-without-being-a-registered-investment-adviser/) — MEDIUM confidence (explains §202(a)(11))
- [ACM Computing Surveys — Financial Sentiment Analysis Techniques](https://dl.acm.org/doi/10.1145/3649451) — HIGH confidence (peer-reviewed survey on entity-level sentiment and ticker ambiguity)
- [MDPI — Using Market News Sentiment Analysis for Stock Market Prediction](https://www.mdpi.com/2227-7390/10/22/4255) — MEDIUM confidence (peer-reviewed)
- [Codemzy — Cache Busting a React App for Production](https://www.codemzy.com/blog/cache-busting-react) — MEDIUM confidence
- [Grokipedia — Cache Busting in Vite](https://grokipedia.com/page/Cache_busting_in_Vite) — MEDIUM confidence
- [Scribbler — Using Web Workers and Parallel.js for Parallel Computing](https://scribbler.live/2024/04/15/Using-Web-Workers-and-Parallel-JS.html) — MEDIUM confidence
- [Polyglot — JavaScript vs WASM: Monte Carlo](https://polyglot.codes/posts/webassembly-monte-carlo/) — MEDIUM confidence
- Existing codebase: `server.js`, `src/services/marketData.js`, `src/services/personaStore.js`, `src/config/constants.js` — HIGH confidence (verified by read)
