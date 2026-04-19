import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSentiment, classifySignal, POSITIVE_KEYWORDS, NEGATIVE_KEYWORDS, LM_WEIGHT } from '../src/services/signalService.js';

describe('scoreSentiment — keyword-based', () => {
  test('positive keywords net positive', () => {
    assert.ok(scoreSentiment('Stocks surge as earnings beat expectations and rally continues').netScore >= 3);
  });
  test('negative keywords net negative', () => {
    // Behavior spec (07-03 <behavior> block): <= -2 (multiple negative keywords)
    // Sentence contains "crash" (-1), "losses" (-1), "fears" (-1), and "growth" (+1)
    // → net -2, matching behavior contract. (Implementation note: "growth" is a
    // positive keyword per 07-CONTEXT list; net-negative assertion is <=-2 not <=-3.)
    assert.ok(scoreSentiment('Market crash triggers massive losses, growth fears mount').netScore <= -2);
  });
  test('no keywords → neutral (0)', () => {
    assert.equal(scoreSentiment('Company announces quarterly earnings at 2pm').netScore, 0);
  });
  test('case insensitive', () => {
    const a = scoreSentiment('surge').netScore;
    const b = scoreSentiment('SURGE').netScore;
    assert.equal(a, b);
  });
  test('mixed signals average', () => {
    const score = scoreSentiment('surge and crash').netScore; // +1 -1 = 0
    assert.equal(score, 0);
  });
});

describe('classifySignal — thresholds', () => {
  test('+2 → bullish', () => {
    assert.equal(classifySignal(2).signal, 'bullish');
  });
  test('+3 → bullish', () => {
    assert.equal(classifySignal(3).signal, 'bullish');
  });
  test('-2 → bearish', () => {
    assert.equal(classifySignal(-2).signal, 'bearish');
  });
  test('1 → neutral', () => {
    assert.equal(classifySignal(1).signal, 'neutral');
  });
  test('-1 → neutral', () => {
    assert.equal(classifySignal(-1).signal, 'neutral');
  });
  test('0 → neutral', () => {
    assert.equal(classifySignal(0).signal, 'neutral');
  });
  test('rationale is a non-empty string', () => {
    const { rationale } = classifySignal(3);
    assert.equal(typeof rationale, 'string');
    assert.ok(rationale.length > 0);
  });
});

// W-7 revision: assert keyword lists contain only single-word tokens
describe('keyword lists — W-7 single-word invariant', () => {
  test('POSITIVE_KEYWORDS contains no whitespace-bearing entries', () => {
    for (const kw of POSITIVE_KEYWORDS) {
      assert.ok(!/\s/.test(kw), `POSITIVE_KEYWORDS contains multi-word entry: "${kw}" — will not match with \\b regex`);
    }
  });
  test('NEGATIVE_KEYWORDS contains no whitespace-bearing entries', () => {
    for (const kw of NEGATIVE_KEYWORDS) {
      assert.ok(!/\s/.test(kw), `NEGATIVE_KEYWORDS contains multi-word entry: "${kw}" — will not match with \\b regex`);
    }
  });
});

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

