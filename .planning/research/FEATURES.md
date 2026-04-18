# Feature Landscape: v2.0 Smart Advisor

**Domain:** Guided investment advisor — wizard, Monte Carlo forecasting, news-driven signals, unified dashboard
**Researched:** 2026-04-18
**Milestone:** v2.0 Smart Advisor (brownfield transformation of APDS)
**Overall confidence:** MEDIUM-HIGH

---

## Existing System Context (what v2.0 builds on)

| v1.0/v1.1 asset | Location | v2.0 reuse |
|-----------------|----------|-----------|
| Persona store (CRUD, `cp_` prefix, JSON persistence) | `src/services/personaStore.js` (v1.1) | Wizard writes to this store |
| `resolvePersona(id)` (preset → custom → 404) | v1.1 | Unchanged — wizard produces custom IDs |
| DEPLOY_TEMPLATES (conservative/moderate/aggressive) | `src/config/constants.js` | Wizard picks template from risk answer |
| Market data cache (60s TTL, 8 symbols, fallback prices) | `src/services/marketData.js` | Monte Carlo historical vol derivation |
| Stress engine (0-100 score, regime, signals) | `src/services/stressEngine.js` | Dashboard stress card, signal fusion |
| Defense report builder | `src/services/reportBuilder.js` | Rendered in dashboard "Stress Report" panel |
| Zod validation pattern (`parseOrThrow`) | `src/routes/api.js` | Wizard step schemas follow same pattern |
| Structured pino logging | v1.0 Phase 2 | News/Monte Carlo correlation IDs |

**Frontend reality:** v2.0 replaces the pre-built vanilla SPA with React + Vite. All dashboard features are net-new UI.

---

## Category 1: Investment Strategy Wizard

### Design basis

Researched against Vanguard's Investor Questionnaire, Ally's Risk Tolerance Questionnaire, Edward Jones, Revolut Robo-Advisor, and common robo-advisor onboarding patterns (Betterment, Wealthfront). Industry norm is **6-13 substantive questions** across 4-5 dimensions; final output maps to a 3-tier (conservative/moderate/aggressive) or 5-tier bucket. Our v1.1 already uses the 3-tier model in `DEPLOY_TEMPLATES`, so the wizard must also produce one of those three labels.

### Table stakes (must have for v2.0 MVP)

| Feature | Why expected | Complexity | Dependencies |
|---------|--------------|------------|--------------|
| Multi-step flow with Next/Back navigation | Universal robo-advisor UX pattern; reduces cognitive load over a single 13-question page | Simple | — |
| Progress indicator (e.g. "Step 3 of 6") | Research flags abandonment reduction is primary driver; mandatory once >3 steps | Simple | — |
| Per-step Zod validation before advance | Matches v1.0 Phase 3 validation pattern; fail-fast with clear error messages | Simple | Existing `parseOrThrow` schemas |
| Age question (numeric, 18-100) | Standard KYC input; drives implicit time horizon | Simple | — |
| Capital / investable assets question (numeric) | Feeds `capital` field on persona, required for Monte Carlo scaling | Simple | Persona schema accepts `capital` |
| Time horizon question (e.g. "<5y / 5-15y / 15+y") | Universal across all RTQs surveyed; single most predictive of risk capacity | Simple | Maps to Monte Carlo default horizon |
| Market downturn reaction question (e.g. "20% drop: sell / hold / buy more") | The behavioral component every RTQ includes; separates willingness from ability | Simple | Scores into risk tolerance bucket |
| Investment goal (retirement / wealth / safety net) | Betterment and Wealthfront both branch on this; determines persona framing | Simple | Stored on persona as `goal` or similar |
| Scoring algorithm → `conservative` / `moderate` / `aggressive` | Output must match v1.1 `riskTolerance` enum exactly, or `DEPLOY_TEMPLATES` break | Simple | v1.1 `deployConfig` derivation code |
| Results preview before commit | User must see derived persona (name, capital, risk tier, deployConfig summary) before POST creates the `cp_` record | Simple | v1.1 persona create endpoint |
| Create-persona commit via existing POST /personas | Wizard must not bypass validation or the preset-ID guard | Simple | v1.1 persona store |
| Editable persona name at end | User shouldn't be stuck with auto-generated label like "Persona 2026-04-18" | Simple | Name field on existing schema |

### Differentiators (would make APDS distinctive)

| Feature | Value proposition | Complexity | Dependencies |
|---------|-------------------|------------|--------------|
| Conditional branching (e.g. if age < 30, ask about long-term goals; if age > 60, ask about withdrawal horizon) | Keeps questionnaire short for users who need fewer questions while still gathering enough signal | Moderate | Step registry with `showIf(state)` predicate |
| localStorage persistence of in-progress answers | User who closes the tab mid-wizard doesn't lose work — documented best practice in multi-step form research | Simple | Browser only, no backend |
| "Start over" / restart from step 1 | Escape hatch for users who mis-clicked an early question | Simple | Clear localStorage + reset state |
| Plain-language explanations under each question (tooltip or expandable) | Financial terms like "risk tolerance" and "time horizon" are not universally understood; reduces abandonment | Simple | Static copy only |
| Skip-to-advanced mode (enter persona values directly, skip Q&A) | Power users who already know their tier shouldn't have to answer 6 questions | Moderate | Reuses persona create form |
| Income / employment question (stable vs variable) | Vanguard and Edward Jones both weight this; signals risk capacity independently of risk willingness | Simple | Adds weight to scoring |
| Existing investment experience question | Differentiates a first-time investor from someone rebalancing a mature portfolio | Simple | Adds weight to scoring |
| Risk/reward tradeoff visual (e.g. chart showing conservative vs aggressive 10-year outcomes) | Seen in Vanguard flow — helps users self-calibrate their answer | Moderate | Requires Monte Carlo pre-computed samples or static imagery |

