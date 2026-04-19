/*
 * Step sequence logic — pure function over answers.
 *
 * WIZ-04: when age='18-29', insert retirementHorizon step between 'goal' and
 * 'investorType'. Total step count grows from 8 (7 questions + preview) to 9.
 *
 * P-WZ-4: pure on answers means changing age via Back from 30-44 to 18-29
 * dynamically inserts/removes the retirement step on next render — no stale
 * step indices, no duplicated questions.
 */

export const BASE_STEPS = [
  { id: 'age', schemaName: 'StepAgeSchema' },
  { id: 'capital', schemaName: 'StepCapitalSchema' },
  { id: 'horizon', schemaName: 'StepHorizonSchema' },
  { id: 'downturn', schemaName: 'StepDownturnSchema' },
  { id: 'goal', schemaName: 'StepGoalSchema' },
  { id: 'investorType', schemaName: 'StepInvestorTypeSchema' },
  { id: 'experience', schemaName: 'StepExperienceSchema' },
  { id: 'preview', schemaName: null },
  // PHLD-04: holdings step is always present in v2.1, placed AFTER preview.
  // Users see the computed persona first, THEN optionally customize holdings.
  { id: 'holdings', schemaName: 'StepHoldingsSchema' },
];

/**
 * Returns the step sequence for a given answer state.
 *
 * @param {object} answers Current wizard answers (may be partial)
 * @returns {Array<{ id: string, schemaName: string|null }>} Ordered steps
 */
export function computeStepSequence(answers = {}) {
  if (answers.age === '18-29') {
    const steps = [...BASE_STEPS];
    const goalIdx = steps.findIndex((s) => s.id === 'goal');
    return [
      ...steps.slice(0, goalIdx + 1),
      { id: 'retirementHorizon', schemaName: 'StepRetirementHorizonSchema' },
      ...steps.slice(goalIdx + 1),
    ];
  }
  return [...BASE_STEPS];
}