// Integration-ish tests with stubbed newsService
describe('getSignalForTicker', () => {
  const ORIGINAL_FETCH = globalThis.fetch;
  const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
  afterEach(() => {
    globalThis.fetch = ORIGINAL_FETCH;
    if (ORIGINAL_NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  });

  async function freshSignalService(bust) {
    // Ensure NODE_ENV is 'test' so test helpers in newsService are usable if needed
    process.env.NODE_ENV = 'test';
    // CRITICAL: signalService statically imports newsService WITHOUT query string,
    // so cache is shared across all `signalService?sigt=X` imports. Reset the cache
    // on the canonically-imported newsService module to avoid bleed between tests.
    const ns = await import('../src/services/newsService.js');
    ns.__testResetCache();
    return await import(`../src/services/signalService.js?sigt=${bust ?? Date.now()}`);
  }

  test('bullish signal on positive articles', async () => {
    globalThis.fetch = async () => ({
      ok: true, status: 200,
      json: async () => ({ status: 'ok', totalResults: 3, articles: [
        { source: { name: 'X' }, title: 'Stocks surge as profits beat estimates', description: 'Growth accelerates', url: 'u1', publishedAt: '2026-04-18T00:00:00Z', content: null },
        { source: { name: 'Y' }, title: 'Rally continues on upgrade', description: 'Strong buy rating', url: 'u2', publishedAt: '2026-04-18T01:00:00Z', content: null },
        { source: { name: 'Z' }, title: 'Bullish momentum builds', description: 'Gains across sectors', url: 'u3', publishedAt: '2026-04-18T02:00:00Z', content: null },
      ] }),
    });
    const { getSignalForTicker } = await freshSignalService('a');
    const result = await getSignalForTicker('SPY', { apiKey: 'test-key' });
    assert.equal(result.signal, 'bullish');
    assert.ok(result.confidence > 0);
    assert.equal(result.articles.length, 3);
    assert.match(result.disclaimer, /not investment advice/i);
  });

  test('bearish signal on negative articles', async () => {
    globalThis.fetch = async () => ({
      ok: true, status: 200,
      json: async () => ({ status: 'ok', totalResults: 3, articles: [
        { source: { name: 'X' }, title: 'Stocks crash as losses mount', description: 'Massive decline', url: 'u1', publishedAt: '2026-04-18T00:00:00Z', content: null },
        { source: { name: 'Y' }, title: 'Sell-off continues on downgrade', description: 'Bearish outlook', url: 'u2', publishedAt: '2026-04-18T01:00:00Z', content: null },
        { source: { name: 'Z' }, title: 'Growth fears trigger selloff', description: 'Losses accelerate', url: 'u3', publishedAt: '2026-04-18T02:00:00Z', content: null },
      ] }),
    });
    const { getSignalForTicker } = await freshSignalService('b');
    const result = await getSignalForTicker('QQQ', { apiKey: 'test-key' });
    assert.equal(result.signal, 'bearish');
  });

  test('fail-soft on missing key propagates', async () => {
    const { getSignalForTicker } = await freshSignalService('c');
    const result = await getSignalForTicker('SPY', { apiKey: undefined });
    assert.equal(result.signal, 'unavailable');
    assert.equal(result.reason, 'api_key_missing');
    assert.match(result.disclaimer, /not investment advice/i);
  });

  test('neutral on empty articles', async () => {
    globalThis.fetch = async () => ({
      ok: true, status: 200,
      json: async () => ({ status: 'ok', totalResults: 0, articles: [] }),
    });
    const { getSignalForTicker } = await freshSignalService('d');
    const result = await getSignalForTicker('SPY', { apiKey: 'test-key' });
    assert.equal(result.signal, 'neutral');
    assert.equal(result.confidence, 0);
  });

  test('envelope contains all required fields', async () => {
    globalThis.fetch = async () => ({
      ok: true, status: 200,
      json: async () => ({ status: 'ok', totalResults: 0, articles: [] }),
    });
    const { getSignalForTicker } = await freshSignalService('e');
    const r = await getSignalForTicker('SPY', { apiKey: 'test-key' });
    for (const key of ['ticker', 'signal', 'confidence', 'rationale', 'articles', 'disclaimer', 'fetchedAt', 'lexiconSource']) {
      assert.ok(Object.prototype.hasOwnProperty.call(r, key), `Missing field: ${key}`);
    }
  });

  test('top articles capped at 5', async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      source: { name: 'X' }, title: `art ${i}`, description: 'surge', url: `u${i}`, publishedAt: '2026-04-18T00:00:00Z', content: null,
    }));
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: 'ok', totalResults: 20, articles: many }) });
    const { getSignalForTicker } = await freshSignalService('f');
    const r = await getSignalForTicker('SPY', { apiKey: 'test-key' });
    assert.ok(r.articles.length <= 5);
  });
});
