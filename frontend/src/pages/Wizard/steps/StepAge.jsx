import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import { AGE_OPTIONS, Q1_HEADING, Q1_DESCRIPTION } from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepAge({ answers, onAnswer, onNext, onBack, validationError, isFirstStep }) {
  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="age"
        options={AGE_OPTIONS}
        value={answers.age}
        onChange={(v) => onAnswer('age', v)}
        label={Q1_HEADING}
        description={Q1_DESCRIPTION}
        error={validationError}
      />
      <div className={layoutStyles.buttonRow}>
        {isFirstStep ? (
          <span />
        ) : (
          <Button variant="secondary" onClick={onBack}>
            Back
          </Button>
        )}
        <Button variant="primary" onClick={onNext} disabled={!answers.age}>
          Next
        </Button>
      </div>
    </div>
  );
}