### Defer (valuable but out of scope for v2.0)

| Feature | Why defer | Revisit when |
|---------|-----------|-------------|
| Suggested custom holdings per persona (beyond PRESET_HOLDINGS.retail fallback) | Already deferred from v1.1 — requires stock lookup, weight validation, drawdown modeling | v2.1+ if users ask |
| Multiple goals per persona (retirement + house + emergency fund) | Betterment supports goal buckets; non-trivial schema change to persona | v2.1+ |
| Tax bracket question / tax-aware allocation | Adds significant complexity (tax-loss harvesting, asset location); out of scope for a defense system | Future milestone if APDS pivots toward tax |
| Psychometric scoring (behavioral bias detection, prospect theory indices) | SIFMA-grade RTQs use this; overkill for a local single-user dashboard | Never, unless multi-tenant |
| Wizard translation / i18n | No stated multi-language requirement | If international users arrive |
| Signature / attestation step | Required for regulated advisors; APDS is not a registered advisor | Never — see anti-features |

### Anti-features (actively avoid)

| Anti-feature | Why avoid | What to do instead |
|--------------|-----------|--------------------|
| 20+ question psychometric RTQ | Research: 6-13 questions is the industry sweet spot; more causes abandonment and perceived friction with no measurable accuracy gain | Cap at 6-8 table-stakes questions; branch to get more detail only when signal is ambiguous |
| Asking for SSN / government ID / bank linking | APDS is a single-user local dashboard with no auth or money movement — collecting this data creates regulatory surface (KYC, GLBA, GDPR) with zero operational benefit | Never ask. Wizard collects only what persona schema needs. |
| Presenting wizard output as "financial advice" or "recommended allocation" | SEC/FINRA territory — APDS is explicitly a stress-monitoring tool, not a registered investment advisor | Language: "Your profile suggests a moderate risk tolerance" not "We recommend you invest X%" |
| Hidden scoring logic users can't inspect | Dark pattern: users should be able to see why their answer was classified aggressive/moderate/conservative | Make scoring transparent — show a "why this result" explanation on the preview step |
| Forcing users through the wizard on every app open | Wizard is a one-time persona creation flow, not a daily ritual | After first persona exists, wizard becomes an opt-in "add new persona" action |
| Auto-submitting on last question with no preview | Users must see and confirm the persona they're creating; silent create violates research finding that results preview builds trust (Wealthfront) | Final step is preview + explicit "Create Persona" button |

---

## Category 2: Monte Carlo Growth Timeline

### Design basis

Fidelity runs 250 simulations per horizon, T. Rowe Price targets 80-90% success rate, Boldin shows P10/P50/P90 bands. Industry consensus on methodology: **Geometric Brownian Motion (GBM)** with drift µ and volatility σ, optionally with Cholesky decomposition for multi-asset correlation. For portfolio-level, you can either simulate each holding correlated (complex, needs covariance matrix) or simulate aggregate portfolio returns using portfolio-level µ/σ derived from weighted holdings. The latter is the pragmatic choice for v2.0 given current holdings structure.

PROJECT.md locks: **1000 runs default**, configurable via `SIMULATION_RUNS` env var, horizons 1/5/10/20 years. That's 4x more runs than Fidelity and still sub-second compute on modern hardware.

### Table stakes

| Feature | Why expected | Complexity | Dependencies |
|---------|--------------|------------|--------------|
| P10 / P50 / P90 projection bands (shaded area chart) | Standard Monte Carlo retirement-planner display (Boldin, T. Rowe Price); three percentiles is the minimum legible set | Moderate | Recharts Area with custom range |
| Four horizons: 1y, 5y, 10y, 20y | PROJECT.md locked requirement | Simple | Compute once per request, cache per persona |
| Starting capital = persona `capital` field | Obvious; no user input needed | Simple | v1.1 persona store |
| Historical volatility derived from tracked symbols | Compute σ from SPY/QQQ/etc. returns; no external stats API | Moderate | Market data cache + historical fetches |
| Expected return assumption (e.g. 7% nominal for equity-heavy, lower for conservative) | Every RMC tool uses some µ; risk-tier-specific values from deployConfig are the cleanest mapping | Simple | v1.1 DEPLOY_TEMPLATES allocation percentages |
| Chart with x-axis (years), y-axis (portfolio value), legend for P10/P50/P90 | Universal chart convention; Recharts handles trivially | Simple | Recharts `AreaChart` + `Line` composition |
| "Past performance is not indicative of future results" disclaimer | Industry-standard, cited across T. Rowe Price, Fidelity, every major robo | Simple | Static text in UI |
| Deterministic or seeded randomness for test reproducibility | Tests must be stable; `Math.random()` is not | Simple | Seeded PRNG (e.g. mulberry32) |
| Sensible default drift/vol if historical data fetch fails | Graceful degradation pattern already established in v1.0 (FALLBACK_PRICES) | Simple | Constants in `src/config/constants.js` |

