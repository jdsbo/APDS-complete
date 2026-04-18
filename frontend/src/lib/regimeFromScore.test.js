import { describe, it, expect } from 'vitest';
import { regimeFromScore, REGIME_LABELS } from './regimeFromScore.js';

describe('regimeFromScore', () => {
  it('returns calm for 0-24', () => {
    expect(regimeFromScore(0)).toBe('calm');
    expect(regimeFromScore(15)).toBe('calm');
    expect(regimeFromScore(24)).toBe('calm');
  });

  it('returns elevated for 25-49', () => {
    expect(regimeFromScore(25)).toBe('elevated');
    expect(regimeFromScore(35)).toBe('elevated');
    expect(regimeFromScore(49)).toBe('elevated');
  });

  it('returns high for 50-74', () => {
    expect(regimeFromScore(50)).toBe('high');
    expect(regimeFromScore(60)).toBe('high');
    expect(regimeFromScore(74)).toBe('high');
  });

  it('returns extreme for 75-100', () => {
    expect(regimeFromScore(75)).toBe('extreme');
    expect(regimeFromScore(85)).toBe('extreme');
    expect(regimeFromScore(100)).toBe('extreme');
  });

  it('clamps out-of-range values', () => {
    expect(regimeFromScore(-5)).toBe('calm');
    expect(regimeFromScore(120)).toBe('extreme');
  });

  it('handles non-number input defensively (NaN/undefined falls to calm)', () => {
    expect(regimeFromScore(NaN)).toBe('calm');
    expect(regimeFromScore(undefined)).toBe('calm');
    expect(regimeFromScore(null)).toBe('calm');
  });

  it('REGIME_LABELS maps each regime to a capitalized label', () => {
    expect(REGIME_LABELS.calm).toBe('Calm');
    expect(REGIME_LABELS.elevated).toBe('Elevated');
    expect(REGIME_LABELS.high).toBe('High');
    expect(REGIME_LABELS.extreme).toBe('Extreme');
  });
});
