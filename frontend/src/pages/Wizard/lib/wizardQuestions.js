/*
 * Wizard question definitions — VERBATIM from 08-CONTEXT.md decisions block + 08-02 plan
 * <wizard_questions_locked>. Do NOT change wording, options, or order.
 *
 * Each option is { value, label } plus optional `input` shape for the custom variant
 * (capital + retirementHorizon both have a 'custom' option that triggers a numeric input).
 */

// ─── Q1 Age ──────────────────────────────────────────────────────────────────
export const Q1_HEADING = 'What is your age?';
export const Q1_DESCRIPTION = 'We use age to suggest an appropriate risk profile.';

export const AGE_OPTIONS = [
  { value: '18-29', label: '18 to 29' },
  { value: '30-44', label: '30 to 44' },
  { value: '45-59', label: '45 to 59' },
  { value: '60+', label: '60 or older' },
];

// ─── Q2 Capital ──────────────────────────────────────────────────────────────
export const Q2_HEADING = 'How much capital are you investing?';
export const Q2_DESCRIPTION = 'Approximate values are fine.';

export const CAPITAL_OPTIONS = [
  { value: 10000, label: '$10,000' },
  { value: 100000, label: '$100,000' },
  { value: 1000000, label: '$1,000,000' },
  { value: 10000000, label: '$10 million' },
  { value: 100000000, label: '$100 million' },
  { value: 1000000000, label: '$1 billion or more' },
  {
    value: 'custom',
    label: 'Custom amount',
    input: { type: 'number', min: 1000, step: 100, placeholder: 'Enter amount in USD' },
  },
];

// ─── Q3 Horizon ──────────────────────────────────────────────────────────────
export const Q3_HEADING = 'What is your investment horizon?';
export const Q3_DESCRIPTION = 'How long until you plan to use these funds?';

export const HORIZON_OPTIONS = [
  { value: 'short', label: 'Short — less than 5 years' },
  { value: 'medium', label: 'Medium — 5 to 15 years' },
  { value: 'long', label: 'Long — more than 15 years' },
];

// ─── Q4 Downturn ─────────────────────────────────────────────────────────────
export const Q4_HEADING = 'If your portfolio dropped 30% in a month, what would you do?';
export const Q4_DESCRIPTION = 'Pick the answer closest to your honest reaction.';

export const DOWNTURN_OPTIONS = [
  { value: 'sell', label: 'Sell most or all to avoid further loss' },
  { value: 'hold', label: 'Hold and wait for recovery' },
  { value: 'buy_more', label: 'Buy more at lower prices' },
];

// ─── Q5 Goal ─────────────────────────────────────────────────────────────────
export const Q5_HEADING = 'What is your primary goal?';
export const Q5_DESCRIPTION = '';

export const GOAL_OPTIONS = [
  { value: 'retirement', label: 'Retirement' },
  { value: 'house', label: 'Buying a house' },
  { value: 'education', label: 'Education' },
  { value: 'wealth_building', label: 'Long-term wealth building' },
  { value: 'income', label: 'Income generation' },
];

// ─── Q5.1 Retirement Horizon (conditional, age=18-29 only) ───────────────────
export const Q5_1_HEADING = 'How many years until you plan to retire?';
export const Q5_1_DESCRIPTION = '';

export const RETIREMENT_HORIZON_OPTIONS = [
  { value: '40y', label: 'About 40 years' },
  { value: '30y', label: 'About 30 years' },
  {
    value: 'custom',
    label: 'Other',
    input: { type: 'number', min: 1, max: 80, placeholder: 'Years until retirement' },
  },
];

// ─── Q6 Investor Type ────────────────────────────────────────────────────────
export const Q6_HEADING = 'Which best describes you?';
export const Q6_DESCRIPTION = '';

export const INVESTOR_TYPE_OPTIONS = [
  { value: 'retail', label: 'Retail (individual investor)' },
  { value: 'institutional', label: 'Institutional (firm or fund)' },
];

// ─── Q7 Experience ───────────────────────────────────────────────────────────
export const Q7_HEADING = 'How much investment experience do you have?';
export const Q7_DESCRIPTION = "Choosing 'Extensive' will set your investor type to Institutional.";

export const EXPERIENCE_OPTIONS = [
  { value: 'none', label: 'None — this is new to me' },
  { value: 'some', label: 'Some — I have invested before' },
  { value: 'extensive', label: 'Extensive — I work in finance or invest professionally' },
];
