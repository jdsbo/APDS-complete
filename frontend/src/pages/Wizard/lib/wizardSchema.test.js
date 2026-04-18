import { describe, it, expect } from 'vitest';
import {
  AnswersSchema,
  StepAgeSchema,
  StepCapitalSchema,
  StepHorizonSchema,
  StepDownturnSchema,
  StepGoalSchema,
  StepRetirementHorizonSchema,
  StepInvestorTypeSchema,
  StepExperienceSchema,
  WIZARD_SCHEMA_VERSION,
} from './wizardSchema.js';
import { computeStepSequence, BASE_STEPS } from './wizardSteps.js';

describe('wizardSchema', () => {
  it('WIZARD_SCHEMA_VERSION is 1', () => {
    expect(WIZARD_SCHEMA_VERSION).toBe(1);
  });

  it('StepAgeSchema accepts valid age', () => {
    expect(StepAgeSchema.safeParse({ age: '30-44' }).success).toBe(true);
    expect(StepAgeSchema.safeParse({ age: '60+' }).success).toBe(true);
  });

  it('StepAgeSchema rejects invalid age', () => {
    expect(StepAgeSchema.safeParse({ age: 'unknown' }).success).toBe(false);
    expect(StepAgeSchema.safeParse({}).success).toBe(false);
  });

  it('StepCapitalSchema accepts preset value', () => {
    expect(StepCapitalSchema.safeParse({ capital: 1000000 }).success).toBe(true);
    expect(StepCapitalSchema.safeParse({ capital: 1000000000 }).success).toBe(true);
  });

  it('StepCapitalSchema rejects custom without customCapital', () => {
    expect(StepCapitalSchema.safeParse({ capital: 'custom' }).success).toBe(false);
  });

  it('StepCapitalSchema rejects custom with customCapital below 1000', () => {
    expect(
      StepCapitalSchema.safeParse({ capital: 'custom', customCapital: 500 }).success
    ).toBe(false);
  });

  it('StepCapitalSchema accepts custom with customCapital >= 1000', () => {
    expect(
      StepCapitalSchema.safeParse({ capital: 'custom', customCapital: 50000 }).success
    ).toBe(true);
  });

  it('StepHorizonSchema rejects unknown horizon', () => {
    expect(StepHorizonSchema.safeParse({ horizon: 'forever' }).success).toBe(false);
  });

  it('StepDownturnSchema accepts all 3 valid options', () => {
    expect(StepDownturnSchema.safeParse({ downturn: 'sell' }).success).toBe(true);
    expect(StepDownturnSchema.safeParse({ downturn: 'hold' }).success).toBe(true);
    expect(StepDownturnSchema.safeParse({ downturn: 'buy_more' }).success).toBe(true);
  });

  it('StepGoalSchema rejects unknown goal', () => {
    expect(StepGoalSchema.safeParse({ goal: 'private_jet' }).success).toBe(false);
  });

  it('StepRetirementHorizonSchema accepts preset values', () => {
    expect(
      StepRetirementHorizonSchema.safeParse({ retirementHorizon: '40y' }).success
    ).toBe(true);
    expect(
      StepRetirementHorizonSchema.safeParse({ retirementHorizon: '30y' }).success
    ).toBe(true);
  });

  it('StepRetirementHorizonSchema rejects custom without customRetirementHorizon', () => {
    expect(
      StepRetirementHorizonSchema.safeParse({ retirementHorizon: 'custom' }).success
    ).toBe(false);
  });

  it('StepRetirementHorizonSchema accepts custom with valid number', () => {
    expect(
      StepRetirementHorizonSchema.safeParse({
        retirementHorizon: 'custom',
        customRetirementHorizon: 25,
      }).success
    ).toBe(true);
  });

  it('StepInvestorTypeSchema rejects unknown type', () => {
    expect(StepInvestorTypeSchema.safeParse({ investorType: 'retail' }).success).toBe(true);
    expect(StepInvestorTypeSchema.safeParse({ investorType: 'mystery' }).success).toBe(false);
  });

  it('StepExperienceSchema accepts the 3 valid levels', () => {
    expect(StepExperienceSchema.safeParse({ experience: 'extensive' }).success).toBe(true);
    expect(StepExperienceSchema.safeParse({ experience: 'wizard' }).success).toBe(false);
  });

  it('AnswersSchema validates a complete answer set', () => {
    const result = AnswersSchema.safeParse({
      age: '30-44',
      capital: 100000,
      horizon: 'medium',
      downturn: 'hold',
      goal: 'house',
      investorType: 'retail',
      experience: 'some',
    });
    expect(result.success).toBe(true);
  });

  it('AnswersSchema rejects missing age', () => {
    const result = AnswersSchema.safeParse({ horizon: 'medium' });
    expect(result.success).toBe(false);
    expect(result.error.issues.some((i) => i.path.includes('age'))).toBe(true);
  });

  it('AnswersSchema accepts retirementHorizon optionally', () => {
    const withRH = AnswersSchema.safeParse({
      age: '18-29',
      capital: 10000,
      horizon: 'long',
      downturn: 'buy_more',
      goal: 'wealth_building',
      retirementHorizon: '40y',
      investorType: 'retail',
      experience: 'some',
    });
    expect(withRH.success).toBe(true);
  });
});

describe('wizardSteps.computeStepSequence', () => {
  it('returns 8 steps for age=30-44 (no retirement insertion)', () => {
    const steps = computeStepSequence({ age: '30-44' });
    expect(steps).toHaveLength(BASE_STEPS.length);
    expect(steps.find((s) => s.id === 'retirementHorizon')).toBeUndefined();
  });

  it('returns 9 steps for age=18-29 with retirementHorizon between goal and investorType', () => {
    const steps = computeStepSequence({ age: '18-29' });
    expect(steps).toHaveLength(BASE_STEPS.length + 1);
    const ids = steps.map((s) => s.id);
    const goalIdx = ids.indexOf('goal');
    const rhIdx = ids.indexOf('retirementHorizon');
    const investorIdx = ids.indexOf('investorType');
    expect(rhIdx).toBe(goalIdx + 1);
    expect(investorIdx).toBe(rhIdx + 1);
  });

  it('returns 8 steps when age is unanswered (defaults to BASE_STEPS)', () => {
    const steps = computeStepSequence({});
    expect(steps).toHaveLength(BASE_STEPS.length);
  });

  it('preview is the last step in both branches', () => {
    expect(computeStepSequence({ age: '30-44' }).at(-1).id).toBe('preview');
    expect(computeStepSequence({ age: '18-29' }).at(-1).id).toBe('preview');
  });
});
