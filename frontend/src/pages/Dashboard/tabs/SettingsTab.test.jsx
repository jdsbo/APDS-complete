import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * SettingsTab — Vitest suite for PHLD-05 (Edit holdings) + PIO-05 (Export/Import).
 *
 * Mocks:
 *   - apiFetch (stubbed via vi.mock) for PUT /api/personas/:id + POST /api/personas/import
 *   - global.fetch for raw GET /api/personas/export (apiFetch discards Response.headers)
 *
 * Uses fireEvent (synchronous) rather than userEvent to avoid slow async + real-timer
 * interactions that trigger jsdom "navigation not implemented" warnings when the
 * Export handler's programmatic <a>.click() is synthesized.
 *
 * WARNING 4 mitigation: tests that assert BOTH an apiFetch call and an invalidateSpy
 * call wrap both inside a SINGLE vi.waitFor block — separate blocks raced on slow runners.
 */

vi.mock('../../../lib/apiClient.js', () => ({
  apiFetch: vi.fn(),
  ApiError: class ApiError extends Error {
    constructor(message, status, body) {
      super(message);
      this.status = status;
      this.body = body;
    }
  },
}));

// Stub useVersion so it doesn't try to actually fetch.
vi.mock('../../../lib/hooks/useApi.js', async () => {
  const actual = await vi.importActual('../../../lib/hooks/useApi.js');
  return {
    ...actual,
    useVersion: () => ({ data: { buildHash: 'test', startedAt: '2026-04-19T00:00:00Z' } }),
  };
});

import { apiFetch } from '../../../lib/apiClient.js';
import { SettingsTab } from './SettingsTab.jsx';

