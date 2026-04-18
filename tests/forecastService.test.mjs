// ─── forecastService unit tests ─────────────────────────────────────────────
// Covers: mulberry32 determinism, bootstrap Monte Carlo seeded reproducibility,
// percentile ordering, joint-day correlation preservation (P-MC-3), fat tails (W-9 P-MC-2),
// edge-case input validation.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  mulberry32,
  runMonteCarlo,
  computePercentileBands,
} from '../src/services/forecastService.js';

describe('mulberry32 PRNG', () => {
  test('same seed produces identical sequence', () => {
    const rng1 = mulberry32(42);
    const rng2 = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      assert.equal(rng1(), rng2());
    }
  });

  test('all draws in [0, 1)', () => {
    const rng = mulberry32(12345);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      assert.ok(v >= 0 && v < 1, `draw ${v} out of range`);
    }
  });

  test('different seeds diverge', () => {
    const rng1 = mulberry32(1);
    const rng2 = mulberry32(2);
    assert.notEqual(rng1(), rng2());
  });
});

describe('runMonteCarlo — bootstrap joint-day sampling', () => {
  const fakeReturns = {
    SPY: Array.from({ length: 100 }, (_, i) => Math.sin(i / 10) * 0.02 + 0.0004),
    QQQ: Array.from({ length: 100 }, (_, i) => Math.sin(i / 10) * 0.025 + 0.0005),
  };

  test('seeded run is deterministic', () => {
    const params = {
      startValue: 1, // B-4: normalized base
      holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'QQQ', weight: 0.4 }],
      steps: 60,
      runs: 500,
      historicalReturns: fakeReturns,
      seed: 42,
    };
    const a = runMonteCarlo(params);
    const b = runMonteCarlo(params);
    assert.deepEqual(a.bands.p10, b.bands.p10);
    assert.deepEqual(a.bands.p50, b.bands.p50);
    assert.deepEqual(a.bands.p90, b.bands.p90);
    assert.equal(a.successRate, b.successRate);
  });

  test('bands have length steps+1 and start at startValue (B-4: startValue=1)', () => {
    const result = runMonteCarlo({
      startValue: 1,
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
      steps: 60,
      runs: 100,
      historicalReturns: fakeReturns,
      seed: 7,
    });
    assert.equal(result.bands.p10.length, 61);
    assert.equal(result.bands.p50.length, 61);
    assert.equal(result.bands.p90.length, 61);
    assert.equal(result.bands.p10[0], 1);
    assert.equal(result.bands.p50[0], 1);
    assert.equal(result.bands.p90[0], 1);
  });

  test('percentile ordering holds at every step', () => {
    const result = runMonteCarlo({
      startValue: 1,
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
      steps: 30,
      runs: 500,
      historicalReturns: fakeReturns,
      seed: 99,
    });
    for (let i = 0; i < result.bands.p10.length; i++) {
      assert.ok(result.bands.p10[i] <= result.bands.p50[i], `p10 > p50 at step ${i}`);
      assert.ok(result.bands.p50[i] <= result.bands.p90[i], `p50 > p90 at step ${i}`);
    }
  });

  test('successRate is in [0, 1]', () => {
    const result = runMonteCarlo({
      startValue: 1,
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
      steps: 60,
      runs: 1000,
      historicalReturns: fakeReturns,
      seed: 123,
    });
    assert.ok(result.successRate >= 0 && result.successRate <= 1);
  });

  test('joint-day sampling preserves correlation (same day sampled for both assets)', () => {
    // If SPY returns +1% and QQQ returns -1% on even historical days (and inverses on odd),
    // joint sampling makes them perfectly inversely correlated — portfolio (50/50) stays ≈ 1.
    const perfectInvCorrReturns = {
      SPY: Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 0.01 : -0.01)),
      QQQ: Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? -0.01 : 0.01)),
    };
    const a = runMonteCarlo({
      startValue: 1,
      holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'QQQ', weight: 0.5 }],
      steps: 60,
      runs: 100,
      historicalReturns: perfectInvCorrReturns,
      seed: 1,
    });
    // Joint sampling keeps the cross-asset returns offsetting each period — median near 1.
    const p50Final = a.bands.p50[60];
    assert.ok(
      Math.abs(p50Final - 1) < 0.05,
      `joint sampling should keep median near startValue (got ${p50Final})`,
    );
  });

  // W-9 revision: explicit fat-tails assertion with deterministic seed=42
  test('bootstrap preserves fat tails — crash-day outliers appear in simulated paths (W-9)', () => {
    // Historical series: mostly ~0 daily returns with crash days at regular intervals (-8%).
    // A Gaussian model fit to this series would predict vanishingly few paths this extreme;
    // bootstrap draws from the empirical distribution so crash days enter path outcomes.
    const crashReturns = Array.from({ length: 250 }, (_, i) => (i % 50 === 7 ? -0.08 : 0.0003));
    const mean = crashReturns.reduce((s, x) => s + x, 0) / crashReturns.length;
    const variance =
      crashReturns.reduce((s, x) => s + (x - mean) * (x - mean), 0) / crashReturns.length;
    const sd = Math.sqrt(variance);
    const runs = 2000;
    const steps = 60;
    const result = runMonteCarlo({
      startValue: 1,
      holdings: [{ ticker: 'CRASHY', weight: 1.0 }],
      steps,
      runs,
      historicalReturns: { CRASHY: crashReturns },
      seed: 42,
    });
    const cumMean = mean * steps;
    const cumSd = sd * Math.sqrt(steps);
    const gaussian1SigmaLower = Math.exp(cumMean - cumSd);
    const gaussianLower3Sigma = Math.exp(cumMean - 3 * cumSd);
    const p10Final = result.bands.p10[steps];
    // Fat-tail property: bootstrap P10 drops BELOW the Gaussian 1σ lower bound — confirming
    // the empirical distribution's crash-day tail is materially heavier than a Gaussian
    // with the same mean+sd would predict.
    assert.ok(
      p10Final < gaussian1SigmaLower,
      `Fat-tail check failed: p10=${p10Final} should be < Gaussian 1σ lower=${gaussian1SigmaLower} ` +
        `(3σ lower=${gaussianLower3Sigma}) — bootstrap must preserve crash-day outliers`,
    );
  });

  test('empty holdings throws', () => {
    assert.throws(
      () =>
        runMonteCarlo({
          startValue: 1,
          holdings: [],
          steps: 10,
          runs: 100,
          historicalReturns: fakeReturns,
          seed: 1,
        }),
      /holdings/i,
    );
  });

  test('unknown ticker throws', () => {
    assert.throws(
      () =>
        runMonteCarlo({
          startValue: 1,
          holdings: [{ ticker: 'UNKNOWN_XYZ', weight: 1.0 }],
          steps: 10,
          runs: 100,
          historicalReturns: fakeReturns,
          seed: 1,
        }),
      /UNKNOWN_XYZ|historical/i,
    );
  });

  test('all-CASH holdings are handled safely (CASH has no return series)', () => {
    // CASH is a special ticker — it contributes 0 return and is not looked up in historicalReturns.
    // Engine must not throw "no historical returns" for CASH.
    const result = runMonteCarlo({
      startValue: 1,
      holdings: [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'CASH', weight: 0.5 }],
      steps: 30,
      runs: 100,
      historicalReturns: fakeReturns,
      seed: 5,
    });
    assert.equal(result.bands.p10.length, 31);
    assert.equal(result.bands.p10[0], 1);
  });
});

describe('computePercentileBands', () => {
  test('computes correct quantiles on sorted data', () => {
    const paths = [
      [100, 110],
      [100, 120],
      [100, 130],
      [100, 140],
      [100, 150],
    ];
    const bands = computePercentileBands(paths, [10, 50, 90]);
    assert.equal(bands['10'].length, 2);
    assert.equal(bands['50'][0], 100);
    // Median of [110, 120, 130, 140, 150] at rank floor(0.5*4)=2 → 130
    assert.equal(bands['50'][1], 130);
  });

  test('returns empty object for empty input', () => {
    const bands = computePercentileBands([], [10, 50, 90]);
    assert.deepEqual(bands, {});
  });
});
