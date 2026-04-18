import { RadioGroup } from '../../../components/RadioGroup/RadioGroup.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import {
  INVESTOR_TYPE_OPTIONS,
  Q6_HEADING,
  Q6_DESCRIPTION,
} from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepInvestorType({ answers, onAnswer, onNext, onBack, validationError }) {
  return (
    <div className={layoutStyles.step}>
      <RadioGroup
        name="investorType"
        options={INVESTOR_TYPE_OPTIONS}
        value={answers.investorType}
        onChange={(v) => onAnswer('investorType', v)}
        label={Q6_HEADING}
        description={Q6_DESCRIPTION || undefined}
        error={validationError}
      />
      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!answers.investorType}>
          Next
        </Button>
      </div>
    </div>
  );
}
