import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAppStore } from '../../store/appStore.js';
import { apiFetch } from '../../lib/apiClient.js';
import { computeStepSequence } from './lib/wizardSteps.js';
import {
  StepAgeSchema,
  StepCapitalSchema,
  StepHorizonSchema,
  StepDownturnSchema,
  StepGoalSchema,
  StepRetirementHorizonSchema,
  StepInvestorTypeSchema,
  StepExperienceSchema,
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
import { WizardSuccess } from './steps/WizardSuccess.jsx';
import containerStyles from './WizardContainer.module.css';

/*
 * WizardContainer — orchestrates state + branching + commit for the
 * 7-question Investment Strategy Wizard.
 *
 * Owns:
 *   - answers: flat object keyed by stepId. Single source of truth for the
 *     wizard. P-WZ-4: pure on this map → changing age via Back recomputes the
 *     step sequence on next render.
 *   - currentStepIndex: position in computeStepSequence(answers).
 *   - createdPersona: set after successful POST /api/personas; flips render
 *     to WizardSuccess.
 *   - showResumeModal: opened on mount if a resumable draft exists.
 *
 * Persists (via Zustand persist middleware → localStorage 'apds-app-v1'):
 *   - wizard.draft = { answers, schemaVersion } after each answer change
 *   - cleared on commit success (clearWizardDraft)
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
};

export function WizardContainer() {
  const draft = useAppStore((s) => s.wizard.draft);
  const setWizardDraft = useAppStore((s) => s.setWizardDraft);
  const setWizardStep = useAppStore((s) => s.setWizardStep);
  const clearWizardDraft = useAppStore((s) => s.clearWizardDraft);
  const setActivePersona = useAppStore((s) => s.setActivePersona);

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

  // Persist after every answer change.
  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      setWizardDraft({ answers, schemaVersion: 1 });
    }
  }, [answers, setWizardDraft]);

  const steps = computeStepSequence(answers);
  const totalSteps = steps.length;
  const safeIndex = Math.min(currentStepIndex, totalSteps - 1);
  const currentStep = steps[safeIndex];
  const isPreview = currentStep?.id === 'preview';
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
    },
  });

  function handleAnswer(stepId, value) {
    setValidationError(null);
    setAnswers((prev) => {
      // Preserve immutability — return a new object even when removing keys.
      if (value === undefined) {
        const next = { ...prev };
        delete next[stepId];
        return next;
      }
      return { ...prev, [stepId]: value };
    });
  }

  function handleNext() {
    if (!currentStep || isPreview) return;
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

  // Render either preview or current step.
  let content;
  if (isPreview) {
    content = (
      <WizardPreview
        answers={answers}
        onCommit={handleCommit}
        onBack={handleBack}
        isSubmitting={commitMutation.isPending}
        submitError={commitMutation.error?.message}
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
