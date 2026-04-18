import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:5000';

// ─── Helpers ─────────────────────────────────────────────────────────────────

let testPortfolioId = null;
let testWatchlistId = null;

// ─── API: Health ─────────────────────────────────────────────────────────────

test.describe('API: Health', () => {
  test('GET /api/health returns ok with live status', async ({ request }) => {
    const res = await request.get(`${BASE}/api/health`);
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body).toHaveProperty('live');
  });
});

// ─── API: Defense Report ─────────────────────────────────────────────────────

test.describe('API: Defense Report', () => {
  test('returns valid report with all required fields', async ({ request }) => {
    const res = await request.get(`${BASE}/api/defense-report`);
    expect(res.ok()).toBe(true);
    const body = await res.json();

    expect(body).toHaveProperty('timestamp');
    expect(body).toHaveProperty('persona');
    expect(body).toHaveProperty('stressScore');
    expect(body).toHaveProperty('regime');
    expect(body).toHaveProperty('velocity');
    expect(body).toHaveProperty('actionTier');
    expect(body).toHaveProperty('topFactors');
    expect(body).toHaveProperty('portfolioImpact');
    expect(body).toHaveProperty('severity');
    expect(body).toHaveProperty('regimeTransitions');
    expect(body).toHaveProperty('tickers');
    expect(body).toHaveProperty('marketData');
    expect(body).toHaveProperty('signals');
    expect(body).toHaveProperty('historicalAnalogs');
    expect(body).toHaveProperty('stressHistory');
    expect(body).toHaveProperty('recovery');
    expect(body).toHaveProperty('holdings');
    expect(body).toHaveProperty('insights');
  });

  test('stress score is 0–100 with trend data', async ({ request }) => {
    const res = await request.get(`${BASE}/api/defense-report`);
    const body = await res.json();
    expect(body.stressScore.score).toBeGreaterThanOrEqual(0);
    expect(body.stressScore.score).toBeLessThanOrEqual(100);
    expect(body.stressScore).toHaveProperty('trend');
    expect(body.stressScore).toHaveProperty('day5');
    expect(body.stressScore).toHaveProperty('day10');
    expect(body.stressScore).toHaveProperty('day20');
  });

  test('uses live market data (not hardcoded fallbacks)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/defense-report`);
    const body = await res.json();
    // If live data works, SPY price should differ from the hardcoded 640
    const spyTicker = body.tickers.find(t => t.symbol === 'SPY');
    expect(spyTicker).toBeDefined();
    expect(spyTicker.price).not.toBe(640);
  });

  test('persona=retail returns Retail Investor', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report?persona=retail`)).json();
    expect(body.persona.id).toBe('retail');
    expect(body.persona.name).toBe('Retail Investor');
  });

  test('persona=blackrock returns BlackRock with multi-asset holdings', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report?persona=blackrock`)).json();
    expect(body.persona.id).toBe('blackrock');
    expect(body.holdings.length).toBeGreaterThan(1);
    const tickers = body.holdings.map(h => h.ticker);
    expect(tickers).toContain('SPY');
    expect(tickers).toContain('TLT');
    expect(tickers).toContain('GLD');
  });

  test('persona=jpm returns JPMorgan', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report?persona=jpm`)).json();
    expect(body.persona.id).toBe('jpm');
    expect(body.persona.name).toBe('JPMorgan');
  });

  test('unknown persona returns 404 NOT_FOUND (no silent retail fallback)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/defense-report?persona=totally-unknown-id-12345`);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.code).toBe('NOT_FOUND');
    expect(typeof body.message).toBe('string');
  });

  test('custom cp_ persona returns full report with custom persona data', async ({ request }) => {
    const runId = Date.now();
    const personaName = `E2E Report Persona ${runId}`;
    // Create a custom persona
    const createRes = await request.post(`${BASE}/api/personas`, {
      data: {
        name: personaName,
        capital: 7_000_000,
        riskTolerance: 'moderate',
        investorType: 'retail',
      },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created.id).toMatch(/^cp_/);

    try {
      // Fetch defense report with the cp_ id
      const reportRes = await request.get(`${BASE}/api/defense-report?persona=${created.id}`);
      expect(reportRes.status()).toBe(200);
      const report = await reportRes.json();
      expect(report.persona.id).toBe(created.id);
      expect(report.persona.name).toBe(personaName);
      expect(report.persona.capitalLabel).toBe('$7M');
      expect(report.persona.deployConfig).toBeDefined();
      expect(typeof report.persona.deployConfig.immediateDefensivePct).toBe('number');
      // Report shape preserved for custom personas
      expect(report).toHaveProperty('stressScore');
      expect(report).toHaveProperty('regime');
      expect(report).toHaveProperty('tickers');
      expect(report).toHaveProperty('signals');
      expect(report.signals).toHaveLength(5);
    } finally {
      // Always cleanup to keep personas.json tidy between runs
      await request.delete(`${BASE}/api/personas/${created.id}`);
    }
  });

  test('has 5 signal domains', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    expect(body.signals).toHaveLength(5);
    const names = body.signals.map(s => s.shortName);
    expect(names).toEqual(['Vol', 'Macro', 'Credit', 'Micro', 'Position']);
    for (const sig of body.signals) {
      expect(sig.score).toBeGreaterThanOrEqual(0);
      expect(sig.score).toBeLessThanOrEqual(100);
      expect(sig.subSignals.length).toBeGreaterThanOrEqual(3);
    }
  });

  test('has 4 historical analogs sorted by similarity', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    expect(body.historicalAnalogs).toHaveLength(4);
    for (let i = 1; i < body.historicalAnalogs.length; i++) {
      expect(body.historicalAnalogs[i - 1].similarity).toBeGreaterThanOrEqual(body.historicalAnalogs[i].similarity);
    }
  });

  test('has 30-day stress history', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    expect(body.stressHistory).toHaveLength(30);
    const lastEntry = body.stressHistory[body.stressHistory.length - 1];
    expect(lastEntry.score).toBe(body.stressScore.score);
  });

  test('has 4 market insights', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    expect(body.insights).toHaveLength(4);
    const ids = body.insights.map(i => i.id);
    expect(ids).toContain('helium-crisis');
    expect(ids).toContain('uranium-squeeze');
  });

  test('tickers include key market indicators', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    const symbols = body.tickers.map(t => t.symbol);
    expect(symbols).toContain('SPY');
    expect(symbols).toContain('QQQ');
    expect(symbols).toContain('^VIX');
    expect(symbols).toContain('HYG');
    expect(symbols).toContain('GLD');
  });

  test('regime is one of the valid regimes', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    const validRegimes = ['Trending Calm', 'Late Compression', 'Active Deterioration', 'Dislocation', 'Crisis'];
    expect(validRegimes).toContain(body.regime);
  });

  test('action tier is valid', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    const validTiers = ['Monitor', 'Prepare', 'Hedge', 'De-risk', 'Hold for Recovery'];
    expect(validTiers).toContain(body.actionTier);
  });

  test('sentiment is BULLISH, NEUTRAL, or BEARISH', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/defense-report`)).json();
    expect(['BULLISH', 'NEUTRAL', 'BEARISH']).toContain(body.marketData.sentiment);
  });
});

// ─── API: Live Quotes ────────────────────────────────────────────────────────

test.describe('API: Quotes', () => {
  test('GET /api/quotes returns tracked symbols', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes`);
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body).toHaveProperty('quotes');
    expect(body.quotes).toHaveProperty('SPY');
    expect(body.quotes.SPY.price).toBeGreaterThan(0);
  });

  test('GET /api/quotes?symbols=AAPL,MSFT returns specific stocks', async ({ request }) => {
    const res = await request.get(`${BASE}/api/quotes?symbols=AAPL,MSFT`);
    const body = await res.json();
    expect(body.quotes).toHaveProperty('AAPL');
    expect(body.quotes).toHaveProperty('MSFT');
    expect(body.quotes.AAPL.price).toBeGreaterThan(100);
    expect(body.quotes.MSFT.price).toBeGreaterThan(100);
  });

  test('quotes include price, change, changePercent', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/quotes?symbols=AAPL`)).json();
    const aapl = body.quotes.AAPL;
    expect(aapl).toHaveProperty('price');
    expect(aapl).toHaveProperty('change');
    expect(aapl).toHaveProperty('changePercent');
    expect(aapl).toHaveProperty('prevClose');
  });
});

// ─── API: Custom Portfolios ──────────────────────────────────────────────────

test.describe('API: Portfolios', () => {
  test('POST /api/portfolios creates a portfolio', async ({ request }) => {
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'E2E Test Portfolio',
        holdings: [
          { ticker: 'AAPL', weight: 0.4, name: 'Apple Inc', drawdownBeta: 1.2 },
          { ticker: 'MSFT', weight: 0.3, name: 'Microsoft', drawdownBeta: 1.1 },
          { ticker: 'CASH', weight: 0.3, name: 'Cash', drawdownBeta: 0.0 },
        ],
      },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.name).toBe('E2E Test Portfolio');
    expect(body.holdings).toHaveLength(3);
    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('createdAt');
    testPortfolioId = body.id;
  });

  test('GET /api/portfolios lists all portfolios', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/portfolios`)).json();
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
  });

  test('GET /api/portfolios/:id returns specific portfolio', async ({ request }) => {
    // First create one to get an ID
    const createRes = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Fetch Test',
        holdings: [{ ticker: 'SPY', weight: 1.0, name: 'S&P 500', drawdownBeta: 1.0 }],
      },
    });
    const created = await createRes.json();

    const res = await request.get(`${BASE}/api/portfolios/${created.id}`);
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.name).toBe('Fetch Test');
  });

  test('PUT /api/portfolios/:id updates a portfolio', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Update Test',
        holdings: [{ ticker: 'SPY', weight: 1.0, name: 'S&P 500', drawdownBeta: 1.0 }],
      },
    });
    const created = await createRes.json();

    const res = await request.put(`${BASE}/api/portfolios/${created.id}`, {
      data: { name: 'Updated Name' },
    });
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.name).toBe('Updated Name');
  });

  test('DELETE /api/portfolios/:id deletes a portfolio', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Delete Test',
        holdings: [{ ticker: 'SPY', weight: 1.0, name: 'S&P 500', drawdownBeta: 1.0 }],
      },
    });
    const created = await createRes.json();

    const delRes = await request.delete(`${BASE}/api/portfolios/${created.id}`);
    expect(delRes.ok()).toBe(true);

    const getRes = await request.get(`${BASE}/api/portfolios/${created.id}`);
    expect(getRes.status()).toBe(404);
  });

  test('POST rejects portfolio with weights != 1.0', async ({ request }) => {
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Bad Weights',
        holdings: [
          { ticker: 'SPY', weight: 0.5, name: 'S&P 500' },
          { ticker: 'QQQ', weight: 0.3, name: 'Nasdaq' },
        ],
      },
    });
    expect(res.status()).toBe(400);
  });

  test('POST rejects portfolio without name', async ({ request }) => {
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: {
        holdings: [{ ticker: 'SPY', weight: 1.0 }],
      },
    });
    expect(res.status()).toBe(400);
  });

  test('POST rejects portfolio without holdings', async ({ request }) => {
    const res = await request.post(`${BASE}/api/portfolios`, {
      data: { name: 'No Holdings' },
    });
    expect(res.status()).toBe(400);
  });

  test('GET /api/portfolios/:id/stress-test returns stress analysis', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/portfolios`, {
      data: {
        name: 'Stress Test Portfolio',
        holdings: [
          { ticker: 'QQQ', weight: 0.6, name: 'Nasdaq', drawdownBeta: 1.4 },
          { ticker: 'GLD', weight: 0.4, name: 'Gold', drawdownBeta: -0.1 },
        ],
      },
    });
    const created = await createRes.json();

    const res = await request.get(`${BASE}/api/portfolios/${created.id}/stress-test`);
    expect(res.ok()).toBe(true);
    const body = await res.json();

    expect(body).toHaveProperty('stressScore');
    expect(body).toHaveProperty('estimatedPortfolioDrawdown');
    expect(body).toHaveProperty('hedgeRatio');
    expect(body).toHaveProperty('riskRating');
    expect(['LOW', 'MODERATE', 'HIGH']).toContain(body.riskRating);
    expect(body.hedgeRatio).toBeGreaterThan(0); // Gold is a hedge
    expect(body.portfolio.holdings[0]).toHaveProperty('currentPrice');
    expect(body.portfolio.holdings[0]).toHaveProperty('dayChange');
    expect(body.portfolio.holdings[0]).toHaveProperty('estimatedDrawdown');
  });

  test('stress-test returns 404 for non-existent portfolio', async ({ request }) => {
    const res = await request.get(`${BASE}/api/portfolios/nonexistent/stress-test`);
    expect(res.status()).toBe(404);
  });
});

// ─── API: Watchlists ─────────────────────────────────────────────────────────

test.describe('API: Watchlists', () => {
  test('POST /api/watchlists creates a watchlist', async ({ request }) => {
    const res = await request.post(`${BASE}/api/watchlists`, {
      data: { name: 'E2E Watchlist', symbols: ['AAPL', 'MSFT', 'GOOGL'] },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.name).toBe('E2E Watchlist');
    expect(body.symbols).toHaveLength(3);
    testWatchlistId = body.id;
  });

  test('GET /api/watchlists lists all watchlists', async ({ request }) => {
    const body = await (await request.get(`${BASE}/api/watchlists`)).json();
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
  });

  test('GET /api/watchlists/:id returns watchlist with live quotes', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/watchlists`, {
      data: { name: 'Quote Test', symbols: ['NVDA', 'TSLA'] },
    });
    const created = await createRes.json();

    const res = await request.get(`${BASE}/api/watchlists/${created.id}`);
    expect(res.ok()).toBe(true);
    const body = await res.json();

    expect(body).toHaveProperty('quotes');
    expect(body.quotes).toHaveLength(2);
    expect(body.quotes[0]).toHaveProperty('price');
    expect(body.quotes[0].price).toBeGreaterThan(0);
  });

  test('PUT /api/watchlists/:id updates symbols', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/watchlists`, {
      data: { name: 'Update Test WL', symbols: ['AAPL'] },
    });
    const created = await createRes.json();

    const res = await request.put(`${BASE}/api/watchlists/${created.id}`, {
      data: { symbols: ['AAPL', 'MSFT', 'AMZN'] },
    });
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.symbols).toHaveLength(3);
  });

  test('DELETE /api/watchlists/:id deletes a watchlist', async ({ request }) => {
    const createRes = await request.post(`${BASE}/api/watchlists`, {
      data: { name: 'Delete WL', symbols: ['AAPL'] },
    });
    const created = await createRes.json();

    const delRes = await request.delete(`${BASE}/api/watchlists/${created.id}`);
    expect(delRes.ok()).toBe(true);

    const getRes = await request.get(`${BASE}/api/watchlists/${created.id}`);
    expect(getRes.status()).toBe(404);
  });

  test('POST rejects watchlist without name', async ({ request }) => {
    const res = await request.post(`${BASE}/api/watchlists`, {
      data: { symbols: ['AAPL'] },
    });
    expect(res.status()).toBe(400);
  });

  test('POST rejects watchlist without symbols', async ({ request }) => {
    const res = await request.post(`${BASE}/api/watchlists`, {
      data: { name: 'No Symbols' },
    });
    expect(res.status()).toBe(400);
  });

  test('deduplicates and uppercases symbols', async ({ request }) => {
    const res = await request.post(`${BASE}/api/watchlists`, {
      data: { name: 'Dedup Test', symbols: ['aapl', 'AAPL', 'msft'] },
    });
    const body = await res.json();
    expect(body.symbols).toHaveLength(2);
    expect(body.symbols).toContain('AAPL');
    expect(body.symbols).toContain('MSFT');
  });
});

// ─── Frontend: Dashboard Rendering ──────────────────────────────────────────

test.describe('Frontend: Dashboard', () => {
  test('homepage loads without JS errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);

    expect(errors).toHaveLength(0);
    await expect(page.locator('#root')).not.toBeEmpty();
  });

  test('displays APDS branding', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    const text = await page.textContent('body');
    expect(text).toContain('APDS');
  });

  test('displays live stress score', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    const text = await page.textContent('body');
    expect(text).toContain('Stress');
  });

  test('displays live ticker bar with real prices', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    const text = await page.textContent('body');
    expect(text).toContain('SPY');
    expect(text).toContain('QQQ');
    expect(text).toContain('VIX');
  });

  test('displays current regime', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    const text = await page.textContent('body');
    const regimes = ['Trending Calm', 'Late Compression', 'Active Deterioration', 'Dislocation', 'Crisis'];
    expect(regimes.some(r => text.includes(r))).toBe(true);
  });

  test('displays AI Analysis section', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(await page.textContent('body')).toContain('AI Analysis');
  });

  test('displays signal domain overview', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(await page.textContent('body')).toContain('Signal Domain');
  });

  test('sidebar navigation present', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    const text = await page.textContent('body');
    expect(text).toContain('Summary');
    expect(text).toContain('Analysis');
    expect(text).toContain('Action');
    expect(text).toContain('Deploy');
    expect(text).toContain('Insights');
  });

  test('displays recovery estimate', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(await page.textContent('body')).toContain('Recovery');
  });

  test('displays contributing factors', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(await page.textContent('body')).toContain('Contributing Factors');
  });

  test('no console errors during operation', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(5000);
    expect(consoleErrors).toHaveLength(0);
  });

  test('displays Retail Investor persona by default', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(await page.textContent('body')).toContain('Retail Investor');
  });
});

// ─── Frontend: Navigation ───────────────────────────────────────────────────

test.describe('Frontend: Navigation', () => {
  test('sidebar nav items are clickable without crashing', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);

    const analysisLink = page.locator('text=Analysis').first();
    if (await analysisLink.isVisible()) {
      await analysisLink.click();
      await page.waitForTimeout(1000);
    }
    expect(errors).toHaveLength(0);
  });

  test('catch-all route serves SPA index.html', async ({ request }) => {
    const res = await request.get(`${BASE}/nonexistent-route`);
    expect(res.ok()).toBe(true);
    const text = await res.text();
    expect(text).toContain('<div id="root">');
  });
});

// ─── Frontend: Responsive ───────────────────────────────────────────────────

test.describe('Frontend: Responsive', () => {
  test('renders on mobile (375x812)', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(errors).toHaveLength(0);
    await expect(page.locator('#root')).not.toBeEmpty();
    await ctx.close();
  });

  test('renders on tablet (768x1024)', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(errors).toHaveLength(0);
    await expect(page.locator('#root')).not.toBeEmpty();
    await ctx.close();
  });

  test('renders on wide desktop (1920x1080)', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    expect(errors).toHaveLength(0);
    await expect(page.locator('#root')).not.toBeEmpty();
    await ctx.close();
  });
});
