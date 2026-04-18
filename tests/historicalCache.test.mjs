// ─── historicalCache unit tests ─────────────────────────────────────────────
// Exercises disk persistence + 24h TTL + partial cache + log-return computation.
// Uses dependency injection (fetcher option) to avoid hitting Yahoo Finance.
// APDS_DATA_DIR is overridden to a tmpdir per test for isolation.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

describe('historicalCache', () => {
  let tmpDataDir;
  let originalDataDir;

  beforeEach(() => {
    tmpDataDir = mkdtempSync(path.join(tmpdir(), 'apds-historical-'));
    originalDataDir = process.env.APDS_DATA_DIR;
    process.env.APDS_DATA_DIR = tmpDataDir;
  });
  afterEach(() => {
    rmSync(tmpDataDir, { recursive: true, force: true });
    if (originalDataDir === undefined) delete process.env.APDS_DATA_DIR;
    else process.env.APDS_DATA_DIR = originalDataDir;
  });

  test('fetches from Yahoo and persists cache on first call', async () => {
    let fetchCount = 0;
    const stubFetcher = async () => {
      fetchCount++;
      // Simulated 5-year daily prices (1260 close values → 1259 returns)
      return Array.from({ length: 1260 }, (_, i) => 100 + Math.sin(i / 50) * 10);
    };
    const { getHistoricalReturns } = await import(`../src/services/historicalCache.js?t=${Date.now()}a`);
    const result = await getHistoricalReturns(['SPY'], { fetcher: stubFetcher });
    assert.equal(fetchCount, 1);
    assert.ok(Array.isArray(result.SPY));
    assert.ok(result.SPY.length >= 1000, `expected >= 1000 returns, got ${result.SPY.length}`);
    assert.ok(existsSync(path.join(tmpDataDir, 'historical-cache.json')));

    const diskCache = JSON.parse(readFileSync(path.join(tmpDataDir, 'historical-cache.json'), 'utf-8'));
    assert.ok(typeof diskCache.fetchedAt === 'number');
    assert.ok(Array.isArray(diskCache.symbols.SPY));
  });

  test('second call within TTL uses cached data (no re-fetch)', async () => {
    let fetchCount = 0;
    const stubFetcher = async () => {
      fetchCount++;
      return Array.from({ length: 1260 }, () => 100 + Math.random());
    };
    const mod = await import(`../src/services/historicalCache.js?t=${Date.now()}b`);
    await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher });
    await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher });
    assert.equal(fetchCount, 1, 'Second call should use cache');
  });

  test('partial cache fetches only missing symbols', async () => {
    let fetchedSymbols = [];
    const stubFetcher = async (symbol) => {
      fetchedSymbols.push(symbol);
      return Array.from({ length: 1260 }, (_, i) => 100 + i * 0.01);
    };
    const mod = await import(`../src/services/historicalCache.js?t=${Date.now()}c`);
    await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher });
    fetchedSymbols = [];
    await mod.getHistoricalReturns(['SPY', 'QQQ'], { fetcher: stubFetcher });
    assert.deepEqual(fetchedSymbols, ['QQQ']);
  });

  test('returns daily log-returns (length = prices.length - 1, all finite)', async () => {
    const stubFetcher = async () => Array.from({ length: 100 }, (_, i) => 100 + i); // monotonic
    const mod = await import(`../src/services/historicalCache.js?t=${Date.now()}d`);
    const result = await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher });
    assert.equal(result.SPY.length, 99);
    assert.ok(result.SPY.every(r => Number.isFinite(r)));
  });

  test('cache expires when ttlMs elapsed (forces re-fetch)', async () => {
    let fetchCount = 0;
    const stubFetcher = async () => {
      fetchCount++;
      return Array.from({ length: 100 }, (_, i) => 100 + i);
    };
    const mod = await import(`../src/services/historicalCache.js?t=${Date.now()}e`);
    await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher, ttlMs: 1 });
    // Sleep 5ms so ttl expires
    await new Promise(r => setTimeout(r, 5));
    await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher, ttlMs: 1 });
    assert.equal(fetchCount, 2, 'expired cache should trigger re-fetch');
  });

  test('invalidateCache removes cache file', async () => {
    const stubFetcher = async () => Array.from({ length: 100 }, (_, i) => 100 + i);
    const mod = await import(`../src/services/historicalCache.js?t=${Date.now()}f`);
    await mod.getHistoricalReturns(['SPY'], { fetcher: stubFetcher });
    const cacheFile = path.join(tmpDataDir, 'historical-cache.json');
    assert.ok(existsSync(cacheFile), 'cache should exist before invalidate');
    await mod.invalidateCache();
    assert.ok(!existsSync(cacheFile), 'cache file should be deleted after invalidate');
  });
});
