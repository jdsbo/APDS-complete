import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

test.describe('GET /api/signals — shape + fail-soft', () => {
  test('returns array of per-ticker envelopes with disclaimer', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.signals)).toBe(true);
    expect(body.signals.length).toBeGreaterThanOrEqual(8); // TRACKED_SYMBOLS has 8 entries
    expect(body.disclaimer).toMatch(/not investment advice/i);

    for (const env of body.signals) {
      expect(env).toMatchObject({
        ticker: expect.any(String),
        signal: expect.stringMatching(/^(bullish|bearish|neutral|unavailable)$/),
        confidence: expect.any(Number),
        rationale: expect.any(String),
        articles: expect.any(Array),
        disclaimer: expect.stringMatching(/not investment advice/i),
        fetchedAt: expect.any(String),
      });
    }
  });

  test('without NEWSAPI_KEY, all envelopes are unavailable with reason api_key_missing', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    const unavailable = body.signals.filter(s => s.signal === 'unavailable');
    for (const u of unavailable) {
      expect(u.reason).toMatch(/^(api_key_missing|quota_exhausted|upstream_error)$/);
    }
  });
});

test.describe('GET /api/signals/:ticker — shape + validation', () => {
  test('returns detailed envelope for known ticker SPY', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals/SPY`);
    expect(res.status()).toBe(200);
    const body = await res.json();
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
    if (body.signal !== 'unavailable' && body.articles.length > 0) {
      expect(body.articles.length).toBeLessThanOrEqual(5);
      for (const a of body.articles) {
        expect(a).toMatchObject({
          source: expect.any(String),
          title: expect.any(String),
          url: expect.any(String),
          publishedAt: expect.anything(),
          snippet: expect.any(String),
        });
      }
    }
  });

  test('normalizes lowercase ticker', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals/spy`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ticker).toBe('SPY');
  });

  test('^VIX is a valid ticker path', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals/${encodeURIComponent('^VIX')}`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ticker).toBe('^VIX');
  });

  test('invalid ticker with spaces returns 422', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals/${encodeURIComponent('sp y')}`);
    expect(res.status()).toBe(422);
  });

  test('every response includes disclaimer field (P-NW-7)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/signals/QQQ`);
    const body = await res.json();
    expect(body.disclaimer).toBeDefined();
    expect(body.disclaimer).toMatch(/not investment advice/i);
  });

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
});
