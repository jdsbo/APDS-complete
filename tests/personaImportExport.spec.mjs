import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';
const runId = Date.now();

async function safeDelete(request, id) {
  if (!id) return;
  try { await request.delete(`${BASE}/api/personas/${id}`); } catch { /* ignore */ }
}

async function cleanupMany(request, ids) {
  for (const id of ids) await safeDelete(request, id);
}

// ─── GET /api/personas/export (PIO-01) ───────────────────────────────────────

test.describe('API: GET /api/personas/export (PIO-01)', () => {
  test('returns 200 with Content-Disposition attachment header (route mount order)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas/export`);
    expect(res.status()).toBe(200);
    const disposition = res.headers()['content-disposition'];
    expect(disposition).toBeDefined();
    expect(disposition).toMatch(/attachment;\s*filename="apds-personas-\d{4}-\d{2}-\d{2}\.json"/);
  });

  test('returns envelope with schemaVersion, exportedAt, count, personas', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas/export`);
    const body = await res.json();
    expect(body.schemaVersion).toBe(1);
    expect(typeof body.exportedAt).toBe('string');
    expect(body.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(typeof body.count).toBe('number');
    expect(Array.isArray(body.personas)).toBe(true);
    expect(body.personas.length).toBe(body.count);
  });

  test('excludes preset personas (only custom cp_* entries)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/personas/export`);
    const body = await res.json();
    for (const p of body.personas) {
      expect(p.id).toMatch(/^cp_/);
    }
  });
});

// ─── POST /api/personas/import (PIO-02/03/04) ────────────────────────────────

test.describe('API: POST /api/personas/import (PIO-02/03/04)', () => {
  test('PIO-02 roundtrip: exported personas can be re-imported with new cp_* IDs', async ({ request }) => {
    // Seed one custom persona so export is non-empty
    const seedRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: `E2E Roundtrip ${runId}`,
        capital: 1_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
      },
    });
    const seed = await seedRes.json();
    const createdIds = [seed.id];

    try {
      const exportRes = await request.get(`${BASE}/api/personas/export`);
      const envelope = await exportRes.json();
      const originalIds = envelope.personas.map(p => p.id);

      // Re-import the same envelope
      const importRes = await request.post(`${BASE}/api/personas/import`, {
        data: envelope,
      });
      expect(importRes.status()).toBe(200);
      const summary = await importRes.json();
      expect(summary.imported).toBe(envelope.count);
      expect(summary.skipped).toBe(0);
      expect(summary.errors).toEqual([]);

      // Confirm new IDs are different AND suffixed names
      const listRes = await request.get(`${BASE}/api/personas`);
      const list = await listRes.json();
      const imported = list.filter(p => /\(imported\)$/.test(p.name));
      expect(imported.length).toBeGreaterThanOrEqual(envelope.count);
      for (const imp of imported) {
        expect(originalIds.includes(imp.id)).toBe(false);
        expect(imp.id).toMatch(/^cp_/);
        createdIds.push(imp.id);
      }
    } finally {
      await cleanupMany(request, createdIds);
    }
  });

  test('PIO-03 partial failure: returns 200 with errors array, imported + skipped totals', async ({ request }) => {
    const createdIds = [];
    try {
      const res = await request.post(`${BASE}/api/personas/import`, {
        data: {
          personas: [
            {
              name: `E2E Partial OK ${runId}`,
              capital: 1_000_000,
              riskTolerance: 'moderate',
              investorType: 'retail',
            },
            {
              // Missing required fields — should fail per-row validation
              name: 'E2E Partial BAD',
              // capital missing
              // riskTolerance missing
              // investorType missing
            },
          ],
        },
      });
      expect(res.status()).toBe(200);
      const summary = await res.json();
      expect(summary.imported).toBe(1);
      expect(summary.skipped).toBe(1);
      expect(summary.errors.length).toBe(1);
      expect(summary.errors[0].index).toBe(1);
      expect(typeof summary.errors[0].reason).toBe('string');

      // Track the imported one for cleanup
      const list = await request.get(`${BASE}/api/personas`).then(r => r.json());
      const ok = list.find(p => p.name.startsWith(`E2E Partial OK ${runId}`));
      if (ok) createdIds.push(ok.id);
    } finally {
      await cleanupMany(request, createdIds);
    }
  });

  test('PIO-04 duplicate-name suffix chain: (imported), (imported 2), (imported 3)', async ({ request }) => {
    const createdIds = [];
    const name = `E2E DupName ${runId}`;
    try {
      // Create original
      const origRes = await request.post(`${BASE}/api/personas`, {
        data: { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
      });
      const orig = await origRes.json();
      createdIds.push(orig.id);

      // Import the SAME name 3 times in one request — all must succeed via suffixing
      const res = await request.post(`${BASE}/api/personas/import`, {
        data: {
          personas: [
            { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
            { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
            { name, capital: 1e6, riskTolerance: 'moderate', investorType: 'retail' },
          ],
        },
      });
      expect(res.status()).toBe(200);
      const summary = await res.json();
      expect(summary.imported).toBe(3);
      expect(summary.skipped).toBe(0);

      // Verify the suffixed names exist
      const list = await request.get(`${BASE}/api/personas`).then(r => r.json());
      const suffixed = list.filter(p => p.name.startsWith(name) && p.id !== orig.id);
      expect(suffixed.length).toBe(3);
      const names = suffixed.map(p => p.name).sort();
      expect(names).toContain(`${name} (imported)`);
      expect(names).toContain(`${name} (imported 2)`);
      expect(names).toContain(`${name} (imported 3)`);
      for (const s of suffixed) createdIds.push(s.id);
    } finally {
      await cleanupMany(request, createdIds);
    }
  });

  test('size limit: 201 entries returns 413 IMPORT_TOO_LARGE', async ({ request }) => {
    const personas = Array.from({ length: 201 }, (_, i) => ({
      name: `Bulk ${runId} ${i}`,
      capital: 1e6,
      riskTolerance: 'moderate',
      investorType: 'retail',
    }));
    const res = await request.post(`${BASE}/api/personas/import`, {
      data: { personas },
    });
    expect(res.status()).toBe(413);
    const body = await res.json();
    expect(body.code).toBe('IMPORT_TOO_LARGE');
    expect(body.message).toMatch(/200/);
  });

  test('bare array body form is accepted', async ({ request }) => {
    const createdIds = [];
    try {
      const res = await request.post(`${BASE}/api/personas/import`, {
        data: [
          {
            name: `E2E BareArray ${runId}`,
            capital: 1_000_000,
            riskTolerance: 'aggressive',
            investorType: 'retail',
          },
        ],
      });
      expect(res.status()).toBe(200);
      const summary = await res.json();
      expect(summary.imported).toBe(1);

      const list = await request.get(`${BASE}/api/personas`).then(r => r.json());
      const found = list.find(p => p.name.startsWith(`E2E BareArray ${runId}`));
      if (found) createdIds.push(found.id);
    } finally {
      await cleanupMany(request, createdIds);
    }
  });

  test('malformed body returns 422 VALIDATION_ERROR (top-level envelope fail)', async ({ request }) => {
    const res = await request.post(`${BASE}/api/personas/import`, {
      data: { personas: 'not-an-array' },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.code).toBe('VALIDATION_ERROR');
  });
});
