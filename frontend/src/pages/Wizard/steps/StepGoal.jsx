import { Button } from '../../../components/Button/Button.jsx';
import { GOAL_OPTIONS, Q5_HEADING } from '../lib/wizardQuestions.js';
import layoutStyles from './StepLayout.module.css';

export function StepGoal({ answers, onAnswer, onNext, onBack, validationError }) {
  return (
    <div className={layoutStyles.step}>
      <h2 className={layoutStyles.heading}>{Q5_HEADING}</h2>
      <label htmlFor="goal-select" className={layoutStyles.fieldLabel}>
        Choose a goal:
      </label>
      <select
        id="goal-select"
        className={layoutStyles.select}
        value={answers.goal ?? ''}
        onChange={(e) => onAnswer('goal', e.target.value)}
      >
        <option value="" disabled>
          Select a goal
        </option>
        {GOAL_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {validationError && (
        <p role="alert" aria-live="polite" className={layoutStyles.inlineError}>
          {validationError}
        </p>
      )}
      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!answers.goal}>
          Next
        </Button>
      </div>
    </div>
  );
}
