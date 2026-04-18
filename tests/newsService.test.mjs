import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

// Dynamic import per test to reset module-scoped cache (cache-busting import)
async function freshService(bust) {
  return await import(`../src/services/newsService.js?t=${bust ?? Date.now()}`);
}

function stubFetchOk(articles = []) {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    return {
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok', totalResults: articles.length, articles }),
    };
  };
  return calls;
}

function stubFetchError(status = 500, message = 'Internal Server Error') {
  globalThis.fetch = async () => ({
    ok: false,
    status,
    json: async () => ({ status: 'error', message }),
  });
}

const ORIGINAL_FETCH = globalThis.fetch;
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

describe('newsService', () => {
  beforeEach(() => {
    // W-6: ensure NODE_ENV=test in test suite so __testSetBudget/__testResetCache are allowed
    process.env.NODE_ENV = 'test';
  });
  afterEach(() => {
    globalThis.fetch = ORIGINAL_FETCH;
    if (ORIGINAL_NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  });

  test('caches result within TTL — second call does not re-fetch', async () => {
    const calls = stubFetchOk([
      { source: { name: 'X' }, title: 't', description: 'd', url: 'u', publishedAt: '2026-04-18T00:00:00Z', content: null },
    ]);
    const mod = await freshService('a');
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    assert.equal(calls.length, 1, 'Expected only ONE network call');
  });

  test('cache expires after TTL', async () => {
    const calls = stubFetchOk([]);
    const mod = await freshService('b');
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key', cacheTtlMs: 0 });
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key', cacheTtlMs: 0 });
    assert.equal(calls.length, 2);
  });

  test('fail-soft on missing key', async () => {
    const mod = await freshService('c');
    const result = await mod.getNewsForTicker('SPY', { apiKey: undefined });
    assert.equal(result.available, false);
    assert.equal(result.reason, 'api_key_missing');
    assert.deepEqual(result.articles, []);
  });

  test('fail-soft on quota exhaustion', async () => {
    stubFetchOk([]);
    const mod = await freshService('d');
    mod.__testSetBudget(95);
    const result = await mod.getNewsForTicker('SPY', { apiKey: 'test-key', dailyLimit: 95 });
    assert.equal(result.available, false);
    assert.equal(result.reason, 'quota_exhausted');
  });

  test('query includes company-name disambiguation', async () => {
    const calls = stubFetchOk([]);
    const mod = await freshService('e');
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    const url = calls[0].url;
    assert.match(url, /SPY/);
    // URL-encoded "&" in "S&P 500 ETF" — accept any of the common encodings
    assert.match(url, /S%26P|S\+P|S%20%26%20P|S%26amp%3BP|S%2526P|S%26/);
    assert.match(url, /newsapi\.org\/v2\/everything/);
  });

  test('sends X-Api-Key header', async () => {
    const calls = stubFetchOk([]);
    const mod = await freshService('f');
    await mod.getNewsForTicker('QQQ', { apiKey: 'my-test-key' });
    assert.equal(calls[0].opts.headers['X-Api-Key'], 'my-test-key');
  });

  test('per-ticker cache is independent', async () => {
    const calls = stubFetchOk([]);
    const mod = await freshService('g');
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    await mod.getNewsForTicker('QQQ', { apiKey: 'test-key' });
    assert.equal(calls.length, 2);
  });

  test('response envelope includes stale/ttl/fetchedAt fields', async () => {
    stubFetchOk([]);
    const mod = await freshService('h');
    const result = await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    assert.equal(typeof result.fetchedAt, 'string');
    assert.equal(typeof result.ttlSeconds, 'number');
    assert.equal(typeof result.stale, 'boolean');
    assert.equal(typeof result.available, 'boolean');
  });

  test('budget increments after successful fetch', async () => {
    stubFetchOk([]);
    const mod = await freshService('i');
    mod.__testSetBudget(0);
    await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    assert.equal(mod.getBudgetStatus().used, 1);
  });

  test('upstream error returns fail-soft envelope', async () => {
    stubFetchError(500, 'Server error');
    const mod = await freshService('j');
    const result = await mod.getNewsForTicker('SPY', { apiKey: 'test-key' });
    assert.equal(result.available, false);
    assert.equal(result.reason, 'upstream_error');
    assert.ok(result.errorMessage);
  });

  test('resetBudget clears the counter', async () => {
    const mod = await freshService('k');
    mod.__testSetBudget(50);
    mod.resetBudget();
    assert.equal(mod.getBudgetStatus().used, 0);
  });

  // W-6 revision: production guard for test helpers
  test('W-6: __testSetBudget throws when NODE_ENV=production', async () => {
    const mod = await freshService('l');
    process.env.NODE_ENV = 'production';
    assert.throws(
      () => mod.__testSetBudget(50),
      /test helper not available in production/i,
      '__testSetBudget must refuse to run in production'
    );
  });

  test('W-6: __testResetCache throws when NODE_ENV=production', async () => {
    const mod = await freshService('m');
    process.env.NODE_ENV = 'production';
    assert.throws(
      () => mod.__testResetCache(),
      /test helper not available in production/i,
      '__testResetCache must refuse to run in production'
    );
  });

  test('W-6: __testSetBudget works when NODE_ENV=test', async () => {
    const mod = await freshService('n');
    process.env.NODE_ENV = 'test';
    assert.doesNotThrow(() => mod.__testSetBudget(10));
    assert.equal(mod.getBudgetStatus().used, 10);
  });

  test('W-6: __testSetBudget works when NODE_ENV=development', async () => {
    const mod = await freshService('o');
    process.env.NODE_ENV = 'development';
    assert.doesNotThrow(() => mod.__testSetBudget(20));
    assert.equal(mod.getBudgetStatus().used, 20);
  });
});
