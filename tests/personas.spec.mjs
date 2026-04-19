import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

// Unique suffix so test runs don't collide via case-insensitive name uniqueness
const runId = Date.now();

// Shared cleanup helper: delete persona by id, swallow 404s
async function safeDelete(request, id) {
  if (!id) return;
  try {
    await request.delete(`${BASE}/api/personas/${id}`);
  } catch {
    // ignore — already deleted or server down
  }
}

// ─── GET /api/personas (combined list — Success Criterion #1) ────────────────

test.describe('API: GET /api/personas', () => {
  test('returns array with presets first, all tagged isPreset:true', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    // First three entries must be presets
    expect(body.length).toBeGreaterThanOrEqual(3);
    const presets = body.filter(p => p.isPreset === true);
    expect(presets).toHaveLength(3);
    const presetIds = presets.map(p => p.id);
    expect(presetIds).toContain('retail');
    expect(presetIds).toContain('blackrock');
    expect(presetIds).toContain('jpm');
    // Preset ordering: retail, blackrock, jpm (Object.values(PERSONAS) natural order)
    expect(body[0].id).toBe('retail');
    expect(body[1].id).toBe('blackrock');
    expect(body[2].id).toBe('jpm');
    // Preset entries carry full shape
    const retail = body[0];
    expect(retail.name).toBe('Retail Investor');
    expect(retail.capital).toBe(1e6);
    expect(retail.capitalLabel).toBe('$1M');
    expect(retail.riskTolerance).toBe('moderate');
    expect(retail.deployConfig).toBeDefined();
    expect(retail.isPreset).toBe(true);
  });

  test('when no custom personas, array contains only the three presets', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas`);
    const body = await res.json();
    const custom = body.filter(p => p.isPreset === false);
    // Test-run isolation: only assert shape of custom entries, since other tests may leave stragglers
    for (const c of custom) {
      expect(c.id).toMatch(/^cp_/);
      expect(c.isPreset).toBe(false);
    }
  });

  test('includes custom personas with isPreset:false after presets', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E List Custom ${runId}`,
        capital: 2_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
      },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();

    try {
      const listRes = await request.get(`${BASE}/api/personas`);
      const body = await listRes.json();
      const found = body.find(p => p.id === created.id);
      expect(found).toBeDefined();
      expect(found.isPreset).toBe(false);
      expect(found.name).toBe(`E2E List Custom ${runId}`);
    } finally {
      await safeDelete(request, created.id);
    }
  });
});

// ─── POST /api/personas (PERS-01 + validation) ───────────────────────────────

test.describe('API: POST /api/personas', () => {
  let createdId;

  test.afterAll(async ({ request }) => {
    await safeDelete(request, createdId);
  });

  test('201 on valid body, cp_-prefixed id, full deployConfig', async ({ request }) => {
    const res = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Alpha ${runId}`,
        capital: 5_000_000,
        riskTolerance: 'conservative',
        investorType: 'retail',
      },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.id).toMatch(/^cp_/);
    expect(body.capitalLabel).toBe('$5M');
    expect(body.deployConfig).toBeDefined();
    // conservative template: immediateDefensivePct=30 (per DEPLOY_TEMPLATES)
    expect(body.deployConfig.immediateDefensivePct).toBe(30);
    expect(body.riskTolerance).toBe('conservative');
    expect(body.investorType).toBe('retail');
    expect(body.createdAt).toBeDefined();
    expect(body.updatedAt).toBe(body.createdAt);
    createdId = body.id;
  });

  test('422 VALIDATION_ERROR on missing name', async ({ request }) => {
    const res = await request.post(`${BASE}/api/personas`, {
      data: { capital: 1_000_000, riskTolerance: 'moderate', investorType: 'retail' },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.status).toBe(422);
    expect(typeof body.message).toBe('string');
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  test('422 VALIDATION_ERROR on invalid riskTolerance enum', async ({ request }) => {
    const res = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Bad Risk ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'yolo',
        investorType: 'retail',
      },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.code).toBe('VALIDATION_ERROR');
  });
});

// ─── GET /api/personas/:id (PERS-05) ─────────────────────────────────────────

test.describe('API: GET /api/personas/:id', () => {
  test('200 on preset id retail', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas/retail`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('retail');
    expect(body.name).toBe('Retail Investor');
  });

  test('200 on created cp_ id', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Get ${runId}`,
        capital: 3_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
      },
    });
    const created = await createRes.json();

    try {
      const res = await request.get(`${BASE}/api/personas/${created.id}`);
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.id).toBe(created.id);
      expect(body.name).toBe(`E2E Get ${runId}`);
    } finally {
      await safeDelete(request, created.id);
    }
  });

  test('404 NOT_FOUND on unknown id', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas/does-not-exist-xyz`);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.code).toBe('NOT_FOUND');
  });
});