### Differentiators

| Feature | Value proposition | Complexity | Dependencies |
|---------|-------------------|------------|--------------|
| Interactive hover on chart — year-by-year values at cursor | Recharts `Tooltip` is free; massively improves user ability to interrogate the curve | Simple | Recharts |
| Success-rate headline (e.g. "85% of simulations end above $2M") | Fidelity and Boldin lead with this; more digestible than a median number for non-finance users | Simple | Post-processing of simulation results |
| Separate lines for each risk tier (conservative/moderate/aggressive) | Lets users see "what if I changed my risk?" without re-running the wizard | Moderate | 3x compute or pre-compute each tier |
| Stress-score-adjusted projections | If current stress score is 70+ (elevated), show a shocked-scenario line alongside nominal | Hard | Integration between stress engine and MC engine; needs design |
| Per-holding Monte Carlo (individual asset contribution to band width) | Cholesky decomposition on covariance matrix for true multi-asset correlation | Hard | Historical returns per symbol, correlation computation |
| Rebalancing assumption (annual vs. drift-and-hold) | Research shows this materially affects outcomes; disclosing it improves trust | Moderate | Rebalance logic in simulator |
| "Explain this projection" natural-language summary | 2026 UX trend flagged in research (generative AI summaries); stretch goal | Hard | LLM integration or hardcoded templates |
| Inflation-adjusted ("real") toggle | Fidelity and T. Rowe Price offer this; doubles the informational value of long-horizon projections | Moderate | Subtract CPI drift from µ, or 2% flat |

### Defer

| Feature | Why defer | Revisit when |
|---------|-----------|-------------|
| Contribution/withdrawal modeling (monthly deposits, retirement drawdown) | Not in PROJECT.md; APDS is a snapshot dashboard, not a retirement planner | If project pivots toward planning |
| Tax-drag modeling (taxable vs. tax-deferred account) | Out of scope per anti-features; requires account-type metadata | Never, for this product |
| Non-normal return distributions (fat tails, jump diffusion) | GBM with lognormal is industry-standard default; upgrading to Heston/jump-diffusion is research territory | If users complain about tail risk underestimation |
| Monte Carlo of alternatives (crypto, real estate, private equity) | Only tracked symbols are equity/bond ETFs — no need for alt-asset models | If tracked symbols expand |
| Bootstrap resampling from actual historical returns (non-parametric) | Defensible alternative to GBM; more realistic but harder to explain | If parametric results feel off |
| Scenario explorer ("what if market drops 30% in year 2?") | Valuable feature but design-heavy (extra controls, extra UX) | v2.1 if users ask |

### Anti-features

| Anti-feature | Why avoid | What to do instead |
|--------------|-----------|--------------------|
| Single deterministic growth line (no bands) | Defeats the point of Monte Carlo; misleads users into thinking a single number is the expected outcome | Always show at least P10/P50/P90 — uncertainty is the feature |
| Point estimates without uncertainty ("you'll have $3.2M") | Research flags this as a well-known dark pattern in retirement calculators — creates false confidence | Always show range; lead with success-rate narrative |
| Running 10,000+ simulations on every request | 1000 is already industry-excess; higher counts trade latency for false precision | Cap at `SIMULATION_RUNS` env (default 1000), cache per persona |
| Blocking the UI during computation | Even sub-second compute feels slow without feedback | Async with loading state; cache so rerun is instant |
| Implying the projection is a guarantee or recommendation | SEC/FINRA territory, same risk as wizard anti-feature | "Simulated outcomes based on historical volatility" — no forward-looking promises |
| Hiding assumptions (drift, vol, rebalance, correlation) | Dark pattern — sophisticated users cannot validate; novice users miss the caveats | Expose a "methodology" panel or disclosure: "Assumes X% annual return, historical volatility, annual rebalance" |
| Different random results on every render | Users will think the tool is broken | Seeded PRNG with persona-ID-based seed, or cache results |

---

## Category 3: News-Driven Buy/Sell Signals

### Design basis

Seeking Alpha issues Strong Buy / Buy / Hold / Sell / Strong Sell quant ratings updated daily before market open, with factor grades (Value, Growth, Profitability, Momentum, EPS Revisions). Yahoo Finance surfaces news per ticker with real-time headlines. Research across sentiment literature shows:
- **Pure news sentiment has modest predictive power** — not a standalone buy/sell oracle
- **Keyword/lexicon approaches work** when using finance-specific dictionaries (Loughran-McDonald is the gold standard — 2355 negative words, 354 positive, plus uncertainty/litigious/constraining/modal categories calibrated on SEC filings)
- **NewsAPI.org free tier is severely constrained**: 100 requests/day, 24-hour article delay, dev-environment-only per ToS (production use requires paid plan)

