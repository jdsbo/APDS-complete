// ─── stressEngine Unit Tests ───────────────────────────────────────────────────
// TDD tests for computeStressScore, computeRegime, and buildSignals.
// Uses node:test built-in runner with boundary inputs from formula analysis.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeStressScore, computeRegime, buildSignals } from '../src/services/stressEngine.js';

// Helper: full quotes object with all four symbols at given VIX, all changePercent=0
const flat = (vix) => ({
  '^VIX': { price: vix, changePercent: 0 },
  SPY:    { changePercent: 0 },
  HYG:    { changePercent: 0 },
  GLD:    { changePercent: 0 },
});

// ─── computeStressScore ────────────────────────────────────────────────────────

describe('computeStressScore', () => {
  it('returns 0 for VIX=12 all flat', () => {
    assert.equal(computeStressScore(flat(12)), 0);
  });

  it('returns 0 for VIX=0 explicit (negative vixScore clamped to 0)', () => {
    assert.equal(
      computeStressScore({
        '^VIX': { price: 0, changePercent: 0 },
        SPY:    { changePercent: 0 },
        HYG:    { changePercent: 0 },
        GLD:    { changePercent: 0 },
      }),
      0
    );
  });

  it('caps vixScore at 50 for VIX=80 (all other signals 0)', () => {
    assert.equal(computeStressScore(flat(80)), 50);
  });

  it('returns 14 for empty quotes (VIX defaults to 20)', () => {
    // VIX=20: ((20-12)/28)*50 = 14.28... → Math.round = 14
    assert.equal(computeStressScore({}), 14);
  });

  it('returns 100 at maximum stress inputs', () => {
    // vixScore=50, spyScore=25, credScore=15, gldScore=10 → 100
    assert.equal(
      computeStressScore({
        '^VIX': { price: 80, changePercent: 0 },
        SPY:    { changePercent: -5 },
        HYG:    { changePercent: -1.875 },
        GLD:    { changePercent: 5 },
      }),
      100
    );
  });

  it('returns 32 for VIX=30 only (all others at defaults)', () => {
    // ((30-12)/28)*50 = 32.14... → Math.round = 32
    assert.equal(computeStressScore({ '^VIX': { price: 30 } }), 32);
  });

  it('positive SPY and negative GLD contribute 0 to stress score', () => {
    // SPY +2% → spyScore = max(0, -2*5) = 0
    // HYG +1% → credScore = max(0, -1*8) = 0
    // GLD -2% → gldScore = max(0, -2*2) = 0
    // VIX=12 → vixScore = 0
    assert.equal(
      computeStressScore({
        '^VIX': { price: 12, changePercent: 0 },
        SPY:    { changePercent: 2 },
        HYG:    { changePercent: 1 },
        GLD:    { changePercent: -2 },
      }),
      0
    );
  });
});

// ─── computeRegime ─────────────────────────────────────────────────────────────

describe('computeRegime', () => {
  const cases = [
    [0,   'Trending Calm'],
    [19,  'Trending Calm'],
    [20,  'Late Compression'],
    [39,  'Late Compression'],
    [40,  'Active Deterioration'],
    [59,  'Active Deterioration'],
    [60,  'Dislocation'],
    [79,  'Dislocation'],
    [80,  'Crisis'],
    [100, 'Crisis'],
  ];

  for (const [score, expected] of cases) {
    it(`score ${score} → '${expected}'`, () => {
      assert.equal(computeRegime(score), expected);
    });
  }
});

// ─── buildSignals ──────────────────────────────────────────────────────────────

describe('buildSignals', () => {
  it('returns an array of exactly 5 signals', () => {
    assert.equal(buildSignals({}).length, 5);
  });

  it('shortNames are in order: Vol, Macro, Credit, Micro, Position', () => {
    assert.deepEqual(
      buildSignals({}).map((s) => s.shortName),
      ['Vol', 'Macro', 'Credit', 'Micro', 'Position']
    );
  });

  it('all top-level scores are integers in [0, 100]', () => {
    for (const s of buildSignals(flat(20))) {
      assert.ok(Number.isInteger(s.score), `${s.shortName} score must be an integer`);
      assert.ok(s.score >= 0 && s.score <= 100, `${s.shortName} score must be in [0,100], got ${s.score}`);
    }
  });

  it('each signal has exactly 4 subSignals', () => {
    for (const s of buildSignals({})) {
      assert.equal(s.subSignals.length, 4, `${s.shortName} must have 4 subSignals`);
    }
  });

  it('buildSignals({}) produces valid structure with no errors', () => {
    const signals = buildSignals({});
    assert.equal(signals.length, 5);
    assert.ok(typeof signals[0].description === 'string', 'first signal description must be a string');
  });

  it('Vol signal score is capped at 100 for VIX=80', () => {
    // ((80-12)/28)*100 = 242.86 → Math.round = 243 → Math.min(100, 243) = 100
    const [vol] = buildSignals(flat(80));
    assert.equal(vol.score, 100);
  });
});
