import { describe, it, expect } from 'vitest';
import { holdingsFromDeployConfig } from './holdingsDefaults.js';

/*
 * holdingsDefaults — frontend mirror of src/services/holdingsDerivation.js.
 *
 * Mirrors backend DEPLOY_TEMPLATES (see src/config/constants.js) so the
 * wizard's pre-populated holdings match what the backend would derive if
 * the user committed WITHOUT customizing. Presenting the computed default
 * in the UI lets users edit rather than start blank.
 */

describe('holdingsFromDeployConfig', () => {
  it('returns [] for missing or unknown riskTolerance', () => {
    expect(holdingsFromDeployConfig({})).toEqual([]);
    expect(holdingsFromDeployConfig({ riskTolerance: 'unknown' })).toEqual([]);
    expect(holdingsFromDeployConfig(null)).toEqual([]);
    expect(holdingsFromDeployConfig(undefined)).toEqual([]);
  });

  it('conservative: SPY 0.30, TLT 0.50, GLD 0.10, CASH 0.10 (no intl)', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'conservative' });
    expect(h).toHaveLength(4);
    expect(h.find((x) => x.ticker === 'SPY').weight).toBeCloseTo(0.30, 2);
    expect(h.find((x) => x.ticker === 'TLT').weight).toBeCloseTo(0.50, 2);
    expect(h.find((x) => x.ticker === 'GLD').weight).toBeCloseTo(0.10, 2);
    expect(h.find((x) => x.ticker === 'CASH').weight).toBeCloseTo(0.10, 2);
    const sum = h.reduce((a, x) => a + x.weight, 0);
    expect(sum).toBeCloseTo(1.0, 2);
  });

  it('moderate: folds 5% intl into SPY (0.55+0.05=0.60)', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'moderate' });
    expect(h.find((x) => x.ticker === 'SPY').weight).toBeCloseTo(0.60, 2);
    expect(h.find((x) => x.ticker === 'TLT').weight).toBeCloseTo(0.30, 2);
    expect(h.find((x) => x.ticker === 'GLD').weight).toBeCloseTo(0.05, 2);
    expect(h.find((x) => x.ticker === 'CASH').weight).toBeCloseTo(0.05, 2);
    const sum = h.reduce((a, x) => a + x.weight, 0);
    expect(sum).toBeCloseTo(1.0, 2);
  });

  it('aggressive: folds 10% intl into SPY (0.75+0.10=0.85); NO cash', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'aggressive' });
    expect(h.find((x) => x.ticker === 'SPY').weight).toBeCloseTo(0.85, 2);
    expect(h.find((x) => x.ticker === 'TLT').weight).toBeCloseTo(0.10, 2);
    expect(h.find((x) => x.ticker === 'GLD').weight).toBeCloseTo(0.05, 2);
    expect(h.find((x) => x.ticker === 'CASH')).toBeUndefined();
    const sum = h.reduce((a, x) => a + x.weight, 0);
    expect(sum).toBeCloseTo(1.0, 2);
  });

  it('does not duplicate SPY rows after intl fold', () => {
    const h = holdingsFromDeployConfig({ riskTolerance: 'moderate' });
    const spyRows = h.filter((x) => x.ticker === 'SPY');
    expect(spyRows).toHaveLength(1);
  });
});
