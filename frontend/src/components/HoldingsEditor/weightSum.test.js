import { describe, it, expect } from 'vitest';
import {
  computeWeightSum,
  isWeightSumValid,
  WEIGHT_SUM_TOLERANCE,
} from './weightSum.js';

/*
 * weightSum — pure utility tests. Tolerance MUST match backend
 * src/schemas/holdingSchema.js exactly (0.01) so UI gating cannot
 * pass a payload that server validation rejects.
 */

describe('weightSum', () => {
  it('WEIGHT_SUM_TOLERANCE matches backend tolerance of 0.01', () => {
    expect(WEIGHT_SUM_TOLERANCE).toBe(0.01);
  });

  it('computeWeightSum returns 0 for empty / null / undefined', () => {
    expect(computeWeightSum([])).toBe(0);
    expect(computeWeightSum(null)).toBe(0);
    expect(computeWeightSum(undefined)).toBe(0);
  });

  it('computeWeightSum sums numeric weights', () => {
    expect(computeWeightSum([{ weight: 0.4 }, { weight: 0.6 }])).toBeCloseTo(1.0);
    expect(
      computeWeightSum([{ weight: 0.3 }, { weight: 0.3 }, { weight: 0.3 }])
    ).toBeCloseTo(0.9);
  });

  it('computeWeightSum coerces non-numeric weights to 0 (defensive against bad input)', () => {
    expect(computeWeightSum([{ weight: '0.5' }, { weight: 0.5 }])).toBe(1.0);
    expect(computeWeightSum([{ weight: NaN }, { weight: 0.5 }])).toBe(0.5);
    expect(computeWeightSum([{ weight: null }, { weight: 0.5 }])).toBe(0.5);
  });

  it('isWeightSumValid accepts empty array (fallback semantics)', () => {
    expect(isWeightSumValid([])).toBe(true);
    expect(isWeightSumValid(null)).toBe(true);
    expect(isWeightSumValid(undefined)).toBe(true);
  });

  it('isWeightSumValid accepts sums within tolerance of 1.0', () => {
    expect(isWeightSumValid([{ weight: 1.0 }])).toBe(true);
    expect(isWeightSumValid([{ weight: 0.99 }])).toBe(true);
    expect(isWeightSumValid([{ weight: 1.01 }])).toBe(true);
    expect(
      isWeightSumValid([{ weight: 0.5 }, { weight: 0.5 }])
    ).toBe(true);
  });

  it('isWeightSumValid rejects sums outside tolerance', () => {
    expect(isWeightSumValid([{ weight: 0.98 }])).toBe(false);
    expect(isWeightSumValid([{ weight: 1.02 }])).toBe(false);
    expect(
      isWeightSumValid([{ weight: 0.5 }, { weight: 0.3 }])
    ).toBe(false);
  });
});