These constraints shape what's feasible. The free tier will not support per-ticker real-time signals for a dashboard; signals must be computed on a cadence and cached.

### Table stakes

| Feature | Why expected | Complexity | Dependencies |
|---------|--------------|------------|--------------|
| Fetch news via NewsAPI.org `everything` endpoint with ticker + company-name query | Only viable endpoint for ticker-specific news in free tier | Simple | NEWSAPI_KEY env var |
| Per-ticker signal in portfolio (one per holding) | Users expect signals where their money is, not a generic market feed | Moderate | Iterate over persona holdings |
| Signal label: bullish / neutral / bearish (or equivalent 3-tier) | Research consensus — 3-tier is minimum legibility, matches Seeking Alpha's collapsed Strong Buy/Buy/Hold-Sell/Strong Sell | Simple | Score → label mapping |
| Confidence score (0-100 or low/med/high) | Sentiment signals have modest predictive power; users need to see reliability, not just direction | Simple | Article count × word-match density |
| Top 3-5 headlines per ticker (source + title + timestamp + URL) | Users need to verify the signal by reading primary sources; links build trust | Simple | NewsAPI article objects have `source`, `title`, `publishedAt`, `url` |
| Signal refresh on a schedule, NOT every request | Free tier quota (100/day) makes per-request fetch impossible for a multi-ticker portfolio | Moderate | In-memory or JSON-file cache with TTL |
| Cache TTL reflecting refresh cadence | 15 min for a 5-ticker portfolio = 480 calls/day (over quota). Hourly cadence for 5 tickers = 120/day (still over). Realistic: **30 min for 1-2 priority tickers, or daily for full portfolio** | Simple | Extend existing 60s marketData cache pattern |
| Graceful fallback when NewsAPI fails or quota exhausted | Same pattern as FALLBACK_PRICES in marketData | Simple | Return `{ signals: [], fallback: true }` |
| Timestamp of last refresh visible to user | Trust requirement — users need to see how fresh the signal is | Simple | UI shows `lastRefreshed` |

### Differentiators

| Feature | Value proposition | Complexity | Dependencies |
|---------|-------------------|------------|--------------|
| Finance-specific lexicon (Loughran-McDonald) rather than generic positive/negative | Research: generic dictionaries misclassify ~75% of finance-specific negative words; L-M is free for academic/personal use | Moderate | Port L-M word lists into JSON; simple scorer |
| Multiple signal types (overheated / undervalued / breakout / breakdown / neutral) | More informative than bullish/bearish; matches the stress engine's signal taxonomy philosophy | Moderate | Keyword buckets for each type (e.g. "rally/record-high/surge" → overheated) |
| Signal integration with stress engine | If a bullish news signal contradicts a stressed market regime, flag the divergence | Moderate | Join news signal with `computeRegime` output |
| Per-signal "evidence" link (show which headlines/words triggered the label) | Transparency — matches Seeking Alpha's factor-grade breakdown philosophy | Moderate | Store matched tokens on signal record |
| Weight by source reputation | A Wall Street Journal headline should count more than a random blog | Hard | Requires a source reputation list |
| Deduplication of near-identical headlines | AP wire stories get syndicated; counting each as a separate datapoint skews sentiment | Moderate | Title similarity hash or simple prefix matching |
| Headline recency weighting (newer = more weight) | A positive headline from yesterday is more relevant than one from last week | Simple | Decay function on `publishedAt` age |
| Signal history (show 7-day trend per ticker) | Seeing a signal shift from neutral to bearish is more informative than a point reading | Moderate | Persist daily snapshots in JSON |

### Defer

| Feature | Why defer | Revisit when |
|---------|-----------|-------------|
| Real-time signals (seconds/minutes freshness) | NewsAPI free tier 24h article delay and 100/day quota rule this out | Upgrade to NewsAPI Business tier ($449/mo) or alt source |
| ML-based sentiment (FinBERT, transformer models) | Requires Python/ML infra; overkill for a free-tier news dashboard | If accuracy of lexicon scoring proves inadequate |
| Cross-ticker correlation signals ("NVDA news affects AMD") | Valuable but needs a sector/peer mapping table | v2.1+ |
| Alerting / push notifications on signal change | Alert fatigue is a documented anti-pattern in trading dashboards; requires notification infrastructure | Never, without explicit user opt-in per signal |
| Signal backtest / "how accurate were past signals?" | Sentiment has modest predictive power per literature; publishing accuracy stats could be misleading | Never, without rigorous backtest framework |
| Custom ticker-to-query mapping (e.g. "SPY" → "S&P 500 ETF") | NewsAPI's keyword match is already fuzzy; manual mapping is maintenance burden | Only if specific tickers return no results consistently |
| Sector / industry-level signals | Users manage tickers, not sectors; sector signals are tangential | v2.1+ if watchlist adds sector grouping |

### Anti-features

