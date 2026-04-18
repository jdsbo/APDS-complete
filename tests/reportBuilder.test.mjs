import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let tmpDir;
let buildReport, resolvePersona, createPersona;

const EXPECTED_REPORT_KEYS = [
  'timestamp', 'persona', 'stressScore', 'regime', 'velocity', 'velocityReading',
  'actionTier', 'topFactors', 'portfolioImpact', 'severity', 'regimeTransitions',
  'tickers', 'marketData', 'signals', 'historicalAnalogs', 'stressHistory',
  'recovery', 'holdings', 'insights', 'dataQuality',
];

before(async () => {
  tmpDir = await mkdtemp(path.join(tmpdir(), 'apds-report-test-'));
  process.env.APDS_DATA_DIR = tmpDir;
  const report = await import('../src/services/reportBuilder.js');
  const resolver = await import('../src/services/personaResolver.js');
  const store = await import('../src/services/personaStore.js');
  buildReport     = report.buildReport;
  resolvePersona  = resolver.resolvePersona;
  createPersona   = store.createPersona;
});

after(async () => {
  delete process.env.APDS_DATA_DIR;
  await rm(tmpDir, { recursive: true, force: true });
});

function assertFullReportShape(report) {
  for (const key of EXPECTED_REPORT_KEYS) {
    assert.ok(key in report, `report missing key: ${key}`);
  }
  assert.ok(report.persona, 'persona is truthy');
  assert.ok(report.persona.id, 'persona has id');
  assert.ok(report.persona.name, 'persona has name');
  assert.ok(report.persona.deployConfig, 'persona has deployConfig');
  assert.ok(Array.isArray(report.tickers), 'tickers is array');
  assert.ok(Array.isArray(report.holdings), 'holdings is array');
  assert.ok(typeof report.stressScore.score === 'number', 'stressScore.score is number');
}

describe('buildReport — preset personas (unchanged behavior, Success Criterion #5)', () => {
  it('retail: returns full report shape with persona.name = Retail Investor', async () => {
    const report = await buildReport('retail');
    assertFullReportShape(report);
    assert.equal(report.persona.id, 'retail');
    assert.equal(report.persona.name, 'Retail Investor');
  });

  it('blackrock: returns full report with persona.name = BlackRock', async () => {
    const report = await buildReport('blackrock');
    assertFullReportShape(report);
    assert.equal(report.persona.id, 'blackrock');
    assert.equal(report.persona.name, 'BlackRock');
  });

  it('jpm: returns full report with persona.name = JPMorgan', async () => {
    const report = await buildReport('jpm');
    assertFullReportShape(report);
    assert.equal(report.persona.id, 'jpm');
    assert.equal(report.persona.name, 'JPMorgan');
  });

  it('backward compat: buildReport called without overridePersona works exactly as before', async () => {
    const a = await buildReport('retail');          // no second arg
    const b = await buildReport('retail', null);    // explicit null
    const c = await buildReport('retail', undefined); // explicit undefined
    assert.equal(a.persona.id, 'retail');
    assert.equal(b.persona.id, 'retail');
    assert.equal(c.persona.id, 'retail');
  });
});

describe('buildReport — overridePersona (Success Criterion #4)', () => {
  it('uses overridePersona when supplied, ignoring PERSONAS lookup', async () => {
    const custom = await createPersona({
      name: 'My Custom Fund',
      capital: 5_000_000,
      riskTolerance: 'moderate',
      investorType: 'retail',
    });
    const report = await buildReport(custom.id, custom);
    assertFullReportShape(report);
    assert.equal(report.persona.id, custom.id, 'persona comes from override');
    assert.equal(report.persona.name, 'My Custom Fund');
    assert.ok(report.persona.deployConfig, 'override persona preserves deployConfig');
  });

  it('report shape for custom persona matches preset report shape', async () => {
    const custom = await createPersona({
      name: 'Shape Check Fund',
      capital: 2_000_000,
      riskTolerance: 'aggressive',
      investorType: 'institutional',
    });
    const presetReport = await buildReport('retail');
    const customReport = await buildReport(custom.id, custom);
    // Same top-level keys
    assert.deepEqual(Object.keys(presetReport).sort(), Object.keys(customReport).sort());
  });

  it('override wins even when personaId happens to be a preset key', async () => {
    // Edge case: if an override is passed, it takes precedence over the preset lookup.
    // This is the contract — the route layer is responsible for passing the correct pair.
    const overridden = { id: 'retail', name: 'OVERRIDDEN', deployConfig: { immediateDefensivePct: 1 } };
    const report = await buildReport('retail', overridden);
    assert.equal(report.persona.name, 'OVERRIDDEN');
  });

  it('holdings remain PRESET_HOLDINGS.retail for custom personas (scoped decision)', async () => {
    const custom = await createPersona({
      name: 'Holdings Check Fund',
      capital: 1e6,
      riskTolerance: 'conservative',
      investorType: 'retail',
    });
    const report = await buildReport(custom.id, custom);
    // Custom persona has no preset holdings, so buildReport falls through to retail's cash template.
    assert.ok(Array.isArray(report.holdings));
    // Retail holdings contain CASH at weight 1.0
    assert.ok(report.holdings.some(h => h.ticker === 'CASH'), 'falls back to retail CASH-only template');
  });
});

describe('buildReport — end-to-end with resolvePersona (integration)', () => {
  it('resolvePersona + buildReport works for preset ids', async () => {
    const persona = await resolvePersona('retail');
    const report = await buildReport('retail', persona);
    assertFullReportShape(report);
    assert.equal(report.persona.id, 'retail');
  });

  it('resolvePersona + buildReport works for custom ids', async () => {
    const created = await createPersona({
      name: 'E2E Fund', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
    });
    const persona = await resolvePersona(created.id);
    const report = await buildReport(created.id, persona);
    assertFullReportShape(report);
    assert.equal(report.persona.id, created.id);
    assert.equal(report.persona.name, 'E2E Fund');
  });
});
