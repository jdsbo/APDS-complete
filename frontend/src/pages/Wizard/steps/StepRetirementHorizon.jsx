import { useState } from 'react';
import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import {
  RETIREMENT_HORIZON_OPTIONS,
  Q5_1_HEADING,
  Q5_1_DESCRIPTION,
} from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

/*
 * Conditional step — rendered only when age='18-29' (computeStepSequence
 * inserts it between Q5 Goal and Q6 InvestorType per WIZ-04).
 */
export function StepRetirementHorizon({ answers, onAnswer, onNext, onBack, validationError }) {
  const [customError, setCustomError] = useState(null);
  const isCustom = answers.retirementHorizon === 'custom';
  const hasValidValue =
    answers.retirementHorizon !== undefined &&
    (answers.retirementHorizon !== 'custom' ||
      (typeof answers.customRetirementHorizon === 'number' &&
        answers.customRetirementHorizon >= 1 &&
        answers.customRetirementHorizon <= 80));

  function handleChange(value) {
    onAnswer('retirementHorizon', value);
    if (value !== 'custom') {
      onAnswer('customRetirementHorizon', undefined);
      setCustomError(null);
    }
  }

  function handleCustomInput(e) {
    const raw = e.target.value;
    if (raw === '') {
      onAnswer('customRetirementHorizon', undefined);
      setCustomError(null);
      return;
    }
    const v = parseInt(raw, 10);
    if (Number.isFinite(v) && v >= 1 && v <= 80) {
      onAnswer('customRetirementHorizon', v);
      setCustomError(null);
    } else {
      onAnswer('customRetirementHorizon', Number.isNaN(v) ? undefined : v);
      setCustomError('Enter a number between 1 and 80');
    }
  }

  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="retirementHorizon"
        options={RETIREMENT_HORIZON_OPTIONS}
        value={answers.retirementHorizon}
        onChange={handleChange}
        label={Q5_1_HEADING}
        description={Q5_1_DESCRIPTION || undefined}
        error={validationError}
      />
      {isCustom && (
        <div className={layoutStyles.customInput}>
          <label htmlFor="custom-retirement-horizon">Years until retirement</label>
          <input
            id="custom-retirement-horizon"
            type="number"
            min={1}
            max={80}
            placeholder="Years until retirement"
            value={answers.customRetirementHorizon ?? ''}
            onChange={handleCustomInput}
          />
          {customError && (
            <p role="alert" aria-live="polite" className={layoutStyles.inlineError}>
              {customError}
            </p>
          )}
        </div>
      )}
      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!hasValidValue}>
          Next
        </Button>
      </div>
    </div>
  );
}