| Anti-feature | Why avoid | What to do instead |
|--------------|-----------|--------------------|
| Presenting signals as "buy" or "sell" recommendations | SEC/FINRA territory; one step beyond wizard's "recommended allocation" problem — this is per-stock trading advice from an unregistered source | Use framing: "market sentiment is bearish on TSLA based on recent news" — describe, don't prescribe |
| Dozens of signals per ticker | Alert fatigue research: 3-5 key conditions per session is the attention-quality ceiling | Top 3-5 headlines, single summary signal per ticker |
| Auto-trading or "one-click sell" buttons next to signals | APDS has no brokerage integration; dangerous to tease UI for an action the system can't perform | Read-only signals, always |
| Dark-pattern alert styling (red "URGENT SELL" banners) | Zerodha and Finance Watch research: designed to bypass critical thinking, exploit loss aversion | Neutral presentation — signal is a data point, not a call to action |
| Hiding the fact that signals are sentiment-based (not fundamentals-based) | Users may interpret a bearish signal as fundamental weakness when it's just negative headlines | Always label: "Based on 24-hour news sentiment" |
| Per-request NewsAPI calls | Burns quota in minutes; breaks the dashboard for everyone after 100 requests | Scheduled cache refresh; show `lastRefreshed` timestamp |
| Signals without their source articles | Unverifiable signal is an unaccountable signal | Always show 3+ headlines with working URLs |
| Polling Yahoo Finance as a NewsAPI substitute | Yahoo Finance has no documented news API; scraping violates ToS | If NewsAPI doesn't suffice, switch to documented alternative (Finnhub, Polygon) or defer |

---

## Category 4: All-in-One Dashboard

### Design basis

Research across Tremor, Merge.rocks fintech UX guide, Telerik KendoReact, TailAdmin, and 2026 fintech dashboard trends. Consistent patterns: **card-based layout with primary KPI above the fold, secondary views behind tabs or below the scroll line, minimalist density, real-time updates without polling overload**.

Given APDS has 5 distinct content surfaces (wizard entry, persona selector, stress report, Monte Carlo timeline, news signals) and a portfolio/holdings view, a pure single-scroll layout becomes long fast. Industry norm is a **hybrid: hero row + tabs or scrollable sections for depth**.

### Table stakes

| Feature | Why expected | Complexity | Dependencies |
|---------|--------------|------------|--------------|
| Persona selector (preset + custom) visible on every screen | User needs to know which lens they're viewing the portfolio through | Simple | v1.1 GET /personas (combined list) |
| Stress score as a primary KPI above the fold | It's APDS's core value per PROJECT.md; if it's hidden, the product feels unfocused | Simple | Existing defense-report endpoint |
| Asset allocation donut chart | Cornerstone of portfolio dashboards per research; matches v1.1 deployConfig percentages | Simple | Recharts `PieChart` |
| Monte Carlo timeline chart (primary visual, P10/P50/P90) | Core v2.0 feature, gets top real estate | Moderate | See Category 2 |
| News signals feed | Core v2.0 feature | Simple | See Category 3 |
| Portfolio holdings table | Standard; shows symbol, weight, current price, day change | Simple | Portfolio store + market data |
| "Create / edit persona" entry points | Users must be able to launch wizard and edit persona from dashboard | Simple | Wizard route + persona edit form |
| Loading states and skeleton UI | React SPA convention; absence looks broken | Simple | React patterns |
| Error boundary + fallback UI | Market data fetch, NewsAPI fetch, MC compute all can fail; single failure shouldn't white-screen | Simple | React `ErrorBoundary` + v1.0 typed errors from backend |
| Responsive layout (desktop minimum; mobile acceptable) | Dashboards are desktop-first but users check on phones | Moderate | CSS Grid / Flexbox |
| Last-updated timestamps on each data source | Matches v1.0 Phase 2 freshness fields; signals trust and recency | Simple | Backend already emits `live` / `freshness` |

### Differentiators

| Feature | Value proposition | Complexity | Dependencies |
|---------|-------------------|------------|--------------|
| Tabs for deep views (Stress / Forecast / News / Portfolio / Settings) with hero always visible | Lets users drill without losing context; matches research "hybrid tabs + hero" pattern | Moderate | Router / tab state management |
| Natural-language headline summary ("Moderate stress, 85% 10-year success, bearish on 2 holdings") | 2026 UX trend from research; at-a-glance trust-building | Moderate | Template strings from computed metrics |
| Persona switcher hot-reload (no full refresh) | Users will compare across personas; clunky if each switch is a full reload | Moderate | React state + cached per-persona reports |
| Customizable panel order / hide-show | Personal dashboard convention | Hard | Local preferences persisted to localStorage |
| Export / print view | Institutional users will want to share with colleagues | Moderate | Print stylesheet or PDF export |
| Dark mode | Standard 2026 expectation | Simple | Tailwind / CSS vars |
| Keyboard shortcuts (e.g. `g p` for persona picker) | Power-user touch; Linear-style | Moderate | Keyboard event handlers |
| Quick-compare (overlay two personas on same chart) | Unique use case — compare retail vs. moderate custom persona side-by-side | Hard | Dual-data MC endpoint |

### Defer

