import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

// ─── Security Headers (SEC-01) ────────────────────────────────────────────────

test.describe('Security Headers', () => {
  test('GET /api/health includes x-content-type-options: nosniff', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
  });

  test('GET /api/health includes x-frame-options: SAMEORIGIN', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
  });

  test('POST /api/portfolios response includes security headers', async ({ request }) => {
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Security Header Test',
        holdings: [{ ticker: 'SPY', weight: 1.0, name: 'S&P 500' }],
      },
    });
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
    expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
    // Cleanup: delete the created portfolio
    const body = await res.json();
    if (body.id) {
      await request.delete(`${BASE}/api/portfolios/${body.id}`);
    }
  });
});

// ─── Rate Limit Headers (SEC-03) ─────────────────────────────────────────────

test.describe('Rate Limit Headers', () => {
  test('GET /api/quotes includes RateLimit header (draft-8)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    const rlHeader = res.headers()['ratelimit'];
    expect(rlHeader).toBeDefined();
    expect(rlHeader).toMatch(/limit=\d+/);
    expect(rlHeader).toMatch(/remaining=\d+/);
  });

  test('GET /api/quotes includes RateLimit-Policy header', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    const policy = res.headers()['ratelimit-policy'];
    expect(policy).toBeDefined();
    expect(policy).toMatch(/\d+;w=\d+/);
  });
});

// ─── Data Freshness Fields (DATA-01, DATA-02) ─────────────────────────────────

test.describe('Data Freshness', () => {
  test('GET /api/quotes includes isLive as boolean', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(typeof body.isLive).toBe('boolean');
  });

  test('GET /api/quotes includes dataSource as valid string', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    const body = await res.json();
    expect(['live', 'cache', 'fallback', 'none']).toContain(body.dataSource);
  });

  test('GET /api/quotes includes cacheAge as number', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    const body = await res.json();
    expect(typeof body.cacheAge).toBe('number');
  });

  test('GET /api/quotes includes warnings array', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    const body = await res.json();
    expect(Array.isArray(body.warnings)).toBe(true);
  });
});

// ─── Error Response Shape (ERR-02) ───────────────────────────────────────────

test.describe('Error Response Shape', () => {
  test('validation error has status, message, code shape (422)', async ({ request }) => {
    // Missing name field — triggers Zod schema validation → 422
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: { holdings: [{ ticker: 'SPY', weight: 1.0 }] },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(typeof body.status).toBe('number');
    expect(typeof body.message).toBe('string');
    expect(typeof body.code).toBe('string');
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  test('not-found error has status, message, code shape (404)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/portfolios/definitely-not-real`);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(typeof body.status).toBe('number');
    expect(typeof body.message).toBe('string');
    expect(typeof body.code).toBe('string');
  });

  test('quotes validation error returns 422 for 51 symbols', async ({ request }) => {
    const symbols = Array.from({ length: 51 }, (_, i) => 'A' + String(i).padStart(2, '0')).join(',');
    const res = await request.get(`${BASE}/api/quotes?symbols=${symbols}`);
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.code).toBe('VALIDATION_ERROR');
  });
});

// ─── Rate Limit 429 Body Shape (SEC-03) — MUST RUN LAST ──────────────────────
// This exhausts the 30 req/60s quotes limiter. Place last to avoid polluting
// other tests. The quotesLimiter window resets after 60 seconds.

test.describe('Rate Limit 429', () => {
  test('31 rapid requests to /api/quotes triggers 429 with correct body', async ({ request }) => {
    let lastRes;
    for (let i = 0; i < 31; i++) {
      lastRes = await request.get(`${BASE}/api/quotes?symbols=SPY`);
    }
    expect(lastRes.status()).toBe(429);
    const body = await lastRes.json();
    expect(body.status).toBe(429);
    expect(typeof body.message).toBe('string');
    expect(body.code).toBe('RATE_LIMITED');
  });
});
