import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import { HORIZON_OPTIONS, Q3_HEADING, Q3_DESCRIPTION } from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepHorizon({ answers, onAnswer, onNext, onBack, validationError }) {
  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="horizon"
        options={HORIZON_OPTIONS}
        value={answers.horizon}
        onChange={(v) => onAnswer('horizon', v)}
        label={Q3_HEADING}
        description={Q3_DESCRIPTION}
        error={validationError}
      />
      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!answers.horizon}>
          Next
        </Button>
      </div>
    </div>
  );
}
