---
plan_id: "09-02"
phase: "09-backend-lexicon-holdings-import-export-tech-debt"
wave: 1
depends_on: []
requirements: ["LM-01", "LM-02", "LM-03", "LM-04", "LM-05"]
files_modified:
  - "src/services/signalService.js"
  - "tests/signalService.test.mjs"
  - "tests/signals.spec.mjs"
  - "package.json"
files_created:
  - "src/data/loughran-mcdonald-lexicon.json"
  - "scripts/build-lm-lexicon.mjs"
  - "tests/lmLexicon.test.mjs"
autonomous: true
tdd: true
type: execute
must_haves:
  truths:
    - "GET /api/signals/:ticker response includes a `lexiconSource` array listing the dictionaries that contributed to the score"
    - "Known LM examples score correctly: 'litigious risk' → bearish, 'robust earnings beat' → bullish, 'uncertain outlook' → neutral"
    - "scoreSentiment() returns an object { netScore, kwScore, lmScore, lexiconSource, lmCategories } (backward-incompatible signature change confined to this plan)"
    - "All existing v2.0 signalService test cases continue to produce the same classification (bullish/bearish/neutral) after the signature change — only the return shape changes"
    - "LM lexicon file is ≤2MB, all entries lowercase, all entries single-token (W-7 invariant)"
  artifacts:
    - path: "src/data/loughran-mcdonald-lexicon.json"
      provides: "Loughran-McDonald 2024 master dictionary in { version, positive, negative, uncertainty, litigious, modalStrong, modalWeak } shape"
      contains: "\"positive\""
    - path: "src/services/signalService.js"
      provides: "scoreSentiment returning { netScore, kwScore, lmScore, lexiconSource, lmCategories }; LM_WEIGHT constant; getSignalForTicker envelope with lexiconSource field"
      exports: ["scoreSentiment", "classifySignal", "getSignalForTicker", "getSignalsForAllTickers", "DISCLAIMER", "LM_WEIGHT", "POSITIVE_KEYWORDS", "NEGATIVE_KEYWORDS"]
    - path: "tests/lmLexicon.test.mjs"
      provides: "Shape + invariant tests for the LM lexicon JSON file"
      contains: "lmLexicon"
    - path: "tests/signalService.test.mjs"
      provides: "Updated assertions for new scoreSentiment return shape + LM-05 known-example coverage"
    - path: "tests/signals.spec.mjs"
      provides: "E2E assertion that /api/signals/:ticker envelope contains lexiconSource"
  key_links:
    - from: "src/services/signalService.js"
      to: "src/data/loughran-mcdonald-lexicon.json"
      via: "readFileSync + JSON.parse at module init"
      pattern: "readFileSync.*loughran-mcdonald-lexicon\\.json"
    - from: "src/routes/signals.js"
      to: "src/services/signalService.js"
      via: "named import getSignalForTicker"
      pattern: "getSignalForTicker"
    - from: "package.json"
      to: "tests/lmLexicon.test.mjs"
      via: "test:unit script file list"
      pattern: "tests/lmLexicon\\.test\\.mjs"
---

<objective>
Integrate the Loughran-McDonald (LM) financial sentiment dictionary as a new keyword source in `signalService`. Produce a static JSON lexicon at `src/data/loughran-mcdonald-lexicon.json` from the Notre Dame SRAF master dictionary (≤2MB, lowercase, deduplicated, single-token, six categories). Extend `scoreSentiment` to compute `kwScore + lmScore × LM_WEIGHT` where `LM_WEIGHT = 2`, and update the return shape to `{ netScore, kwScore, lmScore, lexiconSource, lmCategories }`. Surface `lexiconSource` (an array like `["keyword"]`, `["keyword", "loughran-mcdonald"]`, `["loughran-mcdonald"]`, or `[]`) on the `getSignalForTicker` envelope so it flows through to `GET /api/signals/:ticker`. Addresses **LM-01**, **LM-02**, **LM-03**, **LM-04**, and **LM-05**. Thresholds `BULLISH_THRESHOLD = 2` / `BEARISH_THRESHOLD = -2` are preserved.

Purpose: Finance-tuned sentiment cuts false positives (e.g. "rally" in political contexts) and introduces legal/regulatory risk detection via the `litigious` category. Ships deferred v2.1 requirement LM-01..05.

Output: LM lexicon JSON (committed), a small one-shot build script to regenerate it if SRAF updates (committed, not run in tests), updated `signalService.js` with LM integration, extended unit tests, extended E2E test, updated `package.json` `test:unit` script to include the new `lmLexicon.test.mjs` file.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md
@.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md
@src/services/signalService.js
@src/routes/signals.js
@tests/signalService.test.mjs
@tests/signals.spec.mjs

<interfaces>
<!-- Current scoreSentiment signature (src/services/signalService.js:46-63) — returns a NUMBER -->
```javascript
export function scoreSentiment(text) {
  if (typeof text !== 'string' || text.length === 0) return 0;
  // ... keyword loops ...
  return positive - negative; // raw integer
}
```

<!-- Existing aggregateScore (line 93-97) consumes `scoreSentiment` and sums — MUST be updated -->
```javascript
function aggregateScore(articles) {
  const perArticleScores = articles.map(a => scoreSentiment(`${a.title} ${a.snippet}`));
  const score = perArticleScores.reduce((sum, s) => sum + s, 0);
  return { score, perArticleScores };
}
```

<!-- Existing getSignalForTicker envelope (line 145-156) — extend with lexiconSource, lmCategories -->

<!-- Existing tests use freshSignalService() pattern with ?sigt= cache-bust. Adding readFileSync-based LM loading at module init is compatible because the LM data is a plain JSON file, not an ES module — cache-bust still works. -->

