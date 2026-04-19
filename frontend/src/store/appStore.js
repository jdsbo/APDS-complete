import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { WIZARD_SCHEMA_VERSION } from '../pages/Wizard/lib/wizardSchema.js';

/*
 * Zustand store — slices for wizard, persona, and ui.
 *
 * Slices:
 *   - wizard: { draft, currentStep, visitedSteps, schemaVersion } — populated in 08-02
 *   - persona: { activeId } — populated in 08-03
 *   - ui: { theme, activeTab } — populated in 08-03
 *
 * Persisted to localStorage under key `apds-app-v1`:
 *   wizard.draft + wizard.schemaVersion (P-ST-3 — survive refresh)
 *   persona.activeId
 *   ui.theme
 *
 * NOT persisted: wizard.currentStep, wizard.visitedSteps, ui.activeTab
 * (transient session state).
 *
 * Version constant: imported from pages/Wizard/lib/wizardSchema.js —
 * single source of truth. BLOCKER 1 (plan 10-02) forbids any hardcoded
 * literal `2` for the schema version in this file.
 */

const STORAGE_KEY = 'apds-app-v1';

export const useAppStore = create(
  persist(
    (set) => ({
      // ─── wizard slice ──────────────────────────────────────────
      wizard: {
        draft: null,
        currentStep: 0,
        visitedSteps: [],
        schemaVersion: WIZARD_SCHEMA_VERSION,
      },
      setWizardDraft: (draft) =>
        set((s) => ({ wizard: { ...s.wizard, draft } })),
      setWizardStep: (step) =>
        set((s) => ({
          wizard: {
            ...s.wizard,
            currentStep: step,
            visitedSteps: [...new Set([...s.wizard.visitedSteps, step])],
          },
        })),
      clearWizardDraft: () =>
        set((s) => ({
          wizard: {
            draft: null,
            currentStep: 0,
            visitedSteps: [],
            schemaVersion: s.wizard.schemaVersion,
          },
        })),

      // ─── persona slice ─────────────────────────────────────────
      persona: { activeId: null },
      setActivePersona: (activeId) => set({ persona: { activeId } }),

      // ─── ui slice ──────────────────────────────────────────────
      ui: { theme: 'dark', activeTab: 'forecast' },
      setTheme: (theme) => set((s) => ({ ui: { ...s.ui, theme } })),
      setActiveTab: (activeTab) => set((s) => ({ ui: { ...s.ui, activeTab } })),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        wizard: { draft: s.wizard.draft, schemaVersion: s.wizard.schemaVersion },
        persona: { activeId: s.persona.activeId },
        ui: { theme: s.ui.theme },
      }),
      version: WIZARD_SCHEMA_VERSION,
      /*
       * v1 → v2 migration (PHLD-04, plan 10-02 BLOCKER 1 fix):
       *
       * v1 drafts predate the optional `answers.holdings` key AND the new
       * step sequence (holdings appended after preview). Rather than try to
       * transform them, we DISCARD v1 drafts on rehydrate so the resume
       * modal cannot surface a partially-filled wizard that would be
       * inconsistent with the v2 sequence. Other persisted slices
       * (persona.activeId, ui.theme) survive unchanged.
       *
       * Immutability: always returns a NEW object (never mutates
       * persistedState in place).
       */
      migrate: (persistedState, previousVersion) => {
        if (
          previousVersion < WIZARD_SCHEMA_VERSION &&
          persistedState?.wizard?.draft
        ) {
          return {
            ...persistedState,
            wizard: {
              ...persistedState.wizard,
              draft: null,
              schemaVersion: WIZARD_SCHEMA_VERSION,
            },
          };
        }
        return persistedState;
      },
    }
  )
);
