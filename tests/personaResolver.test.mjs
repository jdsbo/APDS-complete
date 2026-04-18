import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let tmpDir;
let resolvePersona, createPersona;

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-resolver-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
  // Import AFTER env var is set so both modules see the same DATA_DIR.
  const resolver = await import('../src/services/personaResolver.js');
  const store = await import('../src/services/personaStore.js');
  resolvePersona = resolver.resolvePersona;
  createPersona  = store.createPersona;
});

after(async () => {
  delete process.env.APDS_DATA_DIR;
  await rm(tmpDir, { recursive: true, force: true });
});

describe('resolvePersona — preset path (zero I/O)', () => {
  it('returns the retail preset with all expected fields', async () => {
    const p = await resolvePersona('retail');
    assert.equal(p.id, 'retail');
    assert.equal(p.name, 'Retail Investor');
    assert.equal(p.investorType, 'retail');
    assert.ok(p.deployConfig, 'preset persona has deployConfig');
  });

  it('returns the blackrock preset', async () => {
    const p = await resolvePersona('blackrock');
    assert.equal(p.id, 'blackrock');
    assert.equal(p.name, 'BlackRock');
    assert.equal(p.investorType, 'institutional');
  });

  it('returns the jpm preset', async () => {
    const p = await resolvePersona('jpm');
    assert.equal(p.id, 'jpm');
    assert.equal(p.name, 'JPMorgan');
  });

  it('resolves preset even with empty store (no personas.json exists)', async () => {
    // Temp dir is empty — no personas.json. Preset path must not require it.
    const p = await resolvePersona('retail');
    assert.equal(p.id, 'retail');
  });
});

describe('resolvePersona — custom path', () => {
  it('returns a custom persona by its cp_ id', async () => {
    const created = await createPersona({
      name: 'Custom One', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
    });
    const resolved = await resolvePersona(created.id);
    assert.equal(resolved.id, created.id);
    assert.equal(resolved.name, 'Custom One');
    assert.ok(resolved.id.startsWith('cp_'));
  });
});

describe('resolvePersona — not found (NO retail fallback, Pitfall 6)', () => {
  it('throws NotFoundError for a missing cp_ id', async () => {
    await assert.rejects(
      () => resolvePersona('cp_missing-id-xyz'),
      (err) => {
        assert.equal(err.statusCode, 404);
        assert.ok(err.message.includes('cp_missing-id-xyz'), `message should include id: ${err.message}`);
        return true;
      }
    );
  });

  it('throws NotFoundError for a non-preset, non-cp_ id', async () => {
    await assert.rejects(
      () => resolvePersona('does-not-exist'),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });

  it('throws NotFoundError for an empty string id', async () => {
    await assert.rejects(
      () => resolvePersona(''),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});
