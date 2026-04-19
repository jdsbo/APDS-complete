import { useState } from 'react';
import { Button } from '../../../components/Button/Button.jsx';
import { mapAnswersToPersona } from '../lib/mapAnswersToPersona.js';
import { IconChevron } from '../../../icons/index.jsx';
import layoutStyles from './StepLayout.module.css';

/*
 * WizardPreview — review step before the new holdings step (plan 10-02).
 *
 * Shows derived persona name (editable input, max 100 chars per backend Zod),
 * risk tolerance, capital, investor type, and the deployConfig template the
 * backend will assign.
 *
 * Commit flow (plan 10-02): this component is NO LONGER the commit point.
 * Clicking "Next" writes the edited name back to answers and advances to
 * StepHoldings, which is where the POST /api/personas fires. The edited
 * name is a regular answer key (`answers.name`) consumed by
 * mapAnswersToPersona — no intermediate stash fields, no post-build
 * mutation on the commit body.
 *
 * P-WZ-3: name input is React-controlled. JSX renders editedName via
 * default escaping — no dangerouslySetInnerHTML anywhere. Even if the
 * user enters '<script>...', the backend Zod's max(100) + the React
 * render path neutralize XSS.
 */

const DEPLOY_TEMPLATES_PREVIEW = {
  conservative: { equity: 0.30, bond: 0.50, gold: 0.10, cash: 0.10, intl: 0.00 },
  moderate: { equity: 0.55, bond: 0.30, gold: 0.05, cash: 0.05, intl: 0.05 },
  aggressive: { equity: 0.75, bond: 0.10, gold: 0.05, cash: 0.00, intl: 0.10 },
};

function formatPercent(v) {
  return `${Math.round(v * 100)}%`;
}

function formatCapital(c) {
  if (typeof c !== 'number' || !Number.isFinite(c)) return '—';
  return `$${c.toLocaleString('en-US')}`;
}

function capitalize(s) {
  if (typeof s !== 'string' || s.length === 0) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function WizardPreview({ answers, onAnswer, onNext, onBack }) {
  const derived = mapAnswersToPersona(answers);
  const [editedName, setEditedName] = useState(
    typeof answers.name === 'string' && answers.name ? answers.name : derived.name
  );
  const [showRationale, setShowRationale] = useState(false);

  const deploy = DEPLOY_TEMPLATES_PREVIEW[derived.riskTolerance];

  const wasUpgraded =
    answers.experience === 'extensive' && answers.investorType === 'retail';
  const wasClampedByAge =
    answers.age === '60+' && answers.downturn === 'buy_more' && answers.horizon === 'long';

  function handleNext() {
    const finalName = editedName.trim() || derived.name;
    // Persist the edited name as a regular answer key so mapAnswersToPersona
    // picks it up when StepHoldings later builds the commit body.
    onAnswer('name', finalName);
    onNext();
  }

  return (
    <div className={layoutStyles.step}>
      <h2 className={layoutStyles.heading}>Review your persona</h2>
      <p className={layoutStyles.description}>Based on your answers:</p>

      <label htmlFor="persona-name" className={layoutStyles.fieldLabel}>
        Persona name
      </label>
      <input
        id="persona-name"
        type="text"
        maxLength={100}
        value={editedName}
        onChange={(e) => setEditedName(e.target.value)}
        className={layoutStyles.textInput}
      />

      <div className={layoutStyles.previewPanel}>
        <p>
          <strong>Risk tolerance:</strong> {capitalize(derived.riskTolerance)}
          {wasClampedByAge && ' (capped — not available for age 60+)'}
        </p>
        <p>
          <strong>Capital:</strong> {formatCapital(derived.capital)}
        </p>
        <p>
          <strong>Investor type:</strong> {capitalize(derived.investorType)}
          {wasUpgraded && ' (upgraded from Retail based on extensive experience)'}
        </p>
        {deploy && (
          <p>
            <strong>Deploy strategy (template):</strong> Equity {formatPercent(deploy.equity)} /
            Bond {formatPercent(deploy.bond)} / Gold {formatPercent(deploy.gold)} / Cash{' '}
            {formatPercent(deploy.cash)} / Intl {formatPercent(deploy.intl)}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowRationale(!showRationale)}
        className={layoutStyles.rationaleToggle}
        aria-expanded={showRationale}
      >
        <IconChevron size={16} /> Why this result?
      </button>
      {showRationale && (
        <div className={layoutStyles.rationalePanel}>
          <p>
            Risk tolerance "{derived.riskTolerance}" comes from your age ({answers.age}), market
            downturn reaction ({answers.downturn}), and time horizon ({answers.horizon}).
          </p>
          {wasClampedByAge && (
            <p>Aggressive risk was capped to moderate because of age 60+.</p>
          )}
          {wasUpgraded && (
            <p>
              Investor type was upgraded to Institutional because you selected extensive
              experience.
            </p>
          )}
        </div>
      )}

      <div className={layoutStyles.buttonRow}>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={handleNext}
          disabled={!editedName.trim()}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
