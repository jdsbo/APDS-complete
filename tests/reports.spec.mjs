import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';
const runId = Date.now();

async function safeDelete(request, id) {
  if (!id) return;
  try { await request.delete(`${BASE}/api/personas/${id}`); } catch { /* ignore */ }
}

// ─── /api/defense-report — PHLD-03 + DEBT-02 E2E ─────────────────────────────

test.describe('API: GET /api/defense-report (PHLD-03, DEBT-02)', () => {
  test('preset retail still returns PRESET_HOLDINGS.retail (no regression)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/defense-report?persona=retail`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.holdingsSource).toBe('preset_holdings');
    expect(body.holdings.length).toBe(1);
    expect(body.holdings[0].ticker).toBe('CASH');
  });

  test('preset blackrock returns PRESET_HOLDINGS.blackrock', async ({ request }) => {
    const res = await request.get(`${BASE}/api/defense-report?persona=blackrock`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.holdingsSource).toBe('preset_holdings');
    const tickers = body.holdings.map(h => h.ticker);
    expect(tickers).toContain('SPY');
    expect(tickers).toContain('TLT');
  });

  test('PHLD-03: custom persona WITH explicit holdings uses persona.holdings', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Report Custom ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 0.7 }, { ticker: 'GLD', weight: 0.3 }],
      },
    });
    const created = await createRes.json();
    try {
      const res = await request.get(`${BASE}/api/defense-report?persona=${created.id}`);
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.holdingsSource).toBe('persona_holdings');
      expect(body.holdings.length).toBe(2);
      expect(body.holdings[0].ticker).toBe('SPY');
      expect(body.holdings[0].weight).toBe(0.7);
      expect(body.holdings[1].ticker).toBe('GLD');
    } finally {
      await safeDelete(request, created.id);
    }
  });

  test('DEBT-02: custom persona WITHOUT holdings uses deployConfig fallback (NOT retail all-CASH)', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Report NoHoldings ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'conservative',
        investorType: 'retail',
      },
    });
    const created = await createRes.json();
    try {
      const res = await request.get(`${BASE}/api/defense-report?persona=${created.id}`);
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.holdingsSource).toBe('deploy_config_fallback');
      const tickers = body.holdings.map(h => h.ticker);
      expect(tickers).toContain('SPY');
      expect(tickers).toContain('TLT');
      expect(body.holdings.length).toBeGreaterThan(1); // Not the old single-CASH retail fallback
    } finally {
      await safeDelete(request, created.id);
    }
  });
});