| Feature | Why defer | Revisit when |
|---------|-----------|-------------|
| Real-time WebSocket updates | PROJECT.md explicitly deems 60s polling adequate and out-of-scope | Never, per PROJECT.md |
| Mobile app | No stated requirement; responsive web is sufficient | Future milestone if mobile usage dominates |
| Multi-language i18n | No stated requirement | If international adoption occurs |
| Accessibility beyond baseline (screen reader optimizations, full ARIA) | WCAG baseline is table-stakes; advanced a11y is a milestone of its own | Dedicated a11y milestone |
| User preference sync across devices | No auth, so no cross-device state | Never, per single-user constraint |
| Themeable branding / white-label | APDS is a personal tool, not a product | Never |

### Anti-features

| Anti-feature | Why avoid | What to do instead |
|--------------|-----------|--------------------|
| Cramming all 5 content surfaces on one screen with no hierarchy | Research: dashboards that violate "primary insight top-left" pattern feel overwhelming | Hero row + tabs or sections — explicit hierarchy |
| Blinking / animated stress alerts | Dark-pattern trap (fear exploitation); banking UX research flags this | Static color coding (green/amber/red) without animation |
| Auto-refresh with visible flicker (re-renders every 60s on a loop) | Users perceive as unstable; eye-movement research flags flicker as cognitive tax | Quiet background refresh; flash timestamp only |
| Persistent modal nagging to "complete your profile" | Dark pattern; multi-step nagging reduces trust per Finance Watch research | Inline contextual prompts, dismissable |
| Advertising / upsell placements between dashboard panels | APDS is not monetized; dashboards that feel ad-driven erode trust | None — clean dashboard only |
| Generic "market movers" feed unrelated to user's portfolio | Signal noise; user's holdings are the point | News/signals scoped to persona's holdings |
| Deep nesting (click through 4 screens to change a persona) | Research cited navigation accessibility as key usability factor | Persona changes should be 1-click from dashboard |
| Unconfigurable polling that ignores user's presence (still polling on a hidden tab) | Burns quota and battery | Pause market/news refresh when tab hidden via `document.visibilityState` |

---

## Feature Dependencies

```
Wizard → creates custom persona (cp_*) via v1.1 POST /personas
      └→ riskTolerance determines DEPLOY_TEMPLATE

Dashboard → reads persona via v1.1 resolvePersona(id)
         ├→ defense-report endpoint (v1.0 stress engine)
         ├→ Monte Carlo endpoint (new, reads persona.capital + deployConfig)
         └→ News signals endpoint (new, reads persona.holdings)

Monte Carlo → historical vol from market data cache (v1.0)
           └→ drift/vol fallback constants if fetch fails

News signals → NewsAPI.org per-ticker queries
            └→ cached with 30-60 min TTL (quota pressure)
```

---

## MVP Recommendation for v2.0

Cut line driven by PROJECT.md active requirements and research evidence.

### Must ship (table stakes)

1. Wizard with 6-8 questions → custom persona creation
2. Monte Carlo endpoint with P10/P50/P90 at 4 horizons (1/5/10/20y)
3. News signals endpoint with bullish/neutral/bearish per holding, cached aggressively
4. React + Vite dashboard with hero (persona, stress, donut) + tab sections (Forecast, News, Portfolio, Settings)
5. Wizard → Persona → Report → MC → News integrated flow

### Should ship (high-leverage differentiators)

- Conditional wizard branching (age-based)
- localStorage wizard persistence
- Interactive MC chart tooltips + success-rate headline
- Loughran-McDonald lexicon for news sentiment
- Finance-specific signal types (overheated, undervalued, breakout, breakdown)
- Natural-language dashboard summary

### Defer explicitly (communicate to users)

- Per-persona custom holdings (still deferred from v1.1)
- Multiple goals per persona
- Real-time news streaming
- Cholesky-decomposition per-asset Monte Carlo
- Inflation-adjusted MC toggle
- Compare-personas overlay

### Do not build

- SEC/FINRA-regulated language ("we recommend", "buy this stock")
- Dark-pattern alerts (blinking, urgency framing)
- Per-request NewsAPI fetches (quota suicide)
- Auto-trading, brokerage integration, payment flows
- 20+ question psychometric RTQ
- SSN / identity verification

---

## Summary Table

