import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../../store/appStore.js';
import { apiFetch } from '../../lib/apiClient.js';
import { computeStepSequence } from './lib/wizardSteps.js';
import { mapAnswersToPersona } from './lib/mapAnswersToPersona.js';
import {
  StepAgeSchema,
  StepCapitalSchema,
  StepHorizonSchema,
  StepDownturnSchema,
  StepGoalSchema,
  StepRetirementHorizonSchema,
  StepInvestorTypeSchema,
  StepExperienceSchema,
  StepHoldingsSchema,
  WIZARD_SCHEMA_VERSION,
} from './lib/wizardSchema.js';
import { isResumableDraft } from './lib/draftPersistence.js';
import { Modal } from '../../components/Modal/Modal.jsx';
import { Button } from '../../components/Button/Button.jsx';
import { WizardProgress } from './WizardProgress.jsx';
import { StepAge } from './steps/StepAge.jsx';
import { StepCapital } from './steps/StepCapital.jsx';
import { StepHorizon } from './steps/StepHorizon.jsx';
import { StepDownturn } from './steps/StepDownturn.jsx';
import { StepGoal } from './steps/StepGoal.jsx';
import { StepRetirementHorizon } from './steps/StepRetirementHorizon.jsx';
import { StepInvestorType } from './steps/StepInvestorType.jsx';
import { StepExperience } from './steps/StepExperience.jsx';
import { WizardPreview } from './steps/WizardPreview.jsx';
import { StepHoldings } from './steps/StepHoldings.jsx';
import { WizardSuccess } from './steps/WizardSuccess.jsx';
import containerStyles from './WizardContainer.module.css';

/*
 * WizardContainer — orchestrates state + branching + commit for the
 * 8-question Investment Strategy Wizard (7 + holdings step in v2.1).
 *
 * Commit flow (BLOCKER 2, plan 10-02):
 *   - WizardPreview: edits the derived name, writes it back to answers
 *     via onAnswer('name', …), then calls onNext. NO commit happens here.
 *   - StepHoldings: the actual commit point. Its Next/Skip buttons call
 *     onCommit() which fires handleCommit(mapAnswersToPersona(answers)).
 *     Body is built FRESH each time from the answers map — no stash
 *     fields, no mutation.
 *
 * Cache invalidation (DEBT-01): commitMutation.onSuccess fires
 * queryClient.invalidateQueries({queryKey:['personas']}) so the dashboard
 * hero + Settings list refresh without a page reload.
 *
 * Persists (via Zustand persist → localStorage 'apds-app-v1'):
 *   - wizard.draft = { answers, schemaVersion: WIZARD_SCHEMA_VERSION }
 *     after each answer change (imported constant — no literal 2).
 *   - cleared on commit success (clearWizardDraft).
 */

const STEP_SCHEMAS = {
  age: StepAgeSchema,
  capital: StepCapitalSchema,
  horizon: StepHorizonSchema,
  downturn: StepDownturnSchema,
  goal: StepGoalSchema,
  retirementHorizon: StepRetirementHorizonSchema,
  investorType: StepInvestorTypeSchema,
  experience: StepExperienceSchema,
  holdings: StepHoldingsSchema,
};

const STEP_COMPONENTS = {
  age: StepAge,
  capital: StepCapital,
  horizon: StepHorizon,
  downturn: StepDownturn,
  goal: StepGoal,
  retirementHorizon: StepRetirementHorizon,
  investorType: StepInvestorType,
  experience: StepExperience,
  holdings: StepHoldings,
};

