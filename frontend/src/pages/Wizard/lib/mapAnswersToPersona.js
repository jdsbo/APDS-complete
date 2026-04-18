/*
 * Pure mapping: wizard answers -> persona POST body fields.
 *
 * P-WZ-1: 5 canonical archetypes MUST produce 5 distinct {riskTolerance,
 * capital, investorType} triples. Trivially returning 'moderate' for every
 * archetype would fail the unit test in mapAnswersToPersona.test.js.
 *
 * Backend computes deployConfig from riskTolerance via DEPLOY_TEMPLATES — the
 * wizard does not send deployConfig. WizardPreview mirrors the template values
 * client-side so the user sees what they'll get before clicking Create.
 */

const GOAL_LABELS = {
  retirement: 'Retirement',
  house: 'House',
  education: 'Education',
  wealth_building: 'Wealth Building',
  income: 'Income',
};

function capitalize(s) {
  if (typeof s !== 'string' || s.length === 0) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Compute risk tolerance from age + downturn reaction + investment horizon.
 * Age 60+ caps the result at 'moderate' (never returns 'aggressive').
 *
 * @param {{ age: string, downturn: string, horizon: string }} answers
 * @returns {'conservative'|'moderate'|'aggressive'}
 */
export function deriveRiskTolerance({ age, downturn, horizon }) {
  // First compute a candidate from downturn + horizon.
  let candidate;
  if (downturn === 'sell') {
    candidate = 'conservative';
  } else if (downturn === 'buy_more' && horizon === 'long') {
    candidate = 'aggressive';
  } else {
    candidate = 'moderate';
  }

  // Age 60+ clamp: never 'aggressive' for older investors.
  if (age === '60+' && candidate === 'aggressive') return 'moderate';
  return candidate;
}

/**
 * Compute investor type. 'extensive' experience overrides Q6 to 'institutional'.
 *
 * @param {{ investorType: string, experience: string }} answers
 * @returns {'retail'|'institutional'}
 */
export function deriveInvestorType({ investorType, experience }) {
  if (experience === 'extensive') return 'institutional';
  return investorType;
}

function deriveCapital({ capital, customCapital }) {
  if (capital === 'custom') return customCapital;
  return capital;
}

function deriveName({ goal, riskTolerance }) {
  const goalLabel = GOAL_LABELS[goal] || 'Portfolio';
  return `My ${capitalize(riskTolerance)} ${goalLabel} Portfolio`;
}

/**
 * Maps wizard answers to the persona POST body the backend expects.
 *
 * Backend schema (src/schemas/personaSchema.js) requires:
 *   { name, capital, riskTolerance, investorType }
 * with optional `description`. Backend derives deployConfig server-side.
 *
 * @param {object} answers Wizard answer object
 * @returns {{ name: string, capital: number, riskTolerance: string, investorType: string }}
 */
export function mapAnswersToPersona(answers) {
  const riskTolerance = deriveRiskTolerance(answers);
  const investorType = deriveInvestorType(answers);
  const capital = deriveCapital(answers);
  const name = deriveName({ goal: answers.goal, riskTolerance });
  return { name, capital, riskTolerance, investorType };
}
