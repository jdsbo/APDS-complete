import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

/*
 * Frozen Zustand store contract for plans 08-02 + 08-03.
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
 * NOT persisted: wizard.currentStep, wizard.visitedSteps, ui.activeTab (transient session state).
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
        schemaVersion: 1,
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
      version: 1,
    }
  )
);
