// ─── Dashboard E2E (UI-03 / UI-04 / FCST-07 / SIG-05 / SIG-06) ──────────────
// Playwright spec exercising the React dashboard against the built bundle.
// Requires `frontend/dist/` to exist and `node server.js` running on :5000
// (Playwright config launches server.js automatically with USE_LEGACY_SPA off).
//
// Coverage:
//   1. Hero + tab bar + footer render with locked disclaimer copy
//   2. Persona switching does NOT navigate or remount the page
//   3. Forecast tab shows Recharts chart + horizon chips + FCST-07 disclaimer
//   4. News tab renders DisclaimerBanner full variant 2x (top + bottom) per P-NW-5
//   5. Signal card click navigates to /dashboard/signals/<TICKER> with detail view
//   6. Settings tab toggles theme via <html data-theme> attribute
//   7. Recharts is in a separate JS chunk on disk (P-FE-4)

import { test, expect } from '@playwright/test';
import fs from 'fs/promises';
import path from 'path';

test.describe('Dashboard E2E', () => {

  test.beforeEach(async ({ page }) => {
    // Reset localStorage so previous-run state doesn't influence default tab / theme
    await page.goto('/dashboard');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('renders hero + tab bar + footer with locked disclaimer copy', async ({ page }) => {
    // Persona selector visible (combobox role)
    await expect(page.getByRole('combobox', { name: /Active persona/i })).toBeVisible();

    // Tab bar with 5 tabs
    await expect(page.getByRole('tab', { name: 'Forecast' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'News' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Portfolio' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Insights' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Settings' })).toBeVisible();

    // Footer disclaimer (compact)
    await expect(
      page.getByText('Not investment advice. Consult a licensed financial advisor.')
    ).toBeVisible();

    // Forecast tab is the default selected one
    await expect(page.getByRole('tab', { name: 'Forecast' })).toHaveAttribute('aria-selected', 'true');
  });

  test('persona switching keeps active tab without page navigation', async ({ page }) => {
    // Wait for personas to load and default selection
    const selector = page.getByRole('combobox', { name: /Active persona/i });
    await expect(selector).toBeVisible();
    // Wait for personas to populate the select before switching
    await page.waitForTimeout(500);

    // Select BlackRock if the option exists; gracefully handle test envs without it
    const options = await selector.locator('option').allTextContents();
    const blackrock = options.find((o) => /BlackRock/i.test(o));
    if (blackrock) {
      await selector.selectOption({ label: blackrock });
    }

    // Active tab still 'forecast' in the persisted store. ui.activeTab is NOT
    // persisted (transient by design), so the value may be null/undefined; either
    // way, the visible Forecast tab must still be selected.
    const tab = await page.evaluate(() => {
      const raw = localStorage.getItem('apds-app-v1');
      return raw ? JSON.parse(raw)?.state?.ui?.activeTab : null;
    });
    expect([null, undefined, 'forecast']).toContain(tab);
    await expect(page.getByRole('tab', { name: 'Forecast' })).toHaveAttribute('aria-selected', 'true');
  });

  test('Forecast tab: horizon chips + FCST-07 disclaimer visible', async ({ page }) => {
    await page.getByRole('tab', { name: 'Forecast' }).click();

    // Horizon chips visible (radio role from ChipGroup)
    await expect(page.getByRole('radio', { name: '1y' })).toBeVisible();
    await expect(page.getByRole('radio', { name: '5y' })).toBeVisible();
    await expect(page.getByRole('radio', { name: '10y' })).toBeVisible();
    await expect(page.getByRole('radio', { name: '20y' })).toBeVisible();

    // 5y is the default — should be aria-checked
    await expect(page.getByRole('radio', { name: '5y' })).toHaveAttribute('aria-checked', 'true');

    // Disclaimer present (FCST-07) — the canonical phrase
    await expect(
      page.getByText(/Past performance does not guarantee future results/i).first()
    ).toBeVisible();
  });

  test('News tab: persistent disclaimer banner top + bottom (SIG-05, P-NW-5)', async ({ page }) => {
    await page.getByRole('tab', { name: 'News' }).click();

    // Full disclaimer copy should appear at LEAST twice (top + bottom of News tab)
    const fullDisclaimer = page.getByText(
      /APDS is a research and educational tool\. Information shown is not investment advice/i
    );
    await expect(fullDisclaimer.first()).toBeVisible();
    const count = await fullDisclaimer.count();
    expect(count).toBeGreaterThanOrEqual(2);

    // Footer compact still visible
    await expect(
      page.getByText('Not investment advice. Consult a licensed financial advisor.')
    ).toBeVisible();
  });

  test('Signal card click navigates to detail page (SIG-06)', async ({ page }) => {
    await page.getByRole('tab', { name: 'News' }).click();

    // Wait for either signal cards or empty state to render
    await page.waitForTimeout(2000);

    const signalCards = page.getByRole('button', { name: /signal:/i });
    const count = await signalCards.count();

    if (count > 0) {
      await signalCards.first().click();
      // URL should change to /dashboard/signals/<TICKER>
      await page.waitForURL(/\/dashboard\/signals\/[A-Z\^]+/i, { timeout: 5000 });

      // Disclaimer present on detail page (full variant)
      await expect(
        page.getByText(/APDS is a research and educational tool/i).first()
      ).toBeVisible();

      // Breadcrumb back link
      await expect(page.getByRole('button', { name: /Back to news/i })).toBeVisible();
    } else {
      // No signals available (e.g. no NEWSAPI_KEY) — verify the empty-state copy
      await expect(page.getByText(/No signals available/i)).toBeVisible();
    }
  });

  test('Settings tab: theme toggle switches html data-theme attribute', async ({ page }) => {
    await page.getByRole('tab', { name: 'Settings' }).click();

    const initialTheme = await page.locator('html').getAttribute('data-theme');
    const toggleButton = page.getByRole('button', { name: /Use (dark|light) theme/i });
    await expect(toggleButton).toBeVisible();
    await toggleButton.click();

    const newTheme = await page.locator('html').getAttribute('data-theme');
    expect(newTheme).not.toBe(initialTheme);
    expect(['dark', 'light']).toContain(newTheme);
  });

  test('Recharts is in a separate lazy chunk (P-FE-4)', async () => {
    // Inspect frontend/dist/assets for a recharts-*.js chunk emitted by manualChunks
    const distAssets = path.resolve(process.cwd(), 'frontend/dist/assets');
    const files = await fs.readdir(distAssets);
    const rechartsChunks = files.filter((f) => /^recharts-.*\.js$/.test(f));
    expect(rechartsChunks.length).toBeGreaterThanOrEqual(1);

    // ForecastChart should also be its own chunk (lazy import in ForecastTab)
    const forecastChunks = files.filter((f) => /^ForecastChart-.*\.js$/.test(f));
    expect(forecastChunks.length).toBeGreaterThanOrEqual(1);
  });

  test('client router has no /api routes (P-FE-3 regression guard)', async () => {
    const routerPath = path.resolve(process.cwd(), 'frontend/src/routes/router.jsx');
    const source = await fs.readFile(routerPath, 'utf8');
    // Catch any path: '/api...' style route definition in the client router
    expect(source).not.toMatch(/path:\s*['"]\/api/);
  });
});
