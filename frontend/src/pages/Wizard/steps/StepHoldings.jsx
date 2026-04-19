import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../components/Button/Button.jsx';
import { HoldingsEditor } from '../../../components/HoldingsEditor/HoldingsEditor.jsx';
import { isWeightSumValid } from '../../../components/HoldingsEditor/weightSum.js';
import { holdingsFromDeployConfig } from '../lib/holdingsDefaults.js';
import { deriveRiskTolerance } from '../lib/mapAnswersToPersona.js';
import styles from './StepHoldings.module.css';

/*
 * StepHoldings — optional Wizard step placed AFTER preview, BEFORE commit.
 *
 * On mount: pre-populate rows from holdingsFromDeployConfig(answers) so the
 * user sees their computed default and can accept / edit / skip.
 *
 * Commit semantics (BLOCKER 2 — plan 10-02):
 *   - This step is the commit point, NOT WizardPreview.
 *   - Next: onCommit() fires. WizardContainer builds the body fresh via
 *     mapAnswersToPersona(answers) at call time — no stash.
 *   - Skip: clears answers.holdings (onAnswer('holdings', undefined)) so
 *     the commit body OMITS the key; backend fallback chain handles it.
 *   - Next-with-empty-rows: unusual but valid — passes holdings: [] through.
 *
 * Validation gating: Next is disabled when rows exist AND sum is out of
 * tolerance (mirrors backend weight-sum check from holdingSchema.js).
 */
export function StepHoldings({
  answers,
  onAnswer,
  onCommit,
  onBack,
  isFirstStep,
  isSubmitting = false,
  submitError = null,
}) {
  const riskTolerance = useMemo(() => deriveRiskTolerance(answers), [answers]);

  // Seed rows from persisted answers.holdings (if present) OR from the
  // backend-mirror default. Lazy initializer so we don't recompute on rerender.
  const [value, setValue] = useState(() => {
    if (Array.isArray(answers.holdings)) return answers.holdings;
    return holdingsFromDeployConfig({ riskTolerance });
  });
  // Parallel key array for React reconciliation stability (Pitfall 1).
  const [keys, setKeys] = useState(() => value.map(() => crypto.randomUUID()));

  // Persist user edits into wizard answers state on every change so
  // mapAnswersToPersona picks them up at commit time.
  useEffect(() => {
    onAnswer('holdings', value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function handleSkip() {
    // Clear holdings for future re-opens of this step.
    onAnswer('holdings', undefined);
    // Tell the container to omit holdings from this commit. Passing the
    // intent explicitly sidesteps the React state-batching window where
    // setAnswers from onAnswer has not yet flushed before onCommit fires.
    onCommit({ skipHoldings: true });
  }

  function handleNext() {
    onCommit({ skipHoldings: false });
  }

  const nextDisabled =
    isSubmitting || (value.length > 0 && !isWeightSumValid(value));

  return (
    <div className={styles.step}>
      <h2 className={styles.heading}>Customize your holdings</h2>
      <p className={styles.description}>
        Optional — we have suggested allocations based on your risk profile.
        Edit or skip to accept them.
      </p>
      <div className={styles.editorWrap}>
        <HoldingsEditor
          value={value}
          onChange={setValue}
          keys={keys}
          onKeysChange={setKeys}
          showValidation={true}
        />
      </div>
      {submitError && (
        <p role="alert" aria-live="polite" className={styles.inlineError}>
          Could not create persona. {submitError}
        </p>
      )}
      <div className={styles.buttonRow}>
        <div className={styles.leftGroup}>
          {!isFirstStep && (
            <Button
              variant="secondary"
              onClick={onBack}
              disabled={isSubmitting}
            >
              Back
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={handleSkip}
            disabled={isSubmitting}
          >
            Skip
          </Button>
        </div>
        <Button
          variant="primary"
          onClick={handleNext}
          disabled={nextDisabled}
        >
          {isSubmitting ? 'Creating…' : 'Next'}
        </Button>
      </div>
    </div>
  );
}