| Feature | Category | Classification | Complexity | Dependency |
|---------|----------|----------------|------------|------------|
| Multi-step nav + progress indicator | Wizard | Table stakes | Simple | — |
| Per-step Zod validation | Wizard | Table stakes | Simple | v1.0 validation pattern |
| Age / capital / horizon / downturn / goal Qs | Wizard | Table stakes | Simple | Persona schema |
| Score → conservative/moderate/aggressive | Wizard | Table stakes | Simple | DEPLOY_TEMPLATES |
| Results preview + commit | Wizard | Table stakes | Simple | v1.1 POST /personas |
| Conditional branching by age | Wizard | Differentiator | Moderate | — |
| localStorage resume | Wizard | Differentiator | Simple | Browser |
| Plain-language tooltips | Wizard | Differentiator | Simple | — |
| Income / experience questions | Wizard | Differentiator | Simple | Scoring weights |
| Custom holdings per persona | Wizard | Defer | Hard | v2.1+ |
| 20+ question psychometric | Wizard | Anti-feature | — | — |
| SSN / KYC collection | Wizard | Anti-feature | — | — |
| "Recommended allocation" language | Wizard | Anti-feature | — | — |
| P10/P50/P90 bands | MC | Table stakes | Moderate | Recharts |
| 1/5/10/20y horizons | MC | Table stakes | Simple | — |
| Historical vol from market data | MC | Table stakes | Moderate | Market data cache |
| Disclaimer copy | MC | Table stakes | Simple | — |
| Seeded PRNG | MC | Table stakes | Simple | — |
| Hover tooltip + success rate | MC | Differentiator | Simple | Recharts |
| Per-tier lines overlay | MC | Differentiator | Moderate | Multiple MC runs |
| Inflation-adjusted toggle | MC | Differentiator | Moderate | CPI drift |
| Cholesky per-asset MC | MC | Defer | Hard | Correlation matrix |
| Contributions/withdrawals | MC | Defer | Moderate | Schema change |
| Single deterministic line | MC | Anti-feature | — | — |
| "You will have $X" framing | MC | Anti-feature | — | — |
| NewsAPI everything per-ticker | News | Table stakes | Simple | NEWSAPI_KEY |
| Bullish/neutral/bearish labels | News | Table stakes | Simple | — |
| Top 3-5 headlines per ticker | News | Table stakes | Simple | NewsAPI |
| Scheduled refresh + cache | News | Table stakes | Moderate | Cache pattern from v1.0 |
| Graceful fallback on quota | News | Table stakes | Simple | Error handling pattern |
| Loughran-McDonald lexicon | News | Differentiator | Moderate | Port word lists |
| Multiple signal types | News | Differentiator | Moderate | Keyword buckets |
| Signal history trend | News | Differentiator | Moderate | JSON persistence |
| Real-time news signals | News | Defer | Hard | Paid NewsAPI tier |
| ML sentiment (FinBERT) | News | Defer | Hard | Python/ML infra |
| "Buy TSLA" recommendations | News | Anti-feature | — | — |
| Auto-trade buttons | News | Anti-feature | — | — |
| Per-request NewsAPI calls | News | Anti-feature | — | — |
| Persona selector always visible | Dashboard | Table stakes | Simple | v1.1 combined list |
| Stress KPI above fold | Dashboard | Table stakes | Simple | Defense report |
| Allocation donut | Dashboard | Table stakes | Simple | Recharts |
| Holdings table | Dashboard | Table stakes | Simple | Portfolio store |
| Last-updated timestamps | Dashboard | Table stakes | Simple | v1.0 freshness fields |
| Error boundaries + fallback | Dashboard | Table stakes | Simple | React + typed errors |
| Tabs with hero always visible | Dashboard | Differentiator | Moderate | Router |
| NL headline summary | Dashboard | Differentiator | Moderate | Templates |
| Hot-reload persona switch | Dashboard | Differentiator | Moderate | React state |
| Quick-compare two personas | Dashboard | Differentiator | Hard | Dual-data endpoint |
| Mobile app | Dashboard | Defer | Hard | — |
| WebSocket streaming | Dashboard | Defer | — | Out per PROJECT.md |
| Blinking alerts / urgency UX | Dashboard | Anti-feature | — | — |
| Ads / upsell placements | Dashboard | Anti-feature | — | — |
| Generic market movers feed | Dashboard | Anti-feature | — | — |

---

## Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Wizard table stakes | HIGH | Multiple converging sources (Vanguard, Ally, Edward Jones, Revolut, Betterment, Wealthfront); industry consensus on 6-13 questions |
| Wizard differentiators / anti-features | MEDIUM-HIGH | Multi-step form UX research (LogRocket, Smashing, Clarity) and dark-pattern research (Finance Watch, Zerodha) |
| Monte Carlo methodology | HIGH | GBM + Cholesky is textbook; Fidelity/T. Rowe/Boldin confirm industry practice |
| Monte Carlo UX (P10/50/90 display) | MEDIUM-HIGH | Portfolio Visualizer, Boldin confirm; specific Recharts implementation unverified |
| News signal approach | MEDIUM | Loughran-McDonald is gold-standard lexicon; sentiment predictive power flagged as modest in literature |
| NewsAPI.org free tier constraints | HIGH | Direct from NewsAPI.org docs and pricing page — 100/day, 24h delay, dev-only |
| Dashboard layout patterns | MEDIUM-HIGH | Multiple 2026 fintech UX sources; hybrid tabs+hero is clear consensus |
| Dashboard anti-patterns | HIGH | Finance Watch, Zerodha, alert-fatigue research converge |

---

## Sources

