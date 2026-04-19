import { describe, it, expect, beforeEach } from 'vitest';
import { loadDraft, clearDraft, isResumableDraft, DRAFT_KEY } from './draftPersistence.js';
import { WIZARD_SCHEMA_VERSION } from './wizardSchema.js';

describe('draftPersistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loadDraft returns null when localStorage empty', () => {
    expect(loadDraft()).toBeNull();
  });

  it('loadDraft returns null when stored payload has no wizard state', () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ state: {} }));
    expect(loadDraft()).toBeNull();
  });

  it('loadDraft returns null when wizard.draft is null', () => {
    const stored = {
      state: { wizard: { draft: null, schemaVersion: WIZARD_SCHEMA_VERSION } },
      version: WIZARD_SCHEMA_VERSION,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(stored));
    expect(loadDraft()).toBeNull();
  });

  it('loadDraft returns parsed answers when schemaVersion matches', () => {
    const stored = {
      state: {
        wizard: {
          draft: { answers: { age: '30-44' } },
          schemaVersion: WIZARD_SCHEMA_VERSION,
        },
      },
      version: WIZARD_SCHEMA_VERSION,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(stored));
    const draft = loadDraft();
    expect(draft).toEqual({ answers: { age: '30-44' } });
  });

  it('loadDraft returns null AND clears storage on schemaVersion mismatch', () => {
    const stored = {
      state: {
        wizard: { draft: { answers: { age: '30-44' } }, schemaVersion: 99 },
      },
      version: WIZARD_SCHEMA_VERSION,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(stored));
    expect(loadDraft()).toBeNull();
    const after = JSON.parse(localStorage.getItem(DRAFT_KEY));
    expect(after.state.wizard.draft).toBeNull();
  });

  it('loadDraft returns null on corrupt JSON', () => {
    localStorage.setItem(DRAFT_KEY, '{ not valid json');
    expect(loadDraft()).toBeNull();
  });

  it('clearDraft sets draft to null while preserving rest of store', () => {
    const stored = {
      state: {
        wizard: {
          draft: { answers: { age: '30-44' } },
          schemaVersion: WIZARD_SCHEMA_VERSION,
        },
        persona: { activeId: 'cp_xyz' },
        ui: { theme: 'light' },
      },
      version: WIZARD_SCHEMA_VERSION,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(stored));
    clearDraft();
    const after = JSON.parse(localStorage.getItem(DRAFT_KEY));
    expect(after.state.wizard.draft).toBeNull();
    expect(after.state.persona.activeId).toBe('cp_xyz');
    expect(after.state.ui.theme).toBe('light');
  });

  it('clearDraft is a no-op on missing storage', () => {
    expect(() => clearDraft()).not.toThrow();
  });

  it('isResumableDraft true for current schemaVersion with answers wrapper', () => {
    expect(
      isResumableDraft({ answers: { age: '30-44' }, schemaVersion: WIZARD_SCHEMA_VERSION })
    ).toBe(true);
  });

  it('isResumableDraft true for flat answers map (legacy shape)', () => {
    expect(isResumableDraft({ age: '30-44', capital: 100000 })).toBe(true);
  });

  it('isResumableDraft false for empty answers', () => {
    expect(
      isResumableDraft({ answers: {}, schemaVersion: WIZARD_SCHEMA_VERSION })
    ).toBe(false);
  });

  it('isResumableDraft false for null draft', () => {
    expect(isResumableDraft(null)).toBe(false);
  });

  it('isResumableDraft false for mismatched schemaVersion', () => {
    expect(isResumableDraft({ answers: { age: '30-44' }, schemaVersion: 99 })).toBe(false);
  });
});
