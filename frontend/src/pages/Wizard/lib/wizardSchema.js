/*
 * Zod schemas — per-step validation + master AnswersSchema.
 *
 * P-WZ-2: WIZARD_SCHEMA_VERSION is the discriminator for stored draft
 * compatibility. Bump on breaking shape changes; loadDraft auto-discards
 * mismatched drafts.
 */

import { z } from 'zod';

export const WIZARD_SCHEMA_VERSION = 1;

// ─── Per-step schemas ───────────────────────────────────────────────────────

export const StepAgeSchema = z.object({
  age: z.enum(['18-29', '30-44', '45-59', '60+']),
});

export const StepCapitalSchema = z
  .object({
    capital: z.union([
      z.literal(10000),
      z.literal(100000),
      z.literal(1000000),
      z.literal(10000000),
      z.literal(100000000),
      z.literal(1000000000),
      z.literal('custom'),
    ]),
    customCapital: z.number().int().min(1000).optional(),
  })
  .refine(
    (data) =>
      data.capital !== 'custom' ||
      (typeof data.customCapital === 'number' && data.customCapital >= 1000),
    { message: 'Custom amount must be at least $1,000', path: ['customCapital'] }
  );

export const StepHorizonSchema = z.object({
  horizon: z.enum(['short', 'medium', 'long']),
});

export const StepDownturnSchema = z.object({
  downturn: z.enum(['sell', 'hold', 'buy_more']),
});

export const StepGoalSchema = z.object({
  goal: z.enum(['retirement', 'house', 'education', 'wealth_building', 'income']),
});

export const StepRetirementHorizonSchema = z
  .object({
    retirementHorizon: z.union([z.literal('40y'), z.literal('30y'), z.literal('custom')]),
    customRetirementHorizon: z.number().int().min(1).max(80).optional(),
  })
  .refine(
    (data) =>
      data.retirementHorizon !== 'custom' || typeof data.customRetirementHorizon === 'number',
    { message: 'Enter a number between 1 and 80', path: ['customRetirementHorizon'] }
  );

export const StepInvestorTypeSchema = z.object({
  investorType: z.enum(['retail', 'institutional']),
});

export const StepExperienceSchema = z.object({
  experience: z.enum(['none', 'some', 'extensive']),
});

// ─── Master schema — all answers ────────────────────────────────────────────
// retirementHorizon is optional (only present for age=18-29 branching).

export const AnswersSchema = z.object({
  age: z.enum(['18-29', '30-44', '45-59', '60+']),
  capital: z.union([
    z.literal(10000),
    z.literal(100000),
    z.literal(1000000),
    z.literal(10000000),
    z.literal(100000000),
    z.literal(1000000000),
    z.literal('custom'),
  ]),
  customCapital: z.number().int().min(1000).optional(),
  horizon: z.enum(['short', 'medium', 'long']),
  downturn: z.enum(['sell', 'hold', 'buy_more']),
  goal: z.enum(['retirement', 'house', 'education', 'wealth_building', 'income']),
  retirementHorizon: z
    .union([z.literal('40y'), z.literal('30y'), z.literal('custom')])
    .optional(),
  customRetirementHorizon: z.number().int().min(1).max(80).optional(),
  investorType: z.enum(['retail', 'institutional']),
  experience: z.enum(['none', 'some', 'extensive']),
});