### Wizard / Risk Tolerance
- [Vanguard Investor Questionnaire](https://investor.vanguard.com/tools-calculators/investor-questionnaire) — HIGH confidence, official
- [Edward Jones Risk Tolerance Questionnaire PDF](https://www.edwardjones.com/sites/default/files/acquiadam/2021-02/risk-tolerance-questionnaire.pdf) — HIGH confidence, official
- [Revolut Robo-Advisor Suitability Questionnaire](https://help.revolut.com/en-FR/help/wealth/robo-advisor/getting-started-with-robo-advisor/suitability-questionnaire/) — MEDIUM confidence
- [Betterment Digital Onboarding Guide](https://www.betterment.com/hubfs/PDFs/b4a/Gated%20Content/Betterment%20Advisor%20Solutions%20-%20Digital%20onboarding%20-%20An%20advisors%20guide%20to%20nailing%20the%20first%20impression.pdf) — HIGH confidence, official
- [Wealthfront Personalized UX Case Study (Appcues)](https://goodux.appcues.com/blog/wealthfront-personalized-ux-copy) — MEDIUM confidence
- [Multi-Step Form Best Practices (Smashing Magazine)](https://www.smashingmagazine.com/2024/12/creating-effective-multistep-form-better-user-experience/) — HIGH confidence
- [React Hook Form + Zod Multi-Step (LogRocket)](https://blog.logrocket.com/building-reusable-multi-step-form-react-hook-form-zod/) — MEDIUM-HIGH confidence
- [SoFi Risk Tolerance Guide](https://www.sofi.com/learn/content/what-is-your-risk-tolerance/) — MEDIUM confidence
- [Merrill Lynch Risk Tolerance Quiz](https://www.ml.com/articles/risk-tolerance-quiz.html) — MEDIUM confidence

### Monte Carlo
- [T. Rowe Price on Monte Carlo for Retirement](https://www.troweprice.com/personal-investing/resources/insights/how-monte-carlo-analysis-could-improve-your-retirement-plan.html) — HIGH confidence, official
- [Fidelity Retirement Calculator Methodology PDF](https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/retirement/Retirement%20Income%20Calculator%20Methodology.pdf) — HIGH confidence, official
- [Boldin's Monte Carlo Simulation](https://help.boldin.com/en/articles/5805671-boldin-s-monte-carlo-simulation) — MEDIUM confidence
- [Portfolio Visualizer Monte Carlo](https://www.portfoliovisualizer.com/monte-carlo-simulation) — MEDIUM confidence
- [DNV: P10, P50, P90 Terminology Explained](https://www.dnv.com/article/terminology-explained-p10-p50-and-p90-202611/) — HIGH confidence
- [Monte Carlo Portfolio Simulation with GBM (Medium)](https://medium.com/analytics-vidhya/building-a-monte-carlo-method-stock-price-simulator-with-geometric-brownian-motion-and-bootstrap-e346ff464894) — MEDIUM confidence
- [MathWorks portsim (Cholesky for correlated returns)](https://www.mathworks.com/help/finance/portsim.html) — HIGH confidence
- [Recharts Documentation](https://recharts.org/) — HIGH confidence, official

### News / Signals
- [NewsAPI.org Endpoints Documentation](https://newsapi.org/docs/endpoints) — HIGH confidence, official
- [NewsAPI.org Pricing (free tier limits)](https://newsapi.org/pricing) — HIGH confidence, official
- [Loughran-McDonald Master Dictionary (Notre Dame)](https://sraf.nd.edu/loughranmcdonald-master-dictionary/) — HIGH confidence, official
- [Seeking Alpha Quant Ratings FAQ](https://help.seekingalpha.com/premium/quant-ratings-and-factor-grades-faq) — HIGH confidence, official
- [Rule-Based Stock Trading with Sentiment Analysis (MDPI)](https://www.mdpi.com/2079-9292/14/4/773) — MEDIUM confidence, peer-reviewed
- [News Sentiment and Stock Market Dynamics (MDPI)](https://www.mdpi.com/1911-8074/18/8/412) — MEDIUM confidence, peer-reviewed
- [Finnhub News Sentiment API docs](https://finnhub.io/docs/api/news-sentiment) — reference for alt source
- [Comparative: Finlight vs NewsAPI.org](https://medium.com/@kbartsch/comparing-news-api-services-finlight-me-vs-newsapi-org-5b6d420d24a8) — MEDIUM confidence

### Dashboard / UX
- [Fintech UX Best Practices for 2026](https://www.wildnetedge.com/blogs/fintech-ux-design-best-practices-for-financial-dashboards) — MEDIUM confidence
- [Merge.rocks Fintech Dashboard Design](https://merge.rocks/blog/fintech-dashboard-design-or-how-to-make-data-look-pretty) — MEDIUM confidence
- [Telerik: Build a Financial Dashboard with React](https://www.telerik.com/blogs/lets-build-a-financial-dashboard-with-react) — MEDIUM-HIGH confidence
- [Tremor — React Components for Dashboards](https://www.tremor.so/) — HIGH confidence, official
- [Dark Patterns in Finance Apps (Zerodha)](https://zerodha.com/z-connect/subtext/dark-patterns-in-finance-apps) — HIGH confidence
- [Dark Patterns Explained (Finance Watch)](https://www.finance-watch.org/blog/dark-patterns-explained-how-to-spot-and-avoid-deceptive-ux/) — HIGH confidence
- [Dark Patterns in Banking UX (UXDA)](https://www.theuxda.com/blog/dark-patterns-in-digital-banking-compromise-financial-brands) — MEDIUM-HIGH confidence
- [Dashboard Alerts & Signal Overload (Black Label)](https://blacklabel.net/blog/business-insights/dashboard-alerts-catch-key-trading-signals-quickly/) — MEDIUM confidence

---

*Research conducted 2026-04-18 in support of v2.0 Smart Advisor milestone REQUIREMENTS.md scope.*