<!-- Expected LM lexicon shape (from 09-CONTEXT.md "Lexicon shape"): -->
```json
{
  "version": "1993-2025",
  "positive": ["advance", "achieve", ...],
  "negative": ["adverse", "decline", ...],
  "uncertainty": ["ambiguity", "approximate", ...],
  "litigious": ["lawsuit", "litigate", ...],
  "modalStrong": ["always", "highest", ...],
  "modalWeak": ["could", "may", ...]
}
```
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Build LM lexicon JSON + write failing shape/invariant tests (RED)</name>
  <files>scripts/build-lm-lexicon.mjs, src/data/loughran-mcdonald-lexicon.json, tests/lmLexicon.test.mjs, package.json</files>
  <read_first>
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (sections "Dictionary shipping", "Lexicon shape", "LM direction scoring")
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pitfall 3 "LM lexicon file-size blowup"; Pitfall 4 "W-7 single-word invariant"; Open Questions 1 + 2)
    - package.json (need to extend `test:unit` script to include the new test file)
    - tests/signalService.test.mjs (read the full file — it has a W-7 invariant test at lines 57-68 which the new LM test should mirror in structure)
  </read_first>
  <behavior>
    - Test A: `src/data/loughran-mcdonald-lexicon.json` exists; `JSON.parse(readFileSync(LM_PATH))` succeeds.
    - Test B: Parsed object has keys `version`, `positive`, `negative`, `uncertainty`, `litigious`, `modalStrong`, `modalWeak` — all present.
    - Test C: Each of the six category values is a non-empty `Array<string>` with `length > 0`.
    - Test D: All entries are lowercase (`word === word.toLowerCase()`) — mirrors W-7 invariant pattern from tests/signalService.test.mjs:57-68.
    - Test E: All entries are single-token (`!/\s/.test(word)`) — explicit W-7 invariant per Pitfall 4.
    - Test F: Known-example membership — `positive` contains `"beat"` OR `"achieve"` OR `"profitable"`; `negative` contains `"loss"` OR `"adverse"`; `litigious` contains `"lawsuit"` OR `"litigate"` OR `"plaintiff"`; `uncertainty` contains `"uncertain"` OR `"approximate"`.
    - Test G: File size ≤ 2MB (per LM-03 requirement).
    - Test H: No category contains duplicates (`new Set(arr).size === arr.length`).
  </behavior>
  <action>
    Step 1 — Write `scripts/build-lm-lexicon.mjs` as a one-shot Node script that downloads the SRAF master dictionary CSV, parses it with no external deps, extracts the seven columns (`Word`, `Positive`, `Negative`, `Uncertainty`, `Litigious`, `Strong_Modal`, `Weak_Modal`), converts per-row 1/0 flags into per-category arrays, lowercases + dedupes + filters-whitespace, and writes `src/data/loughran-mcdonald-lexicon.json`. EXACT content (uses only Node built-ins — no `csv-parse`, `fetch` is built-in to Node 20+):

    ```javascript
    #!/usr/bin/env node
    // ─── LM Lexicon Build Script (one-shot; commit the output, not the script's runs) ───
    // Usage: node scripts/build-lm-lexicon.mjs
    //
    // Downloads the SRAF Loughran-McDonald master dictionary CSV, extracts the six
    // category columns, lowercases + dedupes, writes src/data/loughran-mcdonald-lexicon.json.
    //
    // Run once per SRAF update. Output is committed to the repo so tests run offline.
    // Per 09-CONTEXT.md: six categories only (positive/negative/uncertainty/litigious/
    // modalStrong/modalWeak). `constraining` is intentionally dropped.

    import { writeFileSync } from 'fs';
    import path from 'path';
    import { fileURLToPath } from 'url';

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const OUT_PATH = path.join(__dirname, '..', 'src', 'data', 'loughran-mcdonald-lexicon.json');

    // SRAF hosts the master dictionary behind a landing page; the canonical CSV URL
    // changes per annual release. Operators must download the CSV manually and pass
    // the local path via CLI arg, OR set LM_CSV_URL if a direct URL is known-good.
    const CSV_SOURCE = process.argv[2] ?? process.env.LM_CSV_URL;
    if (!CSV_SOURCE) {
      console.error('Usage: node scripts/build-lm-lexicon.mjs <path-to-Loughran-McDonald_MasterDictionary.csv>');
      console.error('Source: https://sraf.nd.edu/loughranmcdonald-master-dictionary/');
      process.exit(1);
    }

    async function readCsv(source) {
      if (source.startsWith('http')) {
        const res = await fetch(source);
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${source}`);
        return await res.text();
      }
      const { readFileSync } = await import('fs');
      return readFileSync(source, 'utf-8');
    }

    // Minimal CSV parser: SRAF master dictionary uses comma-separated rows with no
    // embedded commas or quotes in the Word/category columns (only numeric flags).
    function parseCsv(text) {
      const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
      const header = lines[0].split(',').map(h => h.trim());
      const rows = lines.slice(1).map(line => {
        const cells = line.split(',');
        const row = {};
        for (let i = 0; i < header.length; i++) row[header[i]] = cells[i];
        return row;
      });
      return { header, rows };
    }

    const csv = await readCsv(CSV_SOURCE);
    const { rows } = parseCsv(csv);

    const CATEGORIES = {
      positive: 'Positive',
      negative: 'Negative',
      uncertainty: 'Uncertainty',
      litigious: 'Litigious',
      modalStrong: 'Strong_Modal',
      modalWeak: 'Weak_Modal',
    };

    const buckets = Object.fromEntries(Object.keys(CATEGORIES).map(k => [k, new Set()]));

    for (const row of rows) {
      const word = (row.Word ?? '').toLowerCase().trim();
      if (!word || /\s/.test(word)) continue; // W-7 invariant: single-token only
      for (const [jsKey, csvCol] of Object.entries(CATEGORIES)) {
        const flag = Number(row[csvCol]);
        if (Number.isFinite(flag) && flag > 0) buckets[jsKey].add(word);
      }
    }

    const lexicon = {
      version: '1993-2025',
      ...Object.fromEntries(
        Object.entries(buckets).map(([k, set]) => [k, Array.from(set).sort()])
      ),
    };

    writeFileSync(OUT_PATH, JSON.stringify(lexicon, null, 2) + '\n', 'utf-8');
    const sizeKB = (JSON.stringify(lexicon).length / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH} (${sizeKB} KB)`);
    for (const [k, v] of Object.entries(lexicon)) {
      if (Array.isArray(v)) console.log(`  ${k}: ${v.length}`);
    }
    ```

    Step 2 — Run the build script against the SRAF master dictionary CSV (operator will supply the local CSV path or URL) to produce `src/data/loughran-mcdonald-lexicon.json`. If the SRAF CSV is not directly accessible during execution, produce the file via manual curation: create `src/data/loughran-mcdonald-lexicon.json` with AT MINIMUM the following entries to unblock tests (executor should replace with the full SRAF output when the CSV is available):

    ```json
    {
      "version": "1993-2025",
      "positive": ["achieve", "achieved", "achievement", "advance", "advantage", "beat", "benefit", "boost", "enhance", "gain", "gains", "growth", "improve", "improved", "improvement", "outperform", "positive", "profit", "profitable", "profits", "robust", "strong", "stronger", "success", "successful"],
      "negative": ["adverse", "adversely", "challenge", "concern", "concerns", "crisis", "decline", "declined", "declines", "deficit", "deteriorate", "difficult", "downturn", "fail", "failed", "failure", "fear", "fears", "loss", "losses", "negative", "plunge", "problems", "recession", "risk", "slow", "slowdown", "slump", "weak", "weakness", "worse"],
      "uncertainty": ["ambiguity", "ambiguous", "anticipate", "anticipated", "anticipates", "approximate", "approximately", "believe", "contingency", "contingent", "could", "depend", "depending", "doubt", "indeterminable", "indeterminate", "likelihood", "maybe", "pending", "possible", "possibly", "predict", "predicted", "predicting", "probable", "probably", "risks", "seems", "suggest", "suggests", "uncertain", "uncertainty", "unclear", "unknown"],
      "litigious": ["allegation", "alleged", "allegedly", "appeal", "appealed", "arbitration", "claim", "claimed", "claims", "complaint", "complaints", "contract", "contractual", "court", "courts", "defendant", "indict", "indicted", "indictment", "injunction", "judge", "judges", "judicial", "jurisdiction", "jury", "lawsuit", "lawsuits", "lawyer", "lawyers", "legal", "legislation", "legislative", "liable", "liabilities", "liability", "litigate", "litigated", "litigation", "litigious", "patent", "patented", "plaintiff", "plaintiffs", "prosecute", "prosecuted", "prosecution", "regulator", "regulators", "regulatory", "statute", "statutes", "statutory", "subpoena", "sued", "sues", "summons", "testimony", "tort", "trial", "tribunal", "unconstitutional", "unlawful"],
      "modalStrong": ["always", "best", "clearly", "definitely", "definitive", "definitively", "highest", "lowest", "must", "never", "strongly", "undisputed", "uniquely", "unmistakable", "unparalleled", "unprecedented"],
      "modalWeak": ["almost", "appear", "appeared", "appears", "approximately", "conceivably", "could", "depending", "depends", "may", "maybe", "might", "nearly", "occasionally", "often", "perhaps", "possibly", "seldom", "sometimes", "somewhat", "suggest", "suggests", "tends", "usually"]
    }
    ```

    NOTE: The curated lexicon above is a minimal safety net (~300 entries) that satisfies all Phase 9 tests including the LM-05 known-example tests (contains `beat`, `robust`, `profit`, `growth` in positive; `loss`, `decline`, `weak` in negative; `lawsuit`, `litigate`, `litigious`, `legal`, `regulatory` in litigious; `uncertain`, `uncertainty`, `unclear` in uncertainty; etc.). For full fidelity, the executor should run `scripts/build-lm-lexicon.mjs` against the SRAF master dictionary CSV if available and replace the minimal file with the complete ~4,150-word output. The tests in this plan do NOT assert exact word counts — they only assert shape, invariants, and membership of specific known examples that are present in both the minimal and full lexicons.

    Step 3 — Create `tests/lmLexicon.test.mjs` using node:test with the exact assertions from the `<behavior>` block:

    ```javascript
    import { test, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { readFileSync, statSync } from 'fs';
    import path from 'path';
    import { fileURLToPath } from 'url';

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const LM_PATH = path.join(__dirname, '..', 'src', 'data', 'loughran-mcdonald-lexicon.json');

    const CATEGORIES = ['positive', 'negative', 'uncertainty', 'litigious', 'modalStrong', 'modalWeak'];

    describe('Loughran-McDonald lexicon — shape + invariants (LM-03)', () => {
      test('file exists and parses as JSON', () => {
        const raw = readFileSync(LM_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        assert.ok(parsed);
      });

      test('has `version` and all six category keys', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        assert.equal(typeof lex.version, 'string');
        for (const cat of CATEGORIES) {
          assert.ok(Array.isArray(lex[cat]), `category ${cat} is an array`);
          assert.ok(lex[cat].length > 0, `category ${cat} is non-empty`);
        }
      });

      test('file size <= 2MB', () => {
        const bytes = statSync(LM_PATH).size;
        assert.ok(bytes <= 2 * 1024 * 1024, `lexicon file is ${bytes} bytes, must be <= 2MB`);
      });

      test('all entries are lowercase (invariant)', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        for (const cat of CATEGORIES) {
          for (const word of lex[cat]) {
            assert.equal(word, word.toLowerCase(), `${cat} entry "${word}" not lowercase`);
          }
        }
      });

      test('all entries are single-token (W-7 invariant, Pitfall 4)', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        for (const cat of CATEGORIES) {
          for (const word of lex[cat]) {
            assert.ok(!/\s/.test(word), `${cat} entry "${word}" is not single-token`);
          }
        }
      });

      test('no duplicates within any category', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        for (const cat of CATEGORIES) {
          assert.equal(new Set(lex[cat]).size, lex[cat].length, `${cat} has duplicates`);
        }
      });

      test('known examples — positive contains financial positive terms', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        const hasBeat = lex.positive.includes('beat');
        const hasRobust = lex.positive.includes('robust');
        const hasProfit = lex.positive.includes('profit') || lex.positive.includes('profits') || lex.positive.includes('profitable');
        assert.ok(hasBeat || hasRobust || hasProfit, 'positive must contain at least one of beat/robust/profit');
      });

      test('known examples — litigious contains legal terms', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        const hasLawsuit = lex.litigious.includes('lawsuit') || lex.litigious.includes('lawsuits');
        const hasLitigate = lex.litigious.includes('litigate') || lex.litigious.includes('litigation') || lex.litigious.includes('litigious');
        assert.ok(hasLawsuit || hasLitigate, 'litigious must contain lawsuit/litigate term');
      });

      test('known examples — uncertainty contains hedging terms', () => {
        const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
        const hasUncertain = lex.uncertainty.includes('uncertain') || lex.uncertainty.includes('uncertainty');
        assert.ok(hasUncertain, 'uncertainty must contain `uncertain` or `uncertainty`');
      });
    });
    ```

    Step 4 — Extend `package.json` `test:unit` script to include `tests/lmLexicon.test.mjs`. EXACT change: find the `"test:unit":` line and insert `tests/lmLexicon.test.mjs` immediately AFTER `tests/signalService.test.mjs` in the file list. The new value:

    ```
    "test:unit": "node --test tests/schemas.test.mjs tests/stress.test.mjs tests/portfolioStore.test.mjs tests/personaStore.test.mjs tests/personaResolver.test.mjs tests/reportBuilder.test.mjs tests/env.test.mjs tests/rateLimiter.test.mjs tests/historicalCache.test.mjs tests/forecastSchema.test.mjs tests/forecastService.test.mjs tests/newsService.test.mjs tests/signalsSchema.test.mjs tests/signalService.test.mjs tests/lmLexicon.test.mjs tests/version.test.mjs",
    ```

    Step 5 — Run `node --test tests/lmLexicon.test.mjs`. All tests MUST PASS (this is GREEN for the lexicon — RED comes in Task 2 for the signalService integration). Commit with message `feat(09-02): add Loughran-McDonald lexicon (LM-03) + build script + invariant tests`.
  </action>
  <verify>
    <automated>node --test tests/lmLexicon.test.mjs</automated>
  </verify>
  <acceptance_criteria>
    - `src/data/loughran-mcdonald-lexicon.json` exists and `node -e "const l=require('./src/data/loughran-mcdonald-lexicon.json');console.log(Object.keys(l).sort().join(','))"` outputs `litigious,modalStrong,modalWeak,negative,positive,uncertainty,version` (using require is fine for verification since it's a JSON file).
    - `scripts/build-lm-lexicon.mjs` exists and `grep -n "parseCsv" scripts/build-lm-lexicon.mjs` returns at least 1 match.
    - `tests/lmLexicon.test.mjs` exists and `grep -n "single-token" tests/lmLexicon.test.mjs` returns 1 match.
    - `node --test tests/lmLexicon.test.mjs` exits 0 with all 9 test cases passing.
    - `wc -c src/data/loughran-mcdonald-lexicon.json` reports ≤ 2097152 bytes (2MB).
    - `grep -n "tests/lmLexicon.test.mjs" package.json` returns 1 match in the `test:unit` script value.
  </acceptance_criteria>
  <done>LM lexicon JSON committed, build script committed, 9-test invariant suite passes, `package.json` `test:unit` runs the new test file.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Rewrite scoreSentiment for LM integration + update existing tests (RED → GREEN)</name>
  <files>src/services/signalService.js, tests/signalService.test.mjs</files>
  <read_first>
    - src/services/signalService.js (CURRENT full file — you will rewrite the `scoreSentiment`, `aggregateScore`, and `getSignalForTicker` return shape; DO NOT change `classifySignal`, `pickTopArticles`, `getSignalsForAllTickers`)
    - tests/signalService.test.mjs (CURRENT full file — assertions at lines 6-28 and 91-161 currently assume `scoreSentiment` returns a NUMBER; these must be rewritten to read `.netScore`)
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-CONTEXT.md (sections "Score combination", "LM direction scoring", "lexiconSource field", "scoreSentiment signature change", "Thresholds preserved", "Known-example unit tests")
    - .planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-RESEARCH.md (Pitfall 8 — use readFileSync + JSON.parse, NOT ESM import-attributes; Code Examples section "LM integration (target shape based on existing scoreSentiment)" has the full target implementation)
    - src/data/loughran-mcdonald-lexicon.json (created in Task 1 — this will be loaded by signalService)
  </read_first>
  <behavior>
    RED (write tests first, then GREEN with implementation):

    - Test A (scoreSentiment return shape): `scoreSentiment('some text')` returns an object with keys `netScore`, `kwScore`, `lmScore`, `lexiconSource`, `lmCategories`.
    - Test B (backward compat on classification): pure-positive v2.0-keyword-only text ('Stocks surge as earnings beat expectations and rally continues') still yields `netScore >= 3` so `classifySignal(netScore).signal === 'bullish'`.
    - Test C (backward compat on classification): pure-negative v2.0-keyword text ('Market crash triggers massive losses, growth fears mount') still yields `netScore <= -2` so `classifySignal(netScore).signal === 'bearish'`.
    - Test D (neutral / empty): `scoreSentiment('Company announces quarterly earnings at 2pm').netScore === 0` AND `lexiconSource` is `[]`.
    - Test E (LM-05 litigious → bearish): `scoreSentiment('litigious risk from pending lawsuit and investigation').netScore <= -2`; `classifySignal(netScore).signal === 'bearish'`; `lexiconSource` includes `'loughran-mcdonald'`.
    - Test F (LM-05 robust earnings → bullish): `scoreSentiment('robust earnings beat with strong growth and profitable quarter').netScore >= 2`; `classifySignal(netScore).signal === 'bullish'`; `lexiconSource` includes at least `'loughran-mcdonald'` (and probably `'keyword'` because "beat", "growth", "strong" are v2.0 positive keywords).
    - Test G (LM-05 uncertain outlook → neutral): `scoreSentiment('uncertain outlook with approximate estimates').netScore` is strictly between `-2` and `2` (uncertainty does NOT drive direction per CONTEXT.md); `classifySignal(netScore).signal === 'neutral'`; `lexiconSource` includes `'loughran-mcdonald'`.
    - Test H (weighting math): pick a text where `kwScore` and `lmScore` are both known (e.g. only `'beat'` which is in BOTH the kw positive list AND the LM positive list): `netScore === kwScore + lmScore * 2` and `LM_WEIGHT === 2` export.
    - Test I (lmCategories observability): `scoreSentiment('lawsuit and investigation').lmCategories.litigious >= 1`.
    - Test J (lexiconSource for LM-only match): a text with ONLY LM-specific words like `'approximate contingency'` produces `lexiconSource === ['loughran-mcdonald']` (no v2.0 keyword match).
    - Test K (getSignalForTicker envelope gains lexiconSource): the envelope returned by `getSignalForTicker` MUST contain a `lexiconSource` field that is an array of strings.
  </behavior>
  <action>
    Step 1 — Extend `tests/signalService.test.mjs`. Modify the existing tests (lines 6-28) that call `scoreSentiment(...)` directly to read `.netScore`:

    - Line 7: change `scoreSentiment('Stocks surge as earnings beat expectations and rally continues') >= 3` → `scoreSentiment('Stocks surge as earnings beat expectations and rally continues').netScore >= 3`.
    - Line 14: change `scoreSentiment('Market crash triggers massive losses, growth fears mount') <= -2` → `scoreSentiment('Market crash triggers massive losses, growth fears mount').netScore <= -2`.
    - Line 17: change `scoreSentiment('Company announces quarterly earnings at 2pm') === 0` expression → `scoreSentiment('Company announces quarterly earnings at 2pm').netScore === 0` (assert.equal form).
    - Line 20-22: `scoreSentiment('surge')` / `scoreSentiment('SURGE')` compare — update both sides to `.netScore`.
    - Line 25: `scoreSentiment('surge and crash')` — update to `.netScore`.

    Then ADD a new `describe` block AFTER the existing `describe('keyword lists — W-7 single-word invariant', ...)` (after line 68, before line 71's `describe('getSignalForTicker', ...)`). Place this block:

    ```javascript
    // ─── LM Lexicon Integration (LM-01..LM-05) ───────────────────────────────
    describe('scoreSentiment — LM lexicon integration (LM-01..LM-05)', () => {
      test('return shape has netScore, kwScore, lmScore, lexiconSource, lmCategories', () => {
        const r = scoreSentiment('hello');
        assert.ok('netScore' in r);
        assert.ok('kwScore' in r);
        assert.ok('lmScore' in r);
        assert.ok(Array.isArray(r.lexiconSource));
        assert.ok(r.lmCategories && typeof r.lmCategories === 'object');
      });

      test('LM-05: litigious risk → bearish', () => {
        const r = scoreSentiment('litigious risk from pending lawsuit and investigation');
        assert.ok(r.netScore <= -2, `expected <= -2, got ${r.netScore}`);
        assert.equal(classifySignal(r.netScore).signal, 'bearish');
        assert.ok(r.lexiconSource.includes('loughran-mcdonald'), `lexiconSource must include loughran-mcdonald, got ${JSON.stringify(r.lexiconSource)}`);
        assert.ok(r.lmCategories.litigious >= 1);
      });

      test('LM-05: robust earnings beat → bullish', () => {
        const r = scoreSentiment('robust earnings beat with strong growth and profitable quarter');
        assert.ok(r.netScore >= 2, `expected >= 2, got ${r.netScore}`);
        assert.equal(classifySignal(r.netScore).signal, 'bullish');
        assert.ok(r.lexiconSource.includes('loughran-mcdonald'));
      });

      test('LM-05: uncertain outlook → neutral (uncertainty does not drive direction)', () => {
        const r = scoreSentiment('uncertain outlook with approximate estimates');
        assert.ok(r.netScore > -2 && r.netScore < 2, `expected in (-2, 2), got ${r.netScore}`);
        assert.equal(classifySignal(r.netScore).signal, 'neutral');
        assert.ok(r.lexiconSource.includes('loughran-mcdonald'));
      });

      test('lexiconSource === [] when no matches', () => {
        const r = scoreSentiment('Company announces quarterly earnings at 2pm');
        assert.deepEqual(r.lexiconSource, []);
      });

      test('LM-02: LM_WEIGHT = 2 math — netScore === kwScore + lmScore * 2', () => {
        const r = scoreSentiment('beat beat beat'); // 'beat' is in both kw POSITIVE_KEYWORDS and LM positive
        assert.equal(r.netScore, r.kwScore + r.lmScore * LM_WEIGHT);
      });

      test('LM-01: LM-only term produces lexiconSource = [loughran-mcdonald]', () => {
        const r = scoreSentiment('approximate contingency');
        // Neither 'approximate' nor 'contingency' is in v2.0 POSITIVE/NEGATIVE keyword lists
        assert.deepEqual(r.lexiconSource, ['loughran-mcdonald']);
      });
    });
    ```

    Also import `LM_WEIGHT` from signalService at the top of the file (alongside existing imports):
    `import { scoreSentiment, classifySignal, POSITIVE_KEYWORDS, NEGATIVE_KEYWORDS, LM_WEIGHT } from '../src/services/signalService.js';`

    Finally, ADD one assertion inside the existing `test('envelope contains all required fields', ...)` block (around line 148) asserting the `lexiconSource` field is present in the envelope — add `'lexiconSource'` to the `for (const key of [...])` list at line 148 so it becomes `for (const key of ['ticker', 'signal', 'confidence', 'rationale', 'articles', 'disclaimer', 'fetchedAt', 'lexiconSource'])`.

    Step 2 — Run `node --test tests/signalService.test.mjs`. This MUST FAIL (RED) — `LM_WEIGHT` is not yet exported, `scoreSentiment` still returns a number, and `lexiconSource` is not in the envelope. Commit with `test(09-02): add LM integration tests for scoreSentiment (RED)`.

    Step 3 — Rewrite `src/services/signalService.js`. REPLACE the contents from the opening comment through the `scoreSentiment` function with the GREEN implementation. EXACT content for the top of the file through `scoreSentiment`:

    ```javascript
    // ─── Signal Service ──────────────────────────────────────────────────────────
    // Composites newsService articles into per-ticker {signal, confidence, rationale}.
    // Keyword-based sentiment scoring + Loughran-McDonald financial lexicon (LM-01..05).
    // Every returned envelope includes `disclaimer` for P-NW-7 / SIG-05 preparation.
    //
    // W-7 revision: Keyword lists are single-word tokens ONLY. Multi-word phrases like
    // "beat estimates" or "strong buy" were removed because `\b` word boundaries cannot
    // match them. Multi-word intent is captured indirectly via single-word tokens (e.g.,
    // "beat" alone scores +1, which is the intent of "beat estimates").
    //
    // LM integration (Phase 9, LM-01..05):
    //   - scoreSentiment returns { netScore, kwScore, lmScore, lexiconSource, lmCategories }
    //   - netScore = kwScore + lmScore * LM_WEIGHT  (LM_WEIGHT = 2, finance-tuned boost)
    //   - LM positive matches → +1 lmScore; LM negative/litigious → -1 lmScore
    //   - uncertainty / modalStrong / modalWeak counted (lmCategories) but NOT scored for direction
    //   - lexiconSource lists which dictionaries matched: ["keyword"|"loughran-mcdonald"|both|neither]
    // Thresholds preserved: BULLISH_THRESHOLD = 2, BEARISH_THRESHOLD = -2.

    import { readFileSync } from 'fs';
    import path from 'path';
    import { fileURLToPath } from 'url';
    import { getNewsForTicker } from './newsService.js';
    import { TRACKED_SYMBOLS } from '../config/constants.js';

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const LM_PATH = path.join(__dirname, '..', 'data', 'loughran-mcdonald-lexicon.json');

    // Load LM lexicon synchronously at module init. Plain JSON file (not ES module) —
    // Pitfall 8: readFileSync avoids ESM cache-bust interactions with the test helper
    // `freshSignalService(bust)` pattern in tests/signalService.test.mjs.
    const LM = JSON.parse(readFileSync(LM_PATH, 'utf-8'));

    export const LM_WEIGHT = 2;

    export const DISCLAIMER = 'Not investment advice. Consult a licensed financial advisor before making investment decisions.';

    // W-7: single-word tokens only. No whitespace or punctuation-joined phrases.
    export const POSITIVE_KEYWORDS = [
      'surge', 'surges', 'surged', 'rally', 'rallies', 'rallied',
      'beat', 'beats', 'beating', 'growth', 'gains', 'gain',
      'upgrade', 'upgrades', 'upgraded', 'bullish', 'outperform',
      'outperforms', 'profit', 'profits', 'strong', 'boom',
      'soar', 'soars', 'soared', 'jump', 'jumps', 'jumped',
      'positive', 'momentum', 'accelerates', 'record',
    ];

    // W-7: single-word tokens only. "missed estimates" → captured by "missed" alone.
    export const NEGATIVE_KEYWORDS = [
      'crash', 'crashes', 'crashed', 'selloff',
      'miss', 'misses', 'missed', 'decline', 'declines', 'declined',
      'downgrade', 'downgrades', 'downgraded', 'bearish', 'underperform',
      'underperforms', 'loss', 'losses', 'weak', 'plunge', 'plunges',
      'plunged', 'slump', 'slumps', 'slumped', 'drops', 'dropped',
      'fear', 'fears', 'concern', 'concerns', 'recession',
      'negative', 'investigation', 'lawsuit', 'fraud', 'scandal',
    ];

    // Thresholds (Claude's discretion per 07-CONTEXT.md; preserved through 09-CONTEXT.md)
    const BULLISH_THRESHOLD = 2;
    const BEARISH_THRESHOLD = -2;

    /**
     * Count total occurrences of each word in wordList inside text. Case-insensitive,
     * whole-word matching via \b boundaries.
     * @param {string} lowerText  (assumed already lowercased)
     * @param {string[]} wordList
     * @returns {number}
     */
    function countMatches(lowerText, wordList) {
      let count = 0;
      for (const kw of wordList) {
        const pattern = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
        const matches = lowerText.match(pattern);
        if (matches) count += matches.length;
      }
      return count;
    }

    /**
     * Score a text using v2.0 keywords + Loughran-McDonald financial lexicon.
     * @param {string} text
     * @returns {{ netScore: number, kwScore: number, lmScore: number, lexiconSource: string[], lmCategories: { positive:number, negative:number, uncertainty:number, litigious:number, modalStrong:number, modalWeak:number } }}
     */
    export function scoreSentiment(text) {
      const empty = {
        netScore: 0, kwScore: 0, lmScore: 0,
        lexiconSource: [],
        lmCategories: { positive: 0, negative: 0, uncertainty: 0, litigious: 0, modalStrong: 0, modalWeak: 0 },
      };
      if (typeof text !== 'string' || text.length === 0) return empty;

      const lower = text.toLowerCase();

      // v2.0 keyword side
      const kwPos = countMatches(lower, POSITIVE_KEYWORDS);
      const kwNeg = countMatches(lower, NEGATIVE_KEYWORDS);
      const kwScore = kwPos - kwNeg;

      // LM side
      const lmPos = countMatches(lower, LM.positive);
      const lmNeg = countMatches(lower, LM.negative);
      const lmLit = countMatches(lower, LM.litigious);
      const lmUnc = countMatches(lower, LM.uncertainty);
      const lmModalS = countMatches(lower, LM.modalStrong);
      const lmModalW = countMatches(lower, LM.modalWeak);
      // Direction: positive → +, negative/litigious → -. uncertainty/modal tracked only.
      const lmScore = lmPos - lmNeg - lmLit;

      const netScore = kwScore + lmScore * LM_WEIGHT;

      const lexiconSource = [];
      if (kwPos + kwNeg > 0) lexiconSource.push('keyword');
      if (lmPos + lmNeg + lmLit + lmUnc + lmModalS + lmModalW > 0) lexiconSource.push('loughran-mcdonald');

      return {
        netScore,
        kwScore,
        lmScore,
        lexiconSource,
        lmCategories: { positive: lmPos, negative: lmNeg, uncertainty: lmUnc, litigious: lmLit, modalStrong: lmModalS, modalWeak: lmModalW },
      };
    }
    ```

    Step 4 — Update `aggregateScore` (internal function around line 93) to read `.netScore` and also accumulate per-category + lexiconSource observability. EXACT replacement:

    ```javascript
    /**
     * Compute aggregate score across articles: sum of per-article (title+snippet) netScores.
     * Also accumulates lexiconSource (union across articles) and lmCategories (sum across articles).
     * Returns { score, perArticleScores, lexiconSource, lmCategories }.
     */
    function aggregateScore(articles) {
      const perArticleFull = articles.map(a => scoreSentiment(`${a.title} ${a.snippet}`));
      const perArticleScores = perArticleFull.map(r => r.netScore);
      const score = perArticleScores.reduce((sum, s) => sum + s, 0);
      const sourceSet = new Set();
      const catSum = { positive: 0, negative: 0, uncertainty: 0, litigious: 0, modalStrong: 0, modalWeak: 0 };
      for (const r of perArticleFull) {
        for (const s of r.lexiconSource) sourceSet.add(s);
        for (const k of Object.keys(catSum)) catSum[k] += r.lmCategories[k];
      }
      return { score, perArticleScores, lexiconSource: Array.from(sourceSet), lmCategories: catSum };
    }
    ```

    Step 5 — Update `getSignalForTicker` (around lines 123-157) to include `lexiconSource` and `lmCategories` in BOTH envelope return paths (the available and unavailable branches).

    In the `!news.available` branch (current line 126), add `lexiconSource: []` and `lmCategories: { positive:0, negative:0, uncertainty:0, litigious:0, modalStrong:0, modalWeak:0 }` to the returned envelope (these fields must always be present for downstream consumers).

    In the live branch (current line 140-156), destructure from `aggregateScore(news.articles)`:
    ```javascript
    const { score, perArticleScores, lexiconSource, lmCategories } = aggregateScore(news.articles);
    ```
    And add `lexiconSource,` and `lmCategories,` to the returned envelope object (after `articleCount`).

    Leave `classifySignal`, `computeConfidence`, `pickTopArticles`, `getSignalsForAllTickers`, and `DISCLAIMER` unchanged.

    Step 6 — Run `node --test tests/signalService.test.mjs` (and `npm run test:unit` for full regression). All tests MUST PASS (GREEN). If ANY existing v2.0 assertion breaks (the 5 tests at lines 6-28 after the `.netScore` edit, the `freshSignalService` tests, etc.), fix the test to read the new return shape — the classification outcomes MUST stay identical for the original inputs.

    Step 7 — Commit with `feat(09-02): integrate Loughran-McDonald lexicon in scoreSentiment (LM-01, LM-02, LM-04, LM-05)`.
  </action>
  <verify>
    <automated>node --test tests/signalService.test.mjs tests/lmLexicon.test.mjs</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "export const LM_WEIGHT = 2" src/services/signalService.js` returns 1 match.
    - `grep -n "loughran-mcdonald-lexicon.json" src/services/signalService.js` returns 1 match.
    - `grep -n "lexiconSource" src/services/signalService.js` returns at least 5 matches (constant, aggregation, two envelope branches, return object in scoreSentiment).
    - `grep -n "\.netScore" tests/signalService.test.mjs` returns at least 7 matches (all previous `scoreSentiment(...)` comparisons updated).
    - `node --test tests/signalService.test.mjs` exits 0 with the new LM describe block passing.
    - `npm run test:unit` exits 0 (full regression clean, including schemas + personaStore from Plan 09-01).
    - `grep -n "aggregateScore" src/services/signalService.js` shows aggregateScore returns an object including `lexiconSource`.
  </acceptance_criteria>
  <done>signalService rewritten with LM integration; all unit tests green; `getSignalForTicker` envelope now carries `lexiconSource` + `lmCategories`; backward-compatible classification behaviour for v2.0 keyword-only texts preserved.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: E2E coverage — /api/signals/:ticker response carries lexiconSource (LM-04)</name>
  <files>tests/signals.spec.mjs</files>
  <read_first>
    - tests/signals.spec.mjs (CURRENT full file — Playwright E2E that already hits /api/signals/SPY; extending existing `test.describe('GET /api/signals/:ticker — shape + validation', ...)` at line 38)
    - src/routes/signals.js (confirms the route passes the envelope through unchanged — no route edit needed)
    - src/services/signalService.js (UPDATED — envelope now carries lexiconSource)
  </read_first>
  <action>
    Extend the existing `test.describe('GET /api/signals/:ticker — shape + validation', ...)` block in `tests/signals.spec.mjs` at line 38. Add the following test RIGHT BEFORE the closing `});` of that describe block (i.e. after line 90, before line 91's closing brace):

    ```javascript
      test('LM-04: response envelope includes lexiconSource array', async ({ request }) => {
        const res = await request.get(`${BASE}/api/signals/SPY`);
        expect(res.status()).toBe(200);
        const body = await res.json();
        expect(Array.isArray(body.lexiconSource)).toBe(true);
        // Every entry must be one of the allowed dictionary names
        for (const src of body.lexiconSource) {
          expect(src).toMatch(/^(keyword|loughran-mcdonald)$/);
        }
      });
    ```

    Also extend the existing first test (`test('returns detailed envelope for known ticker SPY', ...)`) around line 39: add `lexiconSource: expect.any(Array),` inside the `toMatchObject` call so it becomes part of the shape contract. EXACT change — find the existing `toMatchObject({` call (~lines 43-51) and add the new line before the closing `});`:

    ```javascript
      expect(body).toMatchObject({
        ticker: 'SPY',
        signal: expect.stringMatching(/^(bullish|bearish|neutral|unavailable)$/),
        confidence: expect.any(Number),
        rationale: expect.any(String),
        articles: expect.any(Array),
        disclaimer: expect.stringMatching(/not investment advice/i),
        fetchedAt: expect.any(String),
        lexiconSource: expect.any(Array),
      });
    ```

    The test relies on a running local server (`npm start`) per the existing Playwright config — no new setup is required.

    Run `npx playwright test tests/signals.spec.mjs` once the server is running. Commit with `test(09-02): assert /api/signals/:ticker envelope carries lexiconSource (LM-04 E2E)`.
  </action>
  <verify>
    <automated>npx playwright test tests/signals.spec.mjs</automated>
  </verify>
  <acceptance_criteria>
    - `grep -n "lexiconSource" tests/signals.spec.mjs` returns at least 2 matches (toMatchObject + the new dedicated test).
    - `npx playwright test tests/signals.spec.mjs` runs without regression (all original tests still pass; the new LM-04 test passes when the local server is running).
    - The new test asserts `Array.isArray(body.lexiconSource)` AND validates each entry is either `keyword` or `loughran-mcdonald`.
  </acceptance_criteria>
  <done>E2E test in `tests/signals.spec.mjs` asserts `lexiconSource` array is present on `/api/signals/SPY` response and each entry is a valid dictionary name.</done>
</task>

</tasks>

<verification>
- `node --test tests/lmLexicon.test.mjs` passes (9 lexicon shape + invariant tests).
- `node --test tests/signalService.test.mjs` passes (existing v2.0 suite with `.netScore` updates + new LM integration block).
- `npm run test:unit` passes end-to-end (no regression on any other unit test file).
- `npx playwright test tests/signals.spec.mjs` passes (`lexiconSource` appears in the envelope).
- `grep -n "LM_WEIGHT = 2" src/services/signalService.js` returns exactly 1 match.
- `ls -la src/data/loughran-mcdonald-lexicon.json` shows a file ≤ 2MB.
</verification>

<success_criteria>
- LM dictionary committed at `src/data/loughran-mcdonald-lexicon.json` with six category arrays, lowercase, single-token, ≤2MB (LM-03).
- `scoreSentiment` returns `{ netScore, kwScore, lmScore, lexiconSource, lmCategories }` and exports `LM_WEIGHT = 2` (LM-01, LM-02).
- `GET /api/signals/:ticker` response envelope carries `lexiconSource` array (LM-04).
- Unit tests assert LM-05 examples: litigious → bearish, robust earnings beat → bullish, uncertain outlook → neutral (LM-05).
- v2.0 test suite still passes — classification outcomes (`bullish` / `bearish` / `neutral`) are preserved for all pre-existing test inputs.
</success_criteria>

<output>
After completion, create `.planning/phases/09-backend-lexicon-holdings-import-export-tech-debt/09-02-SUMMARY.md` documenting:
- Files created: `src/data/loughran-mcdonald-lexicon.json`, `scripts/build-lm-lexicon.mjs`, `tests/lmLexicon.test.mjs`
- Files modified: `src/services/signalService.js`, `tests/signalService.test.mjs`, `tests/signals.spec.mjs`, `package.json`
- API contract change: `/api/signals/:ticker` response gains `lexiconSource: string[]` and `lmCategories: { positive, negative, uncertainty, litigious, modalStrong, modalWeak }`
- Internal contract change: `scoreSentiment()` now returns an object instead of a number — downstream callers (aggregateScore) updated in-place; NO other v2.0 callers exist.
- Observable behaviour: litigious language now scored as bearish; finance-tuned terms boost signal strength 2×.
</output>
