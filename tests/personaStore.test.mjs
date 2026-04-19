import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let tmpDir;
let createPersona, getPersona, getPersonas, updatePersona, deletePersona, DEPLOY_TEMPLATES;

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-persona-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
  const store = await import('../src/services/personaStore.js');
  createPersona    = store.createPersona;
  getPersona       = store.getPersona;
  getPersonas      = store.getPersonas;
  updatePersona    = store.updatePersona;
  deletePersona    = store.deletePersona;
  DEPLOY_TEMPLATES = store.DEPLOY_TEMPLATES;
});

after(async () => {
  delete process.env.APDS_DATA_DIR;
  await rm(tmpDir, { recursive: true, force: true });
});

describe('DEPLOY_TEMPLATES', () => {
  it('exports three templates with all 9 deployConfig fields each', () => {
    assert.ok(DEPLOY_TEMPLATES.conservative);
    assert.ok(DEPLOY_TEMPLATES.moderate);
    assert.ok(DEPLOY_TEMPLATES.aggressive);
    const keys = ['immediateDefensivePct','initialEquityPct','broadeningPct','reservePct','bondTarget','goldTarget','equityTarget','cashTarget','intlTarget'];
    for (const template of Object.values(DEPLOY_TEMPLATES)) {
      for (const key of keys) {
        assert.equal(typeof template[key], 'number', `template missing ${key}`);
      }
    }
  });
});

