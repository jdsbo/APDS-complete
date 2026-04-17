import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let tmpDir;
let createPortfolio, getPortfolio, getPortfolios,
    updatePortfolio, deletePortfolio,
    createWatchlist, getWatchlist,
    updateWatchlist, deleteWatchlist;

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
  const store = await import('../src/services/portfolioStore.js');
  createPortfolio = store.createPortfolio;
  getPortfolio    = store.getPortfolio;
  getPortfolios   = store.getPortfolios;
  updatePortfolio = store.updatePortfolio;
  deletePortfolio = store.deletePortfolio;
  createWatchlist = store.createWatchlist;
  getWatchlist    = store.getWatchlist;
  updateWatchlist = store.updateWatchlist;
  deleteWatchlist = store.deleteWatchlist;
});

after(async () => {
  delete process.env.APDS_DATA_DIR;
  await rm(tmpDir, { recursive: true, force: true });
});

const validHoldings = [
  { ticker: 'SPY', weight: 0.6, name: 'S&P 500' },
  { ticker: 'GLD', weight: 0.4, name: 'Gold' },
];

describe('Portfolio CRUD', () => {
  it('getPortfolios returns [] when no file exists', async () => {
    const result = await getPortfolios();
    assert.deepEqual(result, []);
  });

  it('createPortfolio returns portfolio with id, createdAt, updatedAt', async () => {
    const p = await createPortfolio({ name: 'Test Portfolio', holdings: validHoldings });
    assert.ok(p.id.startsWith('pf_'));
    assert.equal(p.name, 'Test Portfolio');
    assert.equal(p.holdings.length, 2);
    assert.ok(typeof p.createdAt === 'string');
    assert.ok(typeof p.updatedAt === 'string');
  });

  it('getPortfolio retrieves by id', async () => {
    const created = await createPortfolio({ name: 'Fetch Me', holdings: validHoldings });
    const found = await getPortfolio(created.id);
    assert.equal(found.name, 'Fetch Me');
    assert.equal(found.id, created.id);
  });

  it('getPortfolio returns null for unknown id', async () => {
    const result = await getPortfolio('nonexistent-id');
    assert.equal(result, null);
  });

  it('updatePortfolio updates name', async () => {
    const created = await createPortfolio({ name: 'Original', holdings: validHoldings });
    const updated = await updatePortfolio(created.id, { name: 'Updated Name' });
    assert.equal(updated.name, 'Updated Name');
    assert.equal(updated.createdAt, created.createdAt);
  });

  it('updatePortfolio throws NotFoundError for unknown id', async () => {
    await assert.rejects(
      () => updatePortfolio('not-a-real-id', { name: 'X' }),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });

  it('deletePortfolio removes the entry', async () => {
    const created = await createPortfolio({ name: 'Delete Me', holdings: validHoldings });
    await deletePortfolio(created.id);
    const result = await getPortfolio(created.id);
    assert.equal(result, null);
  });

  it('deletePortfolio throws NotFoundError for unknown id', async () => {
    await assert.rejects(
      () => deletePortfolio('ghost-id'),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });

  it('createPortfolio throws ValidationError when weights != 1.0', async () => {
    await assert.rejects(
      () => createPortfolio({ name: 'Bad Weights', holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'QQQ', weight: 0.3 }] }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });

  it('createPortfolio succeeds when weights sum within 0.01 tolerance', async () => {
    const p = await createPortfolio({
      name: 'Near 1.0',
      holdings: [{ ticker: 'SPY', weight: 0.6005 }, { ticker: 'GLD', weight: 0.3995 }],
    });
    assert.ok(p.id);
  });
});

describe('Watchlist CRUD', () => {
  it('createWatchlist deduplicates and uppercases symbols', async () => {
    const w = await createWatchlist({ name: 'Tech', symbols: ['aapl', 'AAPL', 'msft'] });
    assert.equal(w.symbols.length, 2);
    assert.ok(w.symbols.includes('AAPL'));
    assert.ok(w.symbols.includes('MSFT'));
  });

  it('getWatchlist returns watchlist by id', async () => {
    const created = await createWatchlist({ name: 'My List', symbols: ['NVDA'] });
    const found = await getWatchlist(created.id);
    assert.equal(found.name, 'My List');
  });

  it('getWatchlist returns null for unknown id', async () => {
    assert.equal(await getWatchlist('unknown'), null);
  });

  it('updateWatchlist updates symbols', async () => {
    const created = await createWatchlist({ name: 'WL', symbols: ['AAPL'] });
    await updateWatchlist(created.id, { symbols: ['AAPL', 'MSFT', 'AMZN'] });
    const found = await getWatchlist(created.id);
    assert.equal(found.symbols.length, 3);
  });

  it('updateWatchlist throws NotFoundError for unknown id', async () => {
    await assert.rejects(
      () => updateWatchlist('ghost', { name: 'X' }),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });

  it('deleteWatchlist removes the entry', async () => {
    const created = await createWatchlist({ name: 'Del WL', symbols: ['SPY'] });
    await deleteWatchlist(created.id);
    assert.equal(await getWatchlist(created.id), null);
  });

  it('deleteWatchlist throws NotFoundError for unknown id', async () => {
    await assert.rejects(
      () => deleteWatchlist('phantom'),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});
