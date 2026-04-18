import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import {
  EXPERIENCE_OPTIONS,
  Q7_HEADING,
  Q7_DESCRIPTION,
} from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepExperience({ answers, onAnswer, onNext, onBack, validationError }) {
  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="experience"
        options={EXPERIENCE_OPTIONS}
        value={answers.experience}
        onChange={(v) => onAnswer('experience', v)}
        label={Q7_HEADING}
        description={Q7_DESCRIPTION}
        error={validationError}
      />
      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!answers.experience}>
          Next
        </Button>
      </div>
    </div>
  );
}
