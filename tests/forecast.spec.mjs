// ─── /api/forecast/* Playwright E2E ─────────────────────────────────────────
// Requires the server to be running on localhost:5000 (Playwright config launches it).
// Assertions cover:
//  - Endpoint shape (persona + portfolio paths)
//  - Normalized startValue=1 per B-4
//  - Capital exposed for UI scaling
//  - Determinism under fixed seed (FCST-04)
//  - 404 on unknown persona/portfolio
//  - 422 on invalid horizon
//  - W-5 retail non-flat via deploy_config_fallback
//  - W-4 runs ceiling 2000 (3000 → 422)

import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

test.describe('GET /api/forecast/persona/:personaId', () => {
  test('returns valid shape with normalized startValue=1 for preset persona blackrock', async ({ request }) => {
    const res = await request.get(
      `${BASE}/api/forecast/persona/blackrock?horizon=5y&seed=42&runs=200`,
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      source: 'persona',
      personaId: 'blackrock',
      isPreset: true,
      horizon: '5y',
      runs: 200,
      startValue: 1,
      disclaimer: expect.stringMatching(/not investment advice/i),
    });
    expect(body.capital).toBeDefined();
    expect(body.bands.p10).toHaveLength(body.steps + 1);
    expect(body.bands.p50).toHaveLength(body.steps + 1);
    expect(body.bands.p90).toHaveLength(body.steps + 1);
    expect(typeof body.successRate).toBe('number');
    expect(body.successRate).toBeGreaterThanOrEqual(0);
    expect(body.successRate).toBeLessThanOrEqual(1);
    for (let i = 0; i < body.bands.p10.length; i++) {
      expect(body.bands.p10[i]).toBeLessThanOrEqual(body.bands.p50[i]);
      expect(body.bands.p50[i]).toBeLessThanOrEqual(body.bands.p90[i]);
    }
  });

  test('seeded calls produce identical bands (determinism)', async ({ request }) => {
    const r1 = await request.get(
      `${BASE}/api/forecast/persona/blackrock?horizon=5y&seed=123&runs=200`,
    );
    const r2 = await request.get(
      `${BASE}/api/forecast/persona/blackrock?horizon=5y&seed=123&runs=200`,
    );
    const b1 = await r1.json();
    const b2 = await r2.json();
    expect(b1.bands.p10).toEqual(b2.bands.p10);
    expect(b1.bands.p50).toEqual(b2.bands.p50);
    expect(b1.bands.p90).toEqual(b2.bands.p90);
    expect(b1.successRate).toEqual(b2.successRate);
  });

  test('jpm preset works with 1y horizon (252 daily steps)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/forecast/persona/jpm?horizon=1y&seed=1&runs=100`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.isPreset).toBe(true);
    expect(body.horizon).toBe('1y');
    expect(body.steps).toBe(252);
    expect(body.startValue).toBe(1);
  });

  test('invalid horizon returns 422', async ({ request }) => {
    const res = await request.get(`${BASE}/api/forecast/persona/retail?horizon=2y`);
    expect(res.status()).toBe(422);
  });

  test('unknown persona returns 404', async ({ request }) => {
    const res = await request.get(
      `${BASE}/api/forecast/persona/nonexistent?horizon=5y&runs=100`,
    );
    expect(res.status()).toBe(404);
  });

  // W-5 revision: retail preset is 100% CASH. Fallback to deployConfig produces NON-flat bands.
  test('retail forecast is NOT flat — holdingsSource=deploy_config_fallback and p10/p90 diverge (W-5)', async ({ request }) => {
    const res = await request.get(
      `${BASE}/api/forecast/persona/retail?horizon=5y&seed=42&runs=500`,
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.holdingsSource).toBe('deploy_config_fallback');
    expect(body.startValue).toBe(1);
    const finalP10 = body.bands.p10[body.bands.p10.length - 1];
    const finalP90 = body.bands.p90[body.bands.p90.length - 1];
    expect(Math.abs(finalP90 - finalP10)).toBeGreaterThan(0.01);
    const allP10Equal1 = body.bands.p10.every(v => v === 1);
    expect(allP10Equal1).toBe(false);
  });

  test('runs above 2000 ceiling (W-4) returns 422', async ({ request }) => {
    const res = await request.get(
      `${BASE}/api/forecast/persona/blackrock?horizon=5y&runs=3000`,
    );
    expect(res.status()).toBe(422);
  });
});

test.describe('GET /api/forecast/:portfolioId', () => {
  let portfolioId;

  test.beforeAll(async ({ request }) => {
    const create = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Forecast Test Portfolio',
        holdings: [
          { ticker: 'SPY', weight: 0.6, drawdownBeta: 1.0 },
          { ticker: 'TLT', weight: 0.2, drawdownBeta: -0.3 },
          { ticker: 'CASH', weight: 0.2, drawdownBeta: 0.0 },
        ],
      },
    });
    const pf = await create.json();
    portfolioId = pf.id;
  });

  test.afterAll(async ({ request }) => {
    if (portfolioId) await request.delete(`${BASE}/api/portfolios/${portfolioId}`);
  });

  test('returns valid shape with normalized startValue=1 for custom portfolio', async ({ request }) => {
    const res = await request.get(
      `${BASE}/api/forecast/${portfolioId}?horizon=5y&seed=7&runs=150`,
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.source).toBe('portfolio');
    expect(body.portfolioId).toBe(portfolioId);
    expect(body.startValue).toBe(1);
    expect(body.bands.p10.length).toBe(body.steps + 1);
    expect(typeof body.successRate).toBe('number');
  });

  test('unknown portfolio returns 404', async ({ request }) => {
    const res = await request.get(`${BASE}/api/forecast/pf_nonexistent?horizon=5y&runs=100`);
    expect(res.status()).toBe(404);
  });
});