function renderWithClient(ui, { personas = [] } = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  });
  client.setQueryData(['personas'], personas);
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  return {
    client,
    invalidateSpy,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

describe('SettingsTab — Persona Portability + Edit holdings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (global.fetch && vi.isMockFunction(global.fetch)) {
      global.fetch.mockRestore?.();
    }
  });

  it('Export button is disabled when no custom personas exist', () => {
    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'retail', name: 'Retail', isPreset: true }],
    });
    const btn = screen.getByRole('button', { name: /export personas/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', expect.stringMatching(/no custom personas/i));
  });

  it('Export button enabled and triggers fetch+download when custom personas exist', async () => {
    const mockBlob = new Blob(['{"personas":[]}'], { type: 'application/json' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({
        'content-disposition': 'attachment; filename="apds-personas-2026-04-19.json"',
      }),
      blob: async () => mockBlob,
    });
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    const revokeSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined);
    // Stub the <a>.click() method on HTMLAnchorElement to prevent jsdom navigation.
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    renderWithClient(<SettingsTab />, {
      personas: [
        { id: 'cp_1', name: 'Mine', holdings: [{ ticker: 'SPY', weight: 1.0 }] },
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: /export personas/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/personas/export',
        expect.objectContaining({ headers: expect.any(Object) })
      );
      expect(createSpy).toHaveBeenCalled();
      expect(anchorClickSpy).toHaveBeenCalled();
    });
    // Wait past the 50ms setTimeout so revokeObjectURL fires.
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url');

    createSpy.mockRestore();
    revokeSpy.mockRestore();
    anchorClickSpy.mockRestore();
  });

  it('Import JSON parse failure opens result modal with error row', async () => {
    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine' }],
    });
    const input = document.querySelector('input[type="file"]');
    const file = new File(['not json {{{'], 'bad.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(
      await screen.findByRole('heading', { name: /import result/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/File is not valid JSON/i)).toBeInTheDocument();
  });

  it('Edit holdings modal opens with HoldingsEditor pre-populated', async () => {
    renderWithClient(<SettingsTab />, {
      personas: [
        {
          id: 'cp_1',
          name: 'Mine',
          holdings: [
            { ticker: 'SPY', weight: 0.6 },
            { ticker: 'TLT', weight: 0.4 },
          ],
        },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    expect(
      await screen.findByRole('heading', { name: /Edit holdings: Mine/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/ticker for row 1/i)).toHaveValue('SPY');
    expect(screen.getByLabelText(/ticker for row 2/i)).toHaveValue('TLT');
  });

  it('empty-Save sends {holdings: null} and invalidates personas query', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_1', name: 'Mine', holdings: null });
    const { invalidateSpy } = renderWithClient(<SettingsTab />, {
      personas: [
        {
          id: 'cp_1',
          name: 'Mine',
          holdings: [{ ticker: 'SPY', weight: 1.0 }],
        },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    // Wait for the modal to open.
    await screen.findByRole('heading', { name: /Edit holdings: Mine/i });
    // Remove the only row → empty state.
    fireEvent.click(screen.getByRole('button', { name: /remove spy row/i }));
    fireEvent.click(screen.getByRole('button', { name: /save holdings/i }));

    // WARNING 4 mitigation: both assertions inside the SAME vi.waitFor block.
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/personas/cp_1',
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"holdings":null'),
        })
      );
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });
  });

  it('non-empty-Save sends {holdings: [...]} (NOT null)', async () => {
    apiFetch.mockResolvedValue({ id: 'cp_1' });
    renderWithClient(<SettingsTab />, {
      personas: [
        {
          id: 'cp_1',
          name: 'Mine',
          holdings: [{ ticker: 'SPY', weight: 1.0 }],
        },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    await screen.findByRole('heading', { name: /Edit holdings: Mine/i });
    fireEvent.click(screen.getByRole('button', { name: /save holdings/i }));

    await waitFor(() => {
      const call = apiFetch.mock.calls.find((c) => c[0] === '/api/personas/cp_1');
      expect(call).toBeDefined();
      const body = JSON.parse(call[1].body);
      expect(body.holdings).toEqual([{ ticker: 'SPY', weight: 1.0 }]);
      expect(body.holdings).not.toBeNull();
    });
  });

  it('preset personas do NOT show Edit holdings button', () => {
    renderWithClient(<SettingsTab />, {
      personas: [
        { id: 'retail', name: 'Retail', isPreset: true },
        { id: 'cp_1', name: 'Mine' },
      ],
    });
    const editButtons = screen.queryAllByRole('button', { name: /edit holdings/i });
    expect(editButtons).toHaveLength(1); // only cp_1 gets the button
  });

  it('Modal with size="wide" renders dialog with data-size="wide" attribute', async () => {
    renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine' }],
    });
    fireEvent.click(screen.getByRole('button', { name: /edit holdings/i }));
    const dialog = await screen.findByRole('dialog', { name: /Edit holdings: Mine/i });
    expect(dialog).toHaveAttribute('data-size', 'wide');
  });

  it('Successful import invalidates personas query and opens result modal with counts', async () => {
    apiFetch.mockResolvedValue({
      imported: 2,
      skipped: 1,
      errors: [{ index: 2, name: 'Bad', reason: 'weight sum 0.95 outside tolerance' }],
    });
    const { invalidateSpy } = renderWithClient(<SettingsTab />, {
      personas: [{ id: 'cp_1', name: 'Mine' }],
    });
    const input = document.querySelector('input[type="file"]');
    const payload = {
      personas: [
        { name: 'One', capital: 1_000_000, riskTolerance: 'moderate', investorType: 'retail' },
        { name: 'Two', capital: 1_000_000, riskTolerance: 'moderate', investorType: 'retail' },
        { name: 'Bad', capital: 1_000_000, riskTolerance: 'moderate', investorType: 'retail' },
      ],
    };
    const file = new File([JSON.stringify(payload)], 'personas.json', {
      type: 'application/json',
    });
    fireEvent.change(input, { target: { files: [file] } });

    // WARNING 4 mitigation: both assertions inside the SAME vi.waitFor block.
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/personas/import',
        expect.objectContaining({ method: 'POST' })
      );
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['personas'] });
    });
    expect(
      screen.getByText(/Imported:\s*2\s*·\s*Skipped:\s*1/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/weight sum 0\.95 outside tolerance/i)).toBeInTheDocument();
  });
});
