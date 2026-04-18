import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateEnv } from '../src/config/env.js';

describe('validateEnv — v2.0 additions', () => {
  const savedEnv = {};
  const keys = ['NEWSAPI_KEY', 'SIMULATION_RUNS', 'NEWS_CACHE_TTL_MS', 'NEWS_DAILY_LIMIT', 'HISTORICAL_CACHE_TTL_MS'];

  beforeEach(() => {
    for (const k of keys) { savedEnv[k] = process.env[k]; delete process.env[k]; }
  });
  afterEach(() => {
    for (const k of keys) { if (savedEnv[k] !== undefined) process.env[k] = savedEnv[k]; else delete process.env[k]; }
  });

  test('returns defaults when all optional vars unset', () => {
    const cfg = validateEnv();
    assert.equal(cfg.SIMULATION_RUNS, 1000);
    assert.equal(cfg.NEWS_CACHE_TTL_MS, 1800000);
    assert.equal(cfg.NEWS_DAILY_LIMIT, 95);
    assert.equal(cfg.HISTORICAL_CACHE_TTL_MS, 86400000);
    assert.equal(cfg.NEWSAPI_KEY, undefined);
  });

  test('SIMULATION_RUNS override parses to number', () => {
    process.env.SIMULATION_RUNS = '500';
    assert.equal(validateEnv().SIMULATION_RUNS, 500);
  });

  test('invalid numeric value throws', () => {
    process.env.SIMULATION_RUNS = 'abc';
    assert.throws(() => validateEnv(), /Invalid SIMULATION_RUNS/);
  });

  test('below-minimum value throws', () => {
    process.env.SIMULATION_RUNS = '50';
    assert.throws(() => validateEnv(), /must be >= 100/);
  });

  test('above-maximum value throws (W-4: ceiling is 2000)', () => {
    process.env.SIMULATION_RUNS = '3000';
    assert.throws(() => validateEnv(), /must be <= 2000/);
  });

  test('NEWSAPI_KEY absent does not throw (optional)', () => {
    const cfg = validateEnv();
    assert.equal(cfg.NEWSAPI_KEY, undefined);
  });

  test('NEWSAPI_KEY present is returned', () => {
    process.env.NEWSAPI_KEY = 'test-key';
    assert.equal(validateEnv().NEWSAPI_KEY, 'test-key');
  });
});
