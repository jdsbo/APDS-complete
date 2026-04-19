import { test, expect, request } from '@playwright/test';

/*
 * tests/holdings.spec.mjs — Wizard holdings step + DEBT-01 invalidation.
 *
 * Covers (plan 10-02):
 *   (a) Holdings step renders with pre-populated rows after preview
 *   (b) Custom holdings persist on the created persona
 *   (c) Skip creates a persona WITHOUT a holdings field (server fallback chain)
 *   (d) DEBT-01 — new persona appears in hero selector WITHOUT page reload
 */

const BASE = process.env.BASE_URL || 'http://localhost:5000';

async function safeDelete(requestCtx, id) {
  if (!id) return;
  try {
    await requestCtx.delete(`${BASE}/api/personas/${id}`);
  } catch {
    // ignore — already deleted or server stopped
  }
}

async function clickOption(page, labelText) {
  await page.locator('label', { hasText: labelText }).first().click();
}

/**
 * Drive through the 7 question steps + preview to land on the holdings step.
 * Uses the mid-career moderate archetype (age 30-44, $1M, medium horizon,
 * hold downturn, wealth building, retail, some experience). Expected default
 * holdings from moderate template: SPY 0.60 (0.55 + 0.05 intl fold), TLT 0.30,
 * GLD 0.05, CASH 0.05 — sum = 1.00.
 */
async function driveThroughPreview(page, personaName) {
  await page.goto('/wizard');

  await clickOption(page, '30 to 44');
  await page.getByRole('button', { name: 'Next' }).click();

  await clickOption(page, '$1,000,000');
  await page.getByRole('button', { name: 'Next' }).click();

  await clickOption(page, 'Medium — 5 to 15 years');
  await page.getByRole('button', { name: 'Next' }).click();

  await clickOption(page, 'Hold and wait for recovery');
  await page.getByRole('button', { name: 'Next' }).click();

  await page.locator('#goal-select').selectOption('wealth_building');
  await page.getByRole('button', { name: 'Next' }).click();

  await clickOption(page, 'Retail (individual investor)');
  await page.getByRole('button', { name: 'Next' }).click();

  await clickOption(page, 'Some — I have invested before');
  await page.getByRole('button', { name: 'Next' }).click();

  // Preview — fill persona name, then click Next to advance to holdings.
  await expect(page.getByRole('heading', { name: 'Review your persona' })).toBeVisible();
  await page.locator('#persona-name').fill(personaName);
  await page.getByRole('button', { name: 'Next' }).click();

  // Holdings step should now be visible.
  await expect(
    page.getByRole('heading', { name: 'Customize your holdings' })
  ).toBeVisible();
}

test.describe('Wizard holdings step (PHLD-04) + DEBT-01', () => {
  const createdIds = [];

  test.afterAll(async ({ request: rq }) => {
    for (const id of createdIds) {
      await safeDelete(rq, id);
    }
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('(a) holdings step renders with pre-populated rows for moderate risk profile', async ({ page }) => {
    const uniqueName = `E2E Holdings PreFilled ${Date.now()}`;
    await driveThroughPreview(page, uniqueName);

    // Moderate template produces at least 4 rows; first row should be SPY.
    // Row 1 ticker input is focusable; verify its value on page load.
    const row1Ticker = page.getByLabel(/Ticker for row 1/i);
    await expect(row1Ticker).toHaveValue('SPY');

    // The weight-sum readout should show 1.00 (green valid state) since the
    // pre-populated rows come straight from the deployConfig template.
    const readout = page.getByText(/Weights sum to 1\.00/);
    await expect(readout).toBeVisible();
  });

  test('(b) custom holdings persist on created persona', async ({ page, request: rq }) => {
    const uniqueName = `E2E Holdings Custom ${Date.now()}`;
    await driveThroughPreview(page, uniqueName);

    // Edit row 1 weight from 0.60 → 0.70 and row 2 (TLT) from 0.30 → 0.20.
    // Resulting sum = 0.70 + 0.20 + 0.05 + 0.05 = 1.00 (still valid).
    await page.getByLabel(/Weight for row 1/i).fill('0.70');
    await page.getByLabel(/Weight for row 2/i).fill('0.20');

    // Next commits the persona with custom rows.
    await page.getByRole('button', { name: 'Next' }).click();

    // Wait for the success screen (persona was created).
    await expect(page.getByRole('heading', { name: 'Persona created' })).toBeVisible({
      timeout: 10000,
    });

    // Verify backend persisted the holdings array on the new persona.
    const listRes = await rq.get(`${BASE}/api/personas`);
    const personas = await listRes.json();
    const created = personas.find((p) => p.name === uniqueName);
    expect(created).toBeTruthy();
    expect(Array.isArray(created.holdings)).toBe(true);
    const spyRow = created.holdings.find((h) => h.ticker === 'SPY');
    expect(spyRow).toBeDefined();
    expect(spyRow.weight).toBeCloseTo(0.70, 2);
    if (created) createdIds.push(created.id);
  });

  test('(c) Skip creates persona with no holdings field (server fallback)', async ({ page, request: rq }) => {
    const uniqueName = `E2E Holdings Skip ${Date.now()}`;
    await driveThroughPreview(page, uniqueName);

    await page.getByRole('button', { name: 'Skip' }).click();

    await expect(page.getByRole('heading', { name: 'Persona created' })).toBeVisible({
      timeout: 10000,
    });

    const listRes = await rq.get(`${BASE}/api/personas`);
    const personas = await listRes.json();
    const created = personas.find((p) => p.name === uniqueName);
    expect(created).toBeTruthy();
    // Backend does NOT persist the key when user skipped — fallback chain fires.
    expect(created.holdings).toBeUndefined();
    if (created) createdIds.push(created.id);
  });

  test('(d) DEBT-01 — new persona appears in hero selector WITHOUT page reload', async ({ page, request: rq }) => {
    const uniqueName = `E2E Holdings Cache ${Date.now()}`;
    await driveThroughPreview(page, uniqueName);

    // Skip holdings to commit quickly.
    await page.getByRole('button', { name: 'Skip' }).click();

    // Success screen auto-navigates to /dashboard after 2s. Wait for it so
    // we can assert the selector then contains the new persona.
    await expect(page.getByRole('heading', { name: 'Persona created' })).toBeVisible({
      timeout: 10000,
    });
    // Click "Open dashboard" CTA to skip the 2s auto-navigate (faster test).
    await page.getByRole('button', { name: /open dashboard/i }).click();

    // The PersonaSelector renders each persona name inside a native
    // <option> inside the "Active persona" <select>. Poll the <option>
    // text contents until the new name appears — this asserts the
    // TanStack Query personas list was refreshed (DEBT-01 invalidation
    // fired) without a full page reload.
    const selector = page.getByRole('combobox', { name: /Active persona/i });
    await expect(selector).toBeVisible({ timeout: 5000 });

    await expect
      .poll(
        async () => {
          const optionTexts = await selector.locator('option').allTextContents();
          return optionTexts.some((t) => t.includes(uniqueName));
        },
        { timeout: 5000 }
      )
      .toBe(true);

    // Track for cleanup.
    const listRes = await rq.get(`${BASE}/api/personas`);
    const personas = await listRes.json();
    const created = personas.find((p) => p.name === uniqueName);
    if (created) createdIds.push(created.id);
  });
});
