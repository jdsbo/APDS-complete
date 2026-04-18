import { useState } from 'react';
import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import { CAPITAL_OPTIONS, Q2_HEADING, Q2_DESCRIPTION } from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepCapital({ answers, onAnswer, onNext, onBack, validationError }) {
  const [customError, setCustomError] = useState(null);
  const isCustom = answers.capital === 'custom';
  const hasValidValue =
    answers.capital !== undefined &&
    (answers.capital !== 'custom' ||
      (typeof answers.customCapital === 'number' && answers.customCapital >= 1000));

  function handleCapitalChange(value) {
    onAnswer('capital', value);
    if (value !== 'custom') {
      onAnswer('customCapital', undefined);
      setCustomError(null);
    }
  }

  function handleCustomInput(e) {
    const raw = e.target.value;
    if (raw === '') {
      onAnswer('customCapital', undefined);
      setCustomError(null);
      return;
    }
    const v = parseInt(raw, 10);
    if (Number.isFinite(v) && v >= 1000) {
      onAnswer('customCapital', v);
      setCustomError(null);
    } else {
      onAnswer('customCapital', Number.isNaN(v) ? undefined : v);
      setCustomError('Capital must be at least $1,000');
    }
  }

  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="capital"
        options={CAPITAL_OPTIONS}
        value={answers.capital}
        onChange={handleCapitalChange}
        label={Q2_HEADING}
        description={Q2_DESCRIPTION}
        error={validationError}
      />
      {isCustom && (
        <div className={layoutStyles.customInput}>
          <label htmlFor="custom-capital">Enter amount in USD</label>
          <input
            id="custom-capital"
            type="number"
            min={1000}
            step={100}
            placeholder="Enter amount in USD"
            value={answers.customCapital ?? ''}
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
