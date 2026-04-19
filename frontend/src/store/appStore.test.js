import { describe, test, expect, beforeEach } from 'vitest';
import { useAppStore } from './appStore.js';
import { WIZARD_SCHEMA_VERSION } from '../pages/Wizard/lib/wizardSchema.js';

/*
 * Vitest unit tests for the Zustand store. Covers slice updates and
 * persist-to-localStorage of the partialized subset (wizard.draft, persona, ui.theme).
 */

const STORAGE_KEY = 'apds-app-v1';

describe('useAppStore', () => {
  beforeEach(() => {
    localStorage.clear();
    // Reset the store to its initial state between tests so persist writes from
    // previous tests do not leak into the current snapshot.
    useAppStore.setState({
      wizard: {
        draft: null,
        currentStep: 0,
        visitedSteps: [],
        schemaVersion: WIZARD_SCHEMA_VERSION,
      },
      persona: { activeId: null },
      ui: { theme: 'dark', activeTab: 'forecast' },
    });
  });

  test('setWizardDraft updates wizard.draft', () => {
    useAppStore.getState().setWizardDraft({ age: 30 });
    expect(useAppStore.getState().wizard.draft).toEqual({ age: 30 });
  });

  test('setTheme persists to localStorage under apds-app-v1 key', () => {
    useAppStore.getState().setTheme('light');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored.state.ui.theme).toBe('light');
  });

  test('setWizardStep tracks visitedSteps without duplicates', () => {
    const { setWizardStep } = useAppStore.getState();
    setWizardStep(1);
    setWizardStep(2);
    setWizardStep(1); // revisit
    const { currentStep, visitedSteps } = useAppStore.getState().wizard;
    expect(currentStep).toBe(1);
    expect(visitedSteps.sort()).toEqual([1, 2]);
  });

  test('clearWizardDraft resets draft + step but preserves schemaVersion', () => {
    const { setWizardDraft, setWizardStep, clearWizardDraft } = useAppStore.getState();
    setWizardDraft({ age: 30 });
    setWizardStep(3);
    clearWizardDraft();
    const { draft, currentStep, visitedSteps, schemaVersion } = useAppStore.getState().wizard;
    expect(draft).toBeNull();
    expect(currentStep).toBe(0);
    expect(visitedSteps).toEqual([]);
    expect(schemaVersion).toBe(WIZARD_SCHEMA_VERSION);
  });

  test('setActivePersona persists to localStorage', () => {
    useAppStore.getState().setActivePersona('cp_abc123');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored.state.persona.activeId).toBe('cp_abc123');
  });

  test('partialize excludes transient fields (currentStep, visitedSteps, activeTab)', () => {
    const { setWizardStep, setActiveTab, setWizardDraft } = useAppStore.getState();
    setWizardDraft({ age: 30 });
    setWizardStep(5);
    setActiveTab('news');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    // Persisted: draft + schemaVersion
    expect(stored.state.wizard).toHaveProperty('draft');
    expect(stored.state.wizard).toHaveProperty('schemaVersion');
    // NOT persisted: currentStep, visitedSteps, activeTab
    expect(stored.state.wizard.currentStep).toBeUndefined();
    expect(stored.state.wizard.visitedSteps).toBeUndefined();
    expect(stored.state.ui.activeTab).toBeUndefined();
  });
});
