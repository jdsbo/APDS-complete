import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { importBodySchema, stripServerGeneratedFields, resolveUniqueName } from '../src/schemas/personaImportSchema.js';
import { importLimiter } from '../src/middleware/rateLimiter.js';

describe('importLimiter middleware (PIO-03 rate limit)', () => {
  test('is a middleware function', () => {
    assert.equal(typeof importLimiter, 'function');
  });
});

describe('importBodySchema (PIO-02 envelope validation)', () => {
  test('accepts envelope form { personas: [] }', () => {
    const r = importBodySchema.parse({ personas: [] });
    assert.ok(r);
  });

  test('accepts envelope with schemaVersion / exportedAt / count metadata', () => {
    const r = importBodySchema.parse({
      schemaVersion: 1,
      exportedAt: '2026-04-19T00:00:00Z',
      count: 0,
      personas: [],
    });
    assert.ok(r);
  });

  test('accepts bare array form []', () => {
    const r = importBodySchema.parse([]);
    assert.ok(Array.isArray(r));
  });

  test('rejects personas:"not-an-array"', () => {
    assert.throws(() => importBodySchema.parse({ personas: 'not-an-array' }));
  });

  test('rejects object without personas key and not an array', () => {
    assert.throws(() => importBodySchema.parse({ wrong: 'object' }));
  });

  test('envelope uses z.unknown() inside personas (per-row deferred)', () => {
    // A malformed persona inside the array is NOT rejected at envelope level
    const r = importBodySchema.parse({ personas: [{ garbage: true }, 42, null] });
    assert.ok(r);
  });
});

describe('stripServerGeneratedFields (PIO-02 field stripping)', () => {
  test('removes id/createdAt/updatedAt/capitalLabel/deployConfig; keeps caller-supplied fields', () => {
    const raw = {
      id: 'cp_old-id',
      name: 'N',
      capital: 1e6,
      riskTolerance: 'moderate',
      investorType: 'retail',
      capitalLabel: '$1M',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
      deployConfig: { sabotage: 9999 },
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
      description: 'd',
    };
    const cleaned = stripServerGeneratedFields(raw);
    assert.equal(cleaned.id, undefined);
    assert.equal(cleaned.createdAt, undefined);
    assert.equal(cleaned.updatedAt, undefined);
    assert.equal(cleaned.capitalLabel, undefined);
    assert.equal(cleaned.deployConfig, undefined);
    assert.equal(cleaned.name, 'N');
    assert.equal(cleaned.capital, 1e6);
    assert.equal(cleaned.riskTolerance, 'moderate');
    assert.equal(cleaned.investorType, 'retail');
    assert.equal(cleaned.description, 'd');
    assert.ok(Array.isArray(cleaned.holdings));
  });

  test('returns {} for null input', () => {
    assert.deepEqual(stripServerGeneratedFields(null), {});
  });

  test('returns {} for undefined input', () => {
    assert.deepEqual(stripServerGeneratedFields(undefined), {});
  });

  test('returns {} for empty object input', () => {
    assert.deepEqual(stripServerGeneratedFields({}), {});
  });

  test('does not mutate the original object', () => {
    const raw = { id: 'cp_x', name: 'N' };
    stripServerGeneratedFields(raw);
    assert.equal(raw.id, 'cp_x', 'original still has id (not mutated)');
  });
});

describe('resolveUniqueName (PIO-04 idempotency)', () => {
  test('returns name unchanged when no collision', () => {
    assert.equal(resolveUniqueName('Alpha', ['Beta', 'Gamma']), 'Alpha');
  });

  test('adds (imported) on first collision', () => {
    assert.equal(resolveUniqueName('Alpha', ['Alpha']), 'Alpha (imported)');
  });

  test('adds (imported 2) when (imported) already taken', () => {
    assert.equal(resolveUniqueName('Alpha', ['Alpha', 'Alpha (imported)']), 'Alpha (imported 2)');
  });

  test('adds (imported 3) when 1 and 2 taken', () => {
    assert.equal(
      resolveUniqueName('Alpha', ['Alpha', 'Alpha (imported)', 'Alpha (imported 2)']),
      'Alpha (imported 3)'
    );
  });

  test('case-insensitive collision detection', () => {
    // 'FOO' collides with 'foo' (case-insensitive match via .toLowerCase comparison)
    assert.equal(resolveUniqueName('FOO', ['foo']), 'FOO (imported)');
  });
});
