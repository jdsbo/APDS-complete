import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import { DOWNTURN_OPTIONS, Q4_HEADING, Q4_DESCRIPTION } from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepDownturn({ answers, onAnswer, onNext, onBack, validationError }) {
  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="downturn"
        options={DOWNTURN_OPTIONS}
        value={answers.downturn}
        onChange={(v) => onAnswer('downturn', v)}
        label={Q4_HEADING}
        description={Q4_DESCRIPTION}
        error={validationError}
      />
      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!answers.downturn}>
          Next
        </Button>
      </div>
    </div>
  );
}