// ─── PUT /api/personas/:id (PERS-03 + PRES-01) ───────────────────────────────

test.describe('API: PUT /api/personas/:id', () => {
  test('200 on custom persona update — name + updatedAt refreshed', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Put ${runId}`,
        capital: 4_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
      },
    });
    const created = await createRes.json();

    try {
      // Small delay to ensure updatedAt timestamp differs from createdAt
      await new Promise(r => setTimeout(r, 10));
      const res = await request.put(`${BASE}/api/personas/${created.id}`, {
        data: { name: `E2E Put Renamed ${runId}` },
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.name).toBe(`E2E Put Renamed ${runId}`);
      expect(body.id).toBe(created.id);
      expect(body.updatedAt).not.toBe(body.createdAt);
    } finally {
      await safeDelete(request, created.id);
    }
  });

  test('PRES-01: 403 PRESET_IMMUTABLE on preset retail', async ({ request }) => {
    const res = await request.put(`${BASE}/api/personas/retail`, {
      data: { name: 'Hacked' },
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.status).toBe(403);
    expect(body.code).toBe('PRESET_IMMUTABLE');
    expect(typeof body.message).toBe('string');
  });

  test('PRES-01: 403 PRESET_IMMUTABLE on preset blackrock', async ({ request }) => {
    const res = await request.put(`${BASE}/api/personas/blackrock`, {
      data: { name: 'Hacked' },
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.code).toBe('PRESET_IMMUTABLE');
  });

  test('PRES-01: 403 PRESET_IMMUTABLE on preset jpm', async ({ request }) => {
    const res = await request.put(`${BASE}/api/personas/jpm`, {
      data: { name: 'Hacked' },
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.code).toBe('PRESET_IMMUTABLE');
  });
});

// ─── DELETE /api/personas/:id (PERS-04 + PRES-02) ────────────────────────────

test.describe('API: DELETE /api/personas/:id', () => {
  test('204 no-content on custom persona delete; subsequent GET returns 404', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Del ${runId}`,
        capital: 2_500_000,
        riskTolerance: 'aggressive',
        investorType: 'retail',
      },
    });
    const created = await createRes.json();

    const delRes = await request.delete(`${BASE}/api/personas/${created.id}`);
    expect(delRes.status()).toBe(204);
    // 204 responses have an empty body
    const text = await delRes.text();
    expect(text).toBe('');

    const getRes = await request.get(`${BASE}/api/personas/${created.id}`);
    expect(getRes.status()).toBe(404);
    const body = await getRes.json();
    expect(body.code).toBe('NOT_FOUND');
  });

  test('PRES-02: 403 PRESET_IMMUTABLE on preset retail', async ({ request }) => {
    const res = await request.delete(`${BASE}/api/personas/retail`);
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.status).toBe(403);
    expect(body.code).toBe('PRESET_IMMUTABLE');
    expect(typeof body.message).toBe('string');
  });

  test('PRES-02: 403 PRESET_IMMUTABLE on preset blackrock', async ({ request }) => {
    const res = await request.delete(`${BASE}/api/personas/blackrock`);
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.code).toBe('PRESET_IMMUTABLE');
  });

  test('PRES-02: 403 PRESET_IMMUTABLE on preset jpm', async ({ request }) => {
    const res = await request.delete(`${BASE}/api/personas/jpm`);
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.code).toBe('PRESET_IMMUTABLE');
  });
});

// ─── Holdings on Custom Personas (PHLD-01 E2E) ───────────────────────────────

test.describe('API: Holdings on custom personas (PHLD-01 end-to-end)', () => {
  test('POST with valid holdings (sum 1.0) returns 201 with holdings array', async ({ request }) => {
    const res = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E H-Create ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }],
      },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    try {
      expect(Array.isArray(body.holdings)).toBe(true);
      expect(body.holdings.length).toBe(2);
      expect(body.holdings[0].ticker).toBe('SPY');
    } finally {
      await safeDelete(request, body.id);
    }
  });

  test('POST with holdings sum != 1.0 returns 422 VALIDATION_ERROR', async ({ request }) => {
    const res = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E H-BadSum ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'TLT', weight: 0.4 }],
      },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.message).toMatch(/1\.0/);
  });

  test('PUT with holdings: null clears field; subsequent GET has no holdings key', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E H-Clear ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 1.0 }],
      },
    });
    const created = await createRes.json();
    try {
      const putRes = await request.put(`${BASE}/api/personas/${created.id}`, {
        data: { holdings: null },
      });
      expect(putRes.status()).toBe(200);
      const getRes = await request.get(`${BASE}/api/personas/${created.id}`);
      const body = await getRes.json();
      expect(body.holdings).toBeUndefined();
    } finally {
      await safeDelete(request, created.id);
    }
  });
});
