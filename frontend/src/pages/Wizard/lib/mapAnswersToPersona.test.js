import { describe, it, expect } from 'vitest';
import {
  mapAnswersToPersona,
  deriveRiskTolerance,
  deriveInvestorType,
} from './mapAnswersToPersona.js';

/*
 * P-WZ-1 acceptance test: 5 canonical archetypes MUST produce 5 distinct
 * { riskTolerance, capital, investorType } triples. Trivial all-moderate
 * mapping would fail the Set-size assertion.
 */

describe('mapAnswersToPersona', () => {
  const archetypes = [
    {
      name: 'young aggressive',
      answers: {
        age: '18-29',
        capital: 100000,
        horizon: 'long',
        downturn: 'buy_more',
        goal: 'wealth_building',
        investorType: 'retail',
        experience: 'some',
        retirementHorizon: '40y',
      },
    },
    {
      name: 'pre-retiree conservative',
      answers: {
        age: '60+',
        capital: 1000000,
        horizon: 'short',
        downturn: 'sell',
        goal: 'retirement',
        investorType: 'retail',
        experience: 'none',
      },
    },
    {
      name: 'mid-career moderate',
      answers: {
        age: '30-44',
        capital: 100000,
        horizon: 'medium',
        downturn: 'hold',
        goal: 'house',
        investorType: 'retail',
        experience: 'some',
      },
    },
    {
      name: 'institutional moderate',
      answers: {
        age: '45-59',
        capital: 10000000,
        horizon: 'long',
        downturn: 'hold',
        goal: 'wealth_building',
        investorType: 'institutional',
        experience: 'extensive',
      },
    },
    {
      name: 'old aggressive clamped',
      answers: {
        age: '60+',
        capital: 1000000,
        horizon: 'long',
        downturn: 'buy_more',
        goal: 'wealth_building',
        investorType: 'retail',
        experience: 'some',
      },
    },
  ];

  it('produces 5 distinct {riskTolerance, capital, investorType} triples (P-WZ-1)', () => {
    const triples = archetypes.map((a) => {
      const { riskTolerance, capital, investorType } = mapAnswersToPersona(a.answers);
      return JSON.stringify([riskTolerance, capital, investorType]);
    });
    const unique = new Set(triples);
    expect(unique.size).toBe(5);
  });

  it('archetype 1: young aggressive -> aggressive risk', () => {
    const result = mapAnswersToPersona(archetypes[0].answers);
    expect(result.riskTolerance).toBe('aggressive');
    expect(result.capital).toBe(100000);
    expect(result.investorType).toBe('retail');
  });

  it('archetype 2: pre-retiree conservative -> conservative', () => {
    const result = mapAnswersToPersona(archetypes[1].answers);
    expect(result.riskTolerance).toBe('conservative');
  });

  it('archetype 3: mid-career moderate -> moderate retail', () => {
    const result = mapAnswersToPersona(archetypes[2].answers);
    expect(result.riskTolerance).toBe('moderate');
    expect(result.investorType).toBe('retail');
  });

  it('archetype 4: extensive experience overrides Q6 to institutional', () => {
    const result = mapAnswersToPersona(archetypes[3].answers);
    expect(result.investorType).toBe('institutional');
    expect(result.riskTolerance).toBe('moderate');
  });

  it('archetype 5: age 60+ clamps aggressive -> moderate', () => {
    const result = mapAnswersToPersona(archetypes[4].answers);
    expect(result.riskTolerance).toBe('moderate');
  });

  it('custom capital is passed through', () => {
    const result = mapAnswersToPersona({
      age: '30-44',
      capital: 'custom',
      customCapital: 750000,
      horizon: 'medium',
      downturn: 'hold',
      goal: 'house',
      investorType: 'retail',
      experience: 'none',
    });
    expect(result.capital).toBe(750000);
  });

  it('derives a non-empty name string containing "Portfolio"', () => {
    const result = mapAnswersToPersona(archetypes[2].answers);
    expect(result.name).toMatch(/Portfolio/);
    expect(result.name.length).toBeGreaterThan(5);
  });

  it('derives recognizable name for each archetype', () => {
    expect(mapAnswersToPersona(archetypes[0].answers).name).toBe(
      'My Aggressive Wealth Building Portfolio'
    );
    expect(mapAnswersToPersona(archetypes[1].answers).name).toBe(
      'My Conservative Retirement Portfolio'
    );
    expect(mapAnswersToPersona(archetypes[2].answers).name).toBe(
      'My Moderate House Portfolio'
    );
  });
});

describe('deriveRiskTolerance', () => {
  it('downturn=sell -> conservative regardless of horizon', () => {
    expect(deriveRiskTolerance({ age: '30-44', downturn: 'sell', horizon: 'long' })).toBe(
      'conservative'
    );
    expect(deriveRiskTolerance({ age: '30-44', downturn: 'sell', horizon: 'short' })).toBe(
      'conservative'
    );
  });

  it('downturn=buy_more + horizon=long -> aggressive (when age < 60)', () => {
    expect(deriveRiskTolerance({ age: '30-44', downturn: 'buy_more', horizon: 'long' })).toBe(
      'aggressive'
    );
  });

  it('age=60+ caps aggressive at moderate', () => {
    expect(deriveRiskTolerance({ age: '60+', downturn: 'buy_more', horizon: 'long' })).toBe(
      'moderate'
    );
  });

  it('default fallback is moderate', () => {
    expect(deriveRiskTolerance({ age: '30-44', downturn: 'hold', horizon: 'medium' })).toBe(
      'moderate'
    );
  });
});

describe('deriveInvestorType', () => {
  it('extensive experience -> institutional override', () => {
    expect(deriveInvestorType({ investorType: 'retail', experience: 'extensive' })).toBe(
      'institutional'
    );
  });

  it('non-extensive experience preserves Q6 answer', () => {
    expect(deriveInvestorType({ investorType: 'retail', experience: 'some' })).toBe('retail');
    expect(deriveInvestorType({ investorType: 'institutional', experience: 'none' })).toBe(
      'institutional'
    );
  });
});
