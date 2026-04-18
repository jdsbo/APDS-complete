/*
 * Wizard draft persistence helpers — wraps Zustand persist storage shape.
 *
 * Storage key (DRAFT_KEY) matches the Zustand persist `name` from
 * frontend/src/store/appStore.js — both write to the same localStorage entry,
 * so loadDraft/clearDraft operate on whatever the store already serialized.
 *
 * P-WZ-2: schemaVersion gating ensures stored drafts from a previous
 * incompatible wizard schema are silently discarded on load (no confusing
 * "resume this old format" prompt).
 */

import { WIZARD_SCHEMA_VERSION } from './wizardSchema.js';

export const DRAFT_KEY = 'apds-app-v1';

/**
 * Load wizard draft from localStorage. Returns null if missing or
 * schemaVersion does not match WIZARD_SCHEMA_VERSION.
 *
 * Side effect: clears the stored draft when schemaVersion mismatches.
 *
 * @returns {object|null} Stored draft (typically { answers, ... }) or null
 */
export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const wizard = parsed?.state?.wizard;
    if (!wizard || !wizard.draft) return null;
    if (wizard.schemaVersion !== WIZARD_SCHEMA_VERSION) {
      clearDraft();
      return null;
    }
    return wizard.draft;
  } catch {
    return null;
  }
}

/**
 * Clear the wizard draft (sets wizard.draft = null) while preserving the rest
 * of the persisted store (persona.activeId, ui.theme, etc.).
 */
export function clearDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed?.state?.wizard) {
      parsed.state.wizard.draft = null;
      localStorage.setItem(DRAFT_KEY, JSON.stringify(parsed));
    }
  } catch {
    // ignore — corrupt storage will be replaced on next setItem
  }
}

/**
 * Determines whether a stored draft is suitable for offering Resume to the user.
 *
 * Criteria:
 *   - draft is not null/undefined
 *   - schemaVersion matches (or is unset, treated as compatible)
 *   - at least one answer is present
 *
 * @param {object|null} draft Draft object (may have shape { answers, ... } or
 *   be a flat answers map)
 * @returns {boolean}
 */
export function isResumableDraft(draft) {
  if (!draft) return false;
  if (
    draft.schemaVersion !== undefined &&
    draft.schemaVersion !== WIZARD_SCHEMA_VERSION
  ) {
    return false;
  }
  const answers = draft.answers || draft;
  return answers !== null && typeof answers === 'object' && Object.keys(answers).length > 0;
}