describe('Persona CRUD', () => {
  it('getPersonas returns [] when no file exists', async () => {
    const result = await getPersonas();
    assert.deepEqual(result, []);
  });

  it('createPersona generates cp_-prefixed id and full deployConfig', async () => {
    const p = await createPersona({ name: 'Alpha Fund', capital: 5_000_000, riskTolerance: 'conservative', investorType: 'retail' });
    assert.ok(p.id.startsWith('cp_'), `id should start with cp_, got: ${p.id}`);
    assert.equal(p.name, 'Alpha Fund');
    assert.equal(p.capital, 5_000_000);
    assert.equal(p.riskTolerance, 'conservative');
    assert.equal(p.investorType, 'retail');
    assert.deepEqual(p.deployConfig, DEPLOY_TEMPLATES.conservative);
    assert.equal(p.capitalLabel, '$5M');
    assert.ok(typeof p.createdAt === 'string');
    assert.ok(typeof p.updatedAt === 'string');
  });

  it('createPersona with riskTolerance=moderate uses moderate template', async () => {
    const p = await createPersona({ name: 'Beta Fund', capital: 2_500_000, riskTolerance: 'moderate', investorType: 'retail' });
    assert.deepEqual(p.deployConfig, DEPLOY_TEMPLATES.moderate);
  });

  it('createPersona with riskTolerance=aggressive uses aggressive template', async () => {
    const p = await createPersona({ name: 'Gamma Fund', capital: 10_000_000, riskTolerance: 'aggressive', investorType: 'institutional' });
    assert.deepEqual(p.deployConfig, DEPLOY_TEMPLATES.aggressive);
  });

  it('createPersona produces an independent deployConfig copy per persona', async () => {
    const a = await createPersona({ name: 'Iso A', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    const b = await createPersona({ name: 'Iso B', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    // Mutating one must not affect the other
    a.deployConfig.immediateDefensivePct = 999;
    assert.notEqual(b.deployConfig.immediateDefensivePct, 999);
    assert.notEqual(DEPLOY_TEMPLATES.conservative.immediateDefensivePct, 999);
  });

  it('capitalLabel formats millions as $XM and billions as $XB', async () => {
    const m = await createPersona({ name: 'Cap M', capital: 1_500_000, riskTolerance: 'moderate', investorType: 'retail' });
    assert.equal(m.capitalLabel, '$1.5M');
    const b = await createPersona({ name: 'Cap B', capital: 2_400_000_000, riskTolerance: 'conservative', investorType: 'institutional' });
    assert.equal(b.capitalLabel, '$2.4B');
  });

  it('getPersona retrieves by id', async () => {
    const created = await createPersona({ name: 'Fetch Me', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    const found = await getPersona(created.id);
    assert.equal(found.id, created.id);
    assert.equal(found.name, 'Fetch Me');
  });

  it('getPersona returns null for unknown id', async () => {
    const result = await getPersona('cp_does-not-exist');
    assert.equal(result, null);
  });

  it('createPersona rejects duplicate name (case-insensitive) with ValidationError', async () => {
    await createPersona({ name: 'Unique One', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    await assert.rejects(
      () => createPersona({ name: 'UNIQUE ONE', capital: 2e6, riskTolerance: 'moderate', investorType: 'retail' }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });

  it('updatePersona updates name and refreshes updatedAt', async () => {
    const created = await createPersona({ name: 'Original Name', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    const before = created.updatedAt;
    await new Promise(r => setTimeout(r, 5));
    const updated = await updatePersona(created.id, { name: 'New Name' });
    assert.equal(updated.name, 'New Name');
    assert.equal(updated.createdAt, created.createdAt);
    assert.notEqual(updated.updatedAt, before);
  });

  it('updatePersona with new riskTolerance re-derives deployConfig', async () => {
    const created = await createPersona({ name: 'Risk Change', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    const updated = await updatePersona(created.id, { riskTolerance: 'aggressive' });
    assert.equal(updated.riskTolerance, 'aggressive');
    assert.deepEqual(updated.deployConfig, DEPLOY_TEMPLATES.aggressive);
  });

  it('updatePersona returns the fresh constructed object (not indexed from array)', async () => {
    const created = await createPersona({ name: 'Return Test', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    const returned = await updatePersona(created.id, { name: 'Renamed' });
    const reloaded = await getPersona(created.id);
    assert.equal(returned.name, 'Renamed');
    assert.equal(reloaded.name, 'Renamed');
  });

  it('updatePersona throws ValidationError for preset id "retail"', async () => {
    await assert.rejects(
      () => updatePersona('retail', { name: 'Hacked' }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });

  it('updatePersona throws ValidationError for preset id "blackrock"', async () => {
    await assert.rejects(
      () => updatePersona('blackrock', { capital: 1 }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });

  it('updatePersona throws NotFoundError for unknown custom id', async () => {
    await assert.rejects(
      () => updatePersona('cp_ghost-id', { name: 'X' }),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });

  it('deletePersona removes the entry', async () => {
    const created = await createPersona({ name: 'Delete Me', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    await deletePersona(created.id);
    const result = await getPersona(created.id);
    assert.equal(result, null);
  });

  it('deletePersona throws ValidationError for preset id "jpm"', async () => {
    await assert.rejects(
      () => deletePersona('jpm'),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });

  it('deletePersona throws NotFoundError for unknown custom id', async () => {
    await assert.rejects(
      () => deletePersona('cp_phantom'),
      (err) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});

describe('Persona Holdings CRUD (PHLD-01 service layer)', () => {
  it('createPersona accepts holdings, persists to data file', async () => {
    const p = await createPersona({
      name: 'H-Alpha', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
      holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }],
    });
    assert.ok(Array.isArray(p.holdings));
    assert.equal(p.holdings.length, 2);
    assert.equal(p.holdings[0].ticker, 'SPY');

    // Reload from disk to confirm persistence (defensive check)
    const reloaded = await getPersona(p.id);
    assert.ok(Array.isArray(reloaded.holdings));
    assert.equal(reloaded.holdings[0].ticker, 'SPY');
  });

  it('createPersona rejects holdings whose weights do not sum to 1.0 ± 0.01', async () => {
    await assert.rejects(
      () => createPersona({
        name: 'H-BadSum', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'TLT', weight: 0.4 }],
      }),
      (err) => {
        assert.equal(err.statusCode, 422);
        assert.match(err.message, /1\.0/, 'error message mentions 1.0 target');
        return true;
      }
    );
  });

  it('createPersona rejects empty holdings array (sum is 0)', async () => {
    await assert.rejects(
      () => createPersona({
        name: 'H-Empty', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
        holdings: [],
      }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });

  it('createPersona without holdings persists NO holdings field', async () => {
    const p = await createPersona({
      name: 'H-Absent', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
    });
    assert.equal(p.holdings, undefined, 'returned object has no holdings');
    const reloaded = await getPersona(p.id);
    assert.ok(!Object.prototype.hasOwnProperty.call(reloaded, 'holdings'), 'reloaded record has no holdings key');
  });

  it('updatePersona with new holdings patch replaces the field', async () => {
    const p = await createPersona({
      name: 'H-PatchA', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
    });
    const updated = await updatePersona(p.id, {
      holdings: [{ ticker: 'GLD', weight: 0.3 }, { ticker: 'TLT', weight: 0.7 }],
    });
    assert.equal(updated.holdings.length, 2);
    assert.equal(updated.holdings[0].ticker, 'GLD');
  });

  it('updatePersona with holdings: null clears the field back to fallback chain', async () => {
    const p = await createPersona({
      name: 'H-Clear', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
    });
    const cleared = await updatePersona(p.id, { holdings: null });
    assert.equal(cleared.holdings, undefined, 'returned object has no holdings after clear');
    const reloaded = await getPersona(p.id);
    assert.ok(!Object.prototype.hasOwnProperty.call(reloaded, 'holdings'), 'reloaded record has no holdings key after clear');
  });

  it('weight-sum tolerance — 1.005 passes, 1.02 fails', async () => {
    const ok = await createPersona({
      name: 'H-Tol-OK', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
      holdings: [{ ticker: 'SPY', weight: 0.605 }, { ticker: 'TLT', weight: 0.400 }], // sum 1.005
    });
    assert.ok(ok.holdings);

    await assert.rejects(
      () => createPersona({
        name: 'H-Tol-FAIL', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
        holdings: [{ ticker: 'SPY', weight: 0.62 }, { ticker: 'TLT', weight: 0.40 }], // sum 1.02
      }),
      (err) => { assert.equal(err.statusCode, 422); return true; }
    );
  });
});
