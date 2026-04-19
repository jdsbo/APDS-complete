import { test, expect, request } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:5000';

// Module-level registry of personas we created during this suite.
// Cleaned up in afterAll per WARNING 6 from the checker — matches Phase 9 pattern in
// tests/personaImportExport.spec.mjs.
const createdPersonaIds = new Set();

/*
 * tests/importExport.spec.mjs — PIO-05 export/import UI + PHLD-05 Edit holdings.
 *
 * Covers:
 *   (1) Export triggers a download with Content-Disposition filename
 *   (2) Import uploads a JSON envelope and the result modal shows a summary
 *   (3) Imported personas appear in the Settings list without a page reload
 *   (4) Edit holdings modal -> Save -> holdings persist (non-empty save)
 *   (5) Edit holdings modal -> empty save -> holdings cleared (sends {holdings: null})
 */

async function ensureAtLeastOneCustomPersona() {
  // Phase 9 route: POST /api/personas creates a cp_* persona.
  const api = await request.newContext({ baseURL: BASE });
  const res = await api.post('/api/personas', {
    data: {
      name: `E2E Pre-seed ${Date.now()}`,
      capital: 1_000_000,
      riskTolerance: 'moderate',
      investorType: 'retail',
    },
  });
  if (!res.ok()) {
    const body = await res.text();
    throw new Error(`Pre-seed persona failed ${res.status()}: ${body}`);
  }
  const persona = await res.json();
  if (persona?.id) createdPersonaIds.add(persona.id);
  await api.dispose();
  return persona;
}

async function gotoSettings(page) {
  await page.goto('/dashboard');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // Activate Settings tab (tab role pattern from Phase 8).
  await page.getByRole('tab', { name: /settings/i }).click();
  await expect(
    page.getByRole('heading', { name: /Persona Portability/i })
  ).toBeVisible();
}

