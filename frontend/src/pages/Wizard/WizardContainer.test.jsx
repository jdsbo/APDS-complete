import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { WIZARD_SCHEMA_VERSION } from './lib/wizardSchema.js';

/*
 * WizardContainer — DEBT-01 cache invalidation + BLOCKER 2 no-stash
 * commit-body guards.
 *
 * Strategy (INFO 7 from 10-02 plan): pre-seed the Zustand persist entry in
 * localStorage with a complete answer map BEFORE mounting. The Zustand
 * persist middleware rehydrates synchronously on first store access, so by
 * the time the component renders the resume-draft modal opens.
 * Clicking "Resume draft" then keeps the seeded answers in memory. Eight
 * "Next" clicks advance through the question steps, the preview, and land
 * on the holdings step. A final "Next" click commits.
 */

// Mock apiFetch BEFORE importing the component (Vitest hoists vi.mock).
vi.mock('../../lib/apiClient.js', () => ({
  apiFetch: vi.fn(),
  ApiError: class ApiError extends Error {},
}));

// eslint-disable-next-line import/first
import { apiFetch } from '../../lib/apiClient.js';
// eslint-disable-next-line import/first
import { useAppStore } from '../../store/appStore.js';
// eslint-disable-next-line import/first
import { WizardContainer } from './WizardContainer.jsx';

const STORAGE_KEY = 'apds-app-v1';

function seedWizardDraft(answers) {
  const payload = {
    state: {
      wizard: {
        draft: { answers, schemaVersion: WIZARD_SCHEMA_VERSION },
        schemaVersion: WIZARD_SCHEMA_VERSION,
      },
      persona: { activeId: null },
      ui: { theme: 'dark' },
    },
    version: WIZARD_SCHEMA_VERSION,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  // Force the in-memory store to reflect the seeded state (Zustand's persist
  // rehydrate is async in jsdom — explicit setState is the canonical test
  // shortcut and is what Phase 8 appStore.test.js uses).
  useAppStore.setState({
    wizard: {
      draft: { answers, schemaVersion: WIZARD_SCHEMA_VERSION },
      currentStep: 0,
      visitedSteps: [],
      schemaVersion: WIZARD_SCHEMA_VERSION,
    },
    persona: { activeId: null },
    ui: { theme: 'dark', activeTab: 'forecast' },
  });
}

function renderWithClient(ui) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  return {
    client,
    invalidateSpy,
    // MemoryRouter wraps the tree so WizardSuccess's useNavigate() call
    // (on render after commit) has a Router context — avoids unhandled
    // exceptions in the test output.
    ...render(
      <MemoryRouter>
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
      </MemoryRouter>
    ),
  };
}

const COMPLETE_ANSWERS = {
  age: '30-44',
  capital: 1000000,
  horizon: 'medium',
  downturn: 'hold',
  goal: 'wealth_building',
  investorType: 'retail',
  experience: 'some',
  name: 'Test Persona',
};

async function advanceNineClicks(user) {
  // 8 Next clicks (age → capital → horizon → downturn → goal → investorType
  // → experience → preview) land on the holdings step; the 9th click on
  // holdings fires the commit. Use findByRole each iteration since the
  // button's containing step unmounts between clicks.
  for (let i = 0; i < 8; i++) {
    const btn = await screen.findByRole('button', { name: /^next$/i });
    await user.click(btn);
  }
}

describe('WizardContainer — DEBT-01 cache invalidation + BLOCKER 2 immutability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Reset store between tests so seeds from prior tests do not leak.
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

  it('calls queryClient.invalidateQueries with queryKey ["personas"] after successful commit (DEBT-01)', async () => {
    apiFetch.mockResolvedValue({
      id: 'cp_test123',
      name: 'Test Persona',
      capital: 1000000,
      riskTolerance: 'moderate',
      investorType: 'retail',
    });
    seedWizardDraft(COMPLETE_ANSWERS);

    const { invalidateSpy } = renderWithClient(<WizardContainer />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /resume draft/i }));
    await advanceNineClicks(user);
    // Click the holdings step's "Next" to commit (rows are pre-populated
    // from the moderate template so the sum is valid by construction).
    await user.click(await screen.findByRole('button', { name: /^next$/i }));

    await vi.waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });

    expect(apiFetch).toHaveBeenCalledWith(
      '/api/personas',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('commit body contains holdings when wizard pre-populated them', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_abc', name: 'Test' });
    seedWizardDraft({
      ...COMPLETE_ANSWERS,
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
    });

    renderWithClient(<WizardContainer />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /resume draft/i }));
    await advanceNineClicks(user);
    await user.click(await screen.findByRole('button', { name: /^next$/i }));

    await vi.waitFor(() => {
      const postCall = apiFetch.mock.calls.find((c) => c[0] === '/api/personas');
      expect(postCall).toBeDefined();
      const body = JSON.parse(postCall[1].body);
      expect(body.holdings).toEqual([{ ticker: 'SPY', weight: 1.0 }]);
    });
  });

  it('Skip omits holdings from commit body + NO __-prefixed stash keys (BLOCKER 2)', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_skip', name: 'Test' });
    seedWizardDraft({
      ...COMPLETE_ANSWERS,
      holdings: [{ ticker: 'SPY', weight: 1.0 }],
    });

    renderWithClient(<WizardContainer />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /resume draft/i }));
    await advanceNineClicks(user);
    // Click Skip instead of Next on the holdings step.
    await user.click(await screen.findByRole('button', { name: /^skip$/i }));

    await vi.waitFor(() => {
      const postCall = apiFetch.mock.calls.find((c) => c[0] === '/api/personas');
      expect(postCall).toBeDefined();
      const body = JSON.parse(postCall[1].body);
      expect('holdings' in body).toBe(false);
      // Strict BLOCKER 2 invariant: no keys on the commit body starting with '__'.
      expect(Object.keys(body).some((k) => k.startsWith('__'))).toBe(false);
    });
  });
});
