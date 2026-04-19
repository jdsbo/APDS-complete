/*
 * Zod schemas — per-step validation + master AnswersSchema.
 *
 * P-WZ-2: WIZARD_SCHEMA_VERSION is the discriminator for stored draft
 * compatibility. Bump on breaking shape changes; loadDraft auto-discards
 * mismatched drafts.
 */

import { z } from 'zod';

/*
 * Bumped 1 → 2 in Phase 10 plan 10-02 (PHLD-04 — optional holdings answer).
 * Stale v1 drafts are discarded by Zustand persist `migrate` in appStore.js
 * AND by loadDraft() in draftPersistence.js on rehydrate.
 */
export const WIZARD_SCHEMA_VERSION = 2;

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

// ─── StepHoldings (PHLD-04 — optional wizard customization) ─────────────────
// Matches backend src/schemas/holdingSchema.js row shape exactly: ticker is a
// non-empty string up to 10 chars; weight is in [0, 1]. The step-level shape
// wraps the optional array so safeParse({}) and safeParse({holdings: [...]})
// both succeed — the commit flow treats missing holdings as "use fallback".
export const StepHoldingsSchema = z.object({
  holdings: z
    .array(
      z.object({
        ticker: z.string().min(1, 'Ticker is required').max(10, 'Ticker too long'),
        weight: z.number().min(0, 'Weight must be >= 0').max(1, 'Weight must be <= 1'),
      })
    )
    .optional(),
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