export function WizardContainer() {
  const draft = useAppStore((s) => s.wizard.draft);
  const setWizardDraft = useAppStore((s) => s.setWizardDraft);
  const setWizardStep = useAppStore((s) => s.setWizardStep);
  const clearWizardDraft = useAppStore((s) => s.clearWizardDraft);
  const setActivePersona = useAppStore((s) => s.setActivePersona);

  const queryClient = useQueryClient();

  const [showResumeModal, setShowResumeModal] = useState(false);
  const [answers, setAnswers] = useState(() => draft?.answers || {});
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [validationError, setValidationError] = useState(null);
  const [createdPersona, setCreatedPersona] = useState(null);

  // On mount: detect resumable draft, prompt user.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (draft && isResumableDraft(draft)) {
      setShowResumeModal(true);
    }
  }, []);

  // Persist after every answer change. schemaVersion MUST use the imported
  // constant (BLOCKER 1 — no literal 2 anywhere in this file).
  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      setWizardDraft({ answers, schemaVersion: WIZARD_SCHEMA_VERSION });
    }
  }, [answers, setWizardDraft]);

  const steps = computeStepSequence(answers);
  const totalSteps = steps.length;
  const safeIndex = Math.min(currentStepIndex, totalSteps - 1);
  const currentStep = steps[safeIndex];
  const isPreview = currentStep?.id === 'preview';
  const isHoldingsStep = currentStep?.id === 'holdings';
  const isFirstStep = safeIndex === 0;

  const commitMutation = useMutation({
    mutationFn: (body) =>
      apiFetch('/api/personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: (persona) => {
      clearWizardDraft();
      setActivePersona(persona.id);
      setCreatedPersona(persona);
      // DEBT-01: force the dashboard hero selector + Settings list to
      // refresh immediately. Without this the new persona is only visible
      // after the 10-minute staleTime elapses or a page reload.
      queryClient.invalidateQueries({ queryKey: ['personas'] });
    },
  });

  function handleAnswer(stepId, value) {
    setValidationError(null);
    setAnswers((prev) => {
      // Immutable: return a new object, even when removing keys.
      if (value === undefined) {
        const next = { ...prev };
        delete next[stepId];
        return next;
      }
      return { ...prev, [stepId]: value };
    });
  }

  function handleNext() {
    if (!currentStep) return;
    // Preview has no schema; holdings uses its own dedicated commit flow.
    if (isPreview || isHoldingsStep) {
      setValidationError(null);
      const nextIndex = safeIndex + 1;
      setCurrentStepIndex(nextIndex);
      setWizardStep(nextIndex);
      return;
    }
    const schema = STEP_SCHEMAS[currentStep.id];
    if (schema) {
      const result = schema.safeParse(answers);
      if (!result.success) {
        setValidationError(result.error.issues[0]?.message || 'Please answer this step.');
        return;
      }
    }
    setValidationError(null);
    const nextIndex = safeIndex + 1;
    setCurrentStepIndex(nextIndex);
    setWizardStep(nextIndex);
  }

  function handleBack() {
    if (isFirstStep) return;
    setValidationError(null);
    const prevIndex = safeIndex - 1;
    setCurrentStepIndex(prevIndex);
    setWizardStep(prevIndex);
  }

  function handleResume() {
    setShowResumeModal(false);
    // answers already loaded from draft on mount.
  }

  function handleDiscard() {
    setShowResumeModal(false);
    clearWizardDraft();
    setAnswers({});
    setCurrentStepIndex(0);
  }

  function handleCommit(personaBody) {
    commitMutation.mutate(personaBody);
  }

  // Success state — replaces step rendering.
  if (createdPersona) {
    return (
      <main className={containerStyles.container}>
        <div className={containerStyles.card}>
          <WizardSuccess persona={createdPersona} />
        </div>
      </main>
    );
  }

  // Render branches — commit flow lives entirely in StepHoldings. Preview
  // is advance-only; the commit body is built fresh each time via the pure
  // mapAnswersToPersona mapper (no intermediate stash fields).
  let content;
  if (isPreview) {
    // Preview just ADVANCES. No commit here.
    content = (
      <WizardPreview
        answers={answers}
        onAnswer={handleAnswer}
        onNext={handleNext}
        onBack={handleBack}
      />
    );
  } else if (isHoldingsStep) {
    // Holdings step is the commit point. Body is built FRESH + IMMUTABLY
    // from answers via the pure mapAnswersToPersona — no stash, no mutation.
    //
    // The {skipHoldings} intent flag from StepHoldings lets us omit the
    // holdings key without relying on a round-trip through React state
    // (onAnswer + setAnswers is async — the commit would otherwise read
    // stale answers containing holdings from before the Skip click).
    content = (
      <StepHoldings
        answers={answers}
        onAnswer={handleAnswer}
        onCommit={({ skipHoldings = false } = {}) => {
          const source = skipHoldings
            ? { ...answers, holdings: undefined }
            : answers;
          // Still immutable: source is a NEW object when skipping; the
          // { holdings: undefined } entry is dropped by the conditional
          // spread inside mapAnswersToPersona (Array.isArray is false for
          // undefined). No stash, no delete on the commit body.
          handleCommit(mapAnswersToPersona(source));
        }}
        onBack={handleBack}
        isFirstStep={isFirstStep}
        isSubmitting={commitMutation.isPending}
        submitError={commitMutation.error?.message || null}
      />
    );
  } else if (currentStep) {
    const StepComponent = STEP_COMPONENTS[currentStep.id];
    content = StepComponent ? (
      <StepComponent
        answers={answers}
        onAnswer={handleAnswer}
        onNext={handleNext}
        onBack={handleBack}
        validationError={validationError}
        isFirstStep={isFirstStep}
      />
    ) : null;
  }

  return (
    <main className={containerStyles.container}>
      <div className={containerStyles.card}>
        <WizardProgress current={safeIndex} total={totalSteps} />
        {content}
      </div>

      <Modal
        isOpen={showResumeModal}
        onClose={() => setShowResumeModal(false)}
        title="Discard wizard progress?"
        ariaLabelledBy="resume-modal-title"
      >
        <p className={containerStyles.modalBody}>
          You have an unsaved draft. Resume from where you left off, or start over?
        </p>
        <div className={containerStyles.modalActions}>
          <Button variant="secondary" onClick={() => setShowResumeModal(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDiscard}>
            Start over
          </Button>
          <Button variant="primary" onClick={handleResume}>
            Resume draft
          </Button>
        </div>
      </Modal>
    </main>
  );
}