test.describe('Settings — PIO-05 Export / Import + PHLD-05 Edit holdings', () => {
  // WARNING 6: clean up every persona we touched in this suite (matches Phase 9 pattern).
  // Covers (a) personas we created explicitly (tracked via createdPersonaIds) AND
  // (b) personas the import flow created server-side (best-effort cleanup by name prefix).
  test.afterAll(async () => {
    const api = await request.newContext({ baseURL: BASE });
    // (a) Delete tracked ids first — deterministic cleanup for personas we created.
    for (const id of createdPersonaIds) {
      try {
        await api.delete(`/api/personas/${encodeURIComponent(id)}`);
      } catch {
        // Persona may already be gone if a test deleted it; ignore.
      }
    }
    // (b) Best-effort sweep for import-created personas (ids not exposed to the test).
    try {
      const listRes = await api.get('/api/personas');
      if (listRes.ok()) {
        const personas = await listRes.json();
        const toDelete = (Array.isArray(personas) ? personas : []).filter(
          (p) =>
            String(p?.id || '').startsWith('cp_') &&
            /^E2E |^\(imported\) E2E /.test(String(p?.name || ''))
        );
        for (const p of toDelete) {
          try {
            await api.delete(`/api/personas/${encodeURIComponent(p.id)}`);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // Network hiccup during cleanup — acceptable.
    }
    await api.dispose();
  });

  test('(1) Export personas triggers a JSON file download', async ({ page }) => {
    await ensureAtLeastOneCustomPersona();
    await gotoSettings(page);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /export personas/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/apds-personas-\d{4}-\d{2}-\d{2}\.json/);
    // Verify content is valid JSON with expected shape.
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const content = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    expect(content).toHaveProperty('personas');
    expect(Array.isArray(content.personas)).toBe(true);
  });

  test('(2) Import a valid JSON file shows result modal with summary', async ({ page }) => {
    await gotoSettings(page);
    const envelope = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      count: 1,
      personas: [
        {
          name: `E2E Import ${Date.now()}`,
          capital: 500_000,
          riskTolerance: 'conservative',
          investorType: 'retail',
        },
      ],
    };
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /import personas/i }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: 'test-personas.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(envelope), 'utf8'),
    });
    await expect(page.getByRole('heading', { name: /import result/i })).toBeVisible();
    // Summary branch: either "Imported: 1 · Skipped: 0" (mixed) OR "All 1 personas imported successfully"
    // (fully-green success case). Accept either wording — both indicate the import landed.
    await expect(
      page.locator('[role="dialog"]', { hasText: /All 1 personas imported successfully|Imported:\s*1/i })
    ).toBeVisible();
  });

  test('(3) Imported personas appear in Settings list without page reload', async ({ page }) => {
    await gotoSettings(page);
    const uniqueName = `E2E ListRefresh ${Date.now()}`;
    const envelope = {
      personas: [
        {
          name: uniqueName,
          capital: 250_000,
          riskTolerance: 'moderate',
          investorType: 'retail',
        },
      ],
    };
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /import personas/i }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: 'refresh.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(envelope), 'utf8'),
    });
    await expect(page.getByRole('heading', { name: /import result/i })).toBeVisible();
    await page.getByRole('button', { name: /done/i }).click();
    // Without any reload, the Settings personas list now includes the imported name.
    // Scope to the personas list (<ul>) to avoid matching the hero <option>.
    await expect(
      page.locator('ul li', { hasText: uniqueName }).first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('(4) Edit holdings modal Save persists holdings (non-empty)', async ({ page }) => {
    // Seed a persona WITH holdings so the Edit modal opens pre-populated with
    // a valid 1.00-sum state; Save immediately and verify round-trip.
    const api = await request.newContext({ baseURL: BASE });
    const createRes = await api.post('/api/personas', {
      data: {
        name: `E2E EditSave ${Date.now()}`,
        capital: 750_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [
          { ticker: 'SPY', weight: 0.6 },
          { ticker: 'TLT', weight: 0.4 },
        ],
      },
    });
    const created = await createRes.json();
    if (created?.id) createdPersonaIds.add(created.id);

    await gotoSettings(page);
    const row = page.locator('li', { hasText: created.name });
    await row.getByRole('button', { name: /edit holdings/i }).click();
    await expect(
      page.getByRole('heading', {
        name: new RegExp(`Edit holdings: ${created.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'),
      })
    ).toBeVisible();
    // Editor should be pre-populated with the seeded rows; Save is enabled.
    await expect(page.getByLabel(/ticker for row 1/i)).toHaveValue('SPY');
    await expect(page.getByLabel(/ticker for row 2/i)).toHaveValue('TLT');
    await expect(page.getByRole('button', { name: /save holdings/i })).toBeEnabled();
    await page.getByRole('button', { name: /save holdings/i }).click();
    // Modal should close.
    await expect(page.getByRole('heading', { name: /Edit holdings:/i })).not.toBeVisible();
    // Verify round-trip via API — holdings unchanged.
    const list = await api.get('/api/personas');
    const personas = await list.json();
    const mine = personas.find((p) => p.id === created.id);
    expect(mine.holdings).toBeDefined();
    expect(Array.isArray(mine.holdings)).toBe(true);
    expect(mine.holdings).toHaveLength(2);
    expect(mine.holdings[0].ticker).toBe('SPY');
    expect(mine.holdings[0].weight).toBeCloseTo(0.6, 2);
    expect(mine.holdings[1].ticker).toBe('TLT');
    expect(mine.holdings[1].weight).toBeCloseTo(0.4, 2);
    await api.dispose();
  });

  test('(5) Edit holdings empty save clears holdings (sends {holdings:null})', async ({ page }) => {
    // Create a persona WITH holdings first, via API.
    const api = await request.newContext({ baseURL: BASE });
    const createRes = await api.post('/api/personas', {
      data: {
        name: `E2E ClearHoldings ${Date.now()}`,
        capital: 100_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 1.0 }],
      },
    });
    const persona = await createRes.json();
    if (persona?.id) createdPersonaIds.add(persona.id);
    await gotoSettings(page);
    const row = page.locator('li', { hasText: persona.name });
    await row.getByRole('button', { name: /edit holdings/i }).click();
    // Remove the single row — HoldingsEditor now empty.
    await page.getByRole('button', { name: /remove spy row/i }).click();
    // Save (empty state is valid — backend nullable schema clears field).
    await page.getByRole('button', { name: /save holdings/i }).click();
    await expect(page.getByRole('heading', { name: /Edit holdings:/i })).not.toBeVisible();
    // Verify via API — holdings should now be absent or null.
    const list = await api.get('/api/personas');
    const personas = await list.json();
    const mine = personas.find((p) => p.id === persona.id);
    expect(mine.holdings == null).toBe(true); // null OR absent — either acceptable post-clear
    await api.dispose();
  });
});
