import { test, expect } from '@playwright/test';

// These tests assume `npm run build` has produced frontend/dist/.
// Verifies Express serves the built bundle and /api/version works alongside.

test('frontend scaffold: built bundle is served by Express', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('#root')).toBeAttached();
  await expect(page).toHaveTitle(/APDS/);

  const versionRes = await request.get('/api/version');
  expect(versionRes.ok()).toBe(true);
  const version = await versionRes.json();
  expect(version).toHaveProperty('buildHash');
  expect(version).toHaveProperty('startedAt');

  // Regression: existing /api/health still works
  const healthRes = await request.get('/api/health');
  expect([200, 503]).toContain(healthRes.status());
});

test('frontend scaffold: differentiated cache headers (P-FE-5)', async ({ request }) => {
  const indexRes = await request.get('/');
  expect(indexRes.headers()['cache-control']).toContain('no-cache');

  const html = await indexRes.text();
  const assetMatch = html.match(/\/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  if (assetMatch) {
    const assetRes = await request.get(`/assets/${assetMatch[1]}`);
    expect(assetRes.headers()['cache-control']).toContain('immutable');
  }
});

test('frontend scaffold: no VITE_*API_KEY/SECRET/NEWSAPI in built bundle (P-FE-1)', async ({ request }) => {
  const indexRes = await request.get('/');
  const html = await indexRes.text();
  const assetMatches = [...html.matchAll(/\/assets\/(index-[A-Za-z0-9_-]+\.js)/g)];
  for (const m of assetMatches) {
    const jsRes = await request.get(`/assets/${m[1]}`);
    const js = await jsRes.text();
    expect(js).not.toMatch(/VITE_[A-Z_]*(?:API_KEY|SECRET|NEWSAPI)/);
  }
});
