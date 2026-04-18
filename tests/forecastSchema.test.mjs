// ─── forecastSchema unit tests ──────────────────────────────────────────────
// W-4 revision: runs ceiling lowered from 10000 → 2000.
// Validates the Zod schema for /api/forecast/* query params.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { forecastQuerySchema, HORIZON_CONFIG } from '../src/schemas/forecastSchema.js';

describe('forecastQuerySchema', () => {
  test('accepts all horizon enum values', () => {
    for (const h of ['1y', '5y', '10y', '20y']) {
      assert.doesNotThrow(() => forecastQuerySchema.parse({ horizon: h }));
    }
  });

  test('rejects invalid horizon', () => {
    assert.throws(() => forecastQuerySchema.parse({ horizon: '2y' }));
    assert.throws(() => forecastQuerySchema.parse({ horizon: '100y' }));
  });

  test('horizon is required', () => {
    assert.throws(() => forecastQuerySchema.parse({}));
  });

  test('seed accepts integer string (query params are strings)', () => {
    assert.doesNotThrow(() => forecastQuerySchema.parse({ horizon: '5y', seed: '42' }));
  });

  test('seed rejects negative and non-numeric strings', () => {
    assert.throws(() => forecastQuerySchema.parse({ horizon: '5y', seed: 'abc' }));
    assert.throws(() => forecastQuerySchema.parse({ horizon: '5y', seed: '-1' }));
  });

  test('runs bounds 100–2000 (W-4 lowered ceiling)', () => {
    assert.doesNotThrow(() => forecastQuerySchema.parse({ horizon: '5y', runs: '100' }));
    assert.doesNotThrow(() => forecastQuerySchema.parse({ horizon: '5y', runs: '2000' }));
    assert.throws(() => forecastQuerySchema.parse({ horizon: '5y', runs: '50' }));
    assert.throws(() => forecastQuerySchema.parse({ horizon: '5y', runs: '3000' }), /2000|runs/);
  });

  test('coerces seed and runs strings to integers', () => {
    const parsed = forecastQuerySchema.parse({ horizon: '5y', seed: '42', runs: '500' });
    assert.equal(parsed.seed, 42);
    assert.equal(parsed.runs, 500);
    assert.equal(typeof parsed.seed, 'number');
    assert.equal(typeof parsed.runs, 'number');
  });
});

describe('HORIZON_CONFIG', () => {
  test('exposes all four horizons', () => {
    for (const h of ['1y', '5y', '10y', '20y']) {
      assert.ok(HORIZON_CONFIG[h], `missing horizon config for ${h}`);
      assert.ok(Number.isInteger(HORIZON_CONFIG[h].steps));
      assert.ok(HORIZON_CONFIG[h].steps > 0);
    }
  });

  test('1y uses daily steps (252), 5y/10y/20y use monthly steps', () => {
    assert.equal(HORIZON_CONFIG['1y'].steps, 252);
    assert.equal(HORIZON_CONFIG['1y'].stepSize, 'daily');
    assert.equal(HORIZON_CONFIG['5y'].steps, 60);
    assert.equal(HORIZON_CONFIG['5y'].stepSize, 'monthly');
    assert.equal(HORIZON_CONFIG['10y'].steps, 120);
    assert.equal(HORIZON_CONFIG['20y'].steps, 240);
  });
});
