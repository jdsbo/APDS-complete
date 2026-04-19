import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { HoldingsEditor } from './HoldingsEditor.jsx';

/*
 * HoldingsEditor — Vitest unit tests.
 *
 * Contract:
 *   - Fully controlled: parent owns `value` + parallel `keys` array
 *   - Parent supplies `crypto.randomUUID()` keys for stability across add/remove
 *   - onChange NEVER mutates the input value (immutable pattern)
 *   - Empty value renders ONE placeholder row with disabled inputs
 *   - Live weight-sum readout: green / amber / muted state classes
 *   - Add button disabled at MAX_ROWS (20) with tooltip
 *   - ARIA: role="group" on each row, aria-invalid on bad weights/tickers,
 *     aria-live="polite" on the readout
 */

// Controlled-component harness — mirrors how StepHoldings wires the editor.
function Harness({ initial = [], initialKeys = [], onRender, showValidation = true }) {
  const [value, setValue] = useState(initial);
  const [keys, setKeys] = useState(initialKeys);
  if (onRender) onRender({ value, keys });
  return (
    <HoldingsEditor
      value={value}
      onChange={setValue}
      keys={keys}
      onKeysChange={setKeys}
      showValidation={showValidation}
    />
  );
}

describe('HoldingsEditor', () => {
  it('empty state renders one placeholder row with muted readout', () => {
    render(<Harness initial={[]} initialKeys={[]} />);
    // The single placeholder row has disabled ticker + weight inputs.
    const tickerInputs = screen.getAllByLabelText(/Ticker for row/i);
    expect(tickerInputs).toHaveLength(1);
    expect(tickerInputs[0]).toBeDisabled();
    const weightInputs = screen.getAllByLabelText(/Weight for row/i);
    expect(weightInputs[0]).toBeDisabled();
    // Readout text.
    expect(
      screen.getByText(/Weights sum to 0\.00.*leave empty.*risk-profile default/i)
    ).toBeInTheDocument();
  });

  it('adds a row when "+ Add holding" is clicked (empty → 1 row)', async () => {
    const user = userEvent.setup();
    let captured = null;
    render(<Harness initial={[]} initialKeys={[]} onRender={(s) => { captured = s; }} />);
    await user.click(screen.getByRole('button', { name: /\+ Add holding/i }));
    // After add: value has 1 row, keys has 1 UUID.
    expect(captured.value).toHaveLength(1);
    expect(captured.value[0]).toEqual({ ticker: '', weight: 0 });
    expect(captured.keys).toHaveLength(1);
    expect(typeof captured.keys[0]).toBe('string');
    expect(captured.keys[0].length).toBeGreaterThan(10);
  });

  it('readout is green when sum within tolerance (styles.readoutValid)', () => {
    const keys = ['k1', 'k2'];
    render(
      <Harness
        initial={[{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }]}
        initialKeys={keys}
      />
    );
    const readout = screen.getByText(/Weights sum to 1\.00 ✓/);
    expect(readout).toBeInTheDocument();
    expect(readout.className).toMatch(/readoutValid/);
  });

  it('readout is amber when sum outside tolerance (styles.readoutInvalid)', () => {
    const keys = ['k1', 'k2'];
    render(
      <Harness
        initial={[{ ticker: 'SPY', weight: 0.5 }, { ticker: 'TLT', weight: 0.4 }]}
        initialKeys={keys}
      />
    );
    const readout = screen.getByText(/Weights sum to 0\.90 \(needs 1\.00 ±0\.01\)/);
    expect(readout).toBeInTheDocument();
    expect(readout.className).toMatch(/readoutInvalid/);
  });

  it('removes a row via remove button without mutating untouched rows', async () => {
    const user = userEvent.setup();
    let captured = null;
    const keys = ['k-spy', 'k-tlt', 'k-gld'];
    render(
      <Harness
        initial={[
          { ticker: 'SPY', weight: 0.5 },
          { ticker: 'TLT', weight: 0.3 },
          { ticker: 'GLD', weight: 0.2 },
        ]}
        initialKeys={keys}
        onRender={(s) => { captured = s; }}
      />
    );
    // Remove the middle row (TLT). Button label is "Remove TLT row".
    await user.click(screen.getByRole('button', { name: /Remove TLT row/i }));
    expect(captured.value).toHaveLength(2);
    expect(captured.value[0]).toEqual({ ticker: 'SPY', weight: 0.5 });
    expect(captured.value[1]).toEqual({ ticker: 'GLD', weight: 0.2 });
    // Keys array stays aligned and stable.
    expect(captured.keys).toEqual(['k-spy', 'k-gld']);
  });

  it('onChange is called with a NEW array (immutability)', async () => {
    const user = userEvent.setup();
    const initial = [{ ticker: 'SPY', weight: 0.5 }, { ticker: 'TLT', weight: 0.5 }];
    const keys = ['k1', 'k2'];
    const onChange = vi.fn();
    const onKeysChange = vi.fn();
    render(
      <HoldingsEditor
        value={initial}
        onChange={onChange}
        keys={keys}
        onKeysChange={onKeysChange}
        showValidation={true}
      />
    );
    await user.click(screen.getByRole('button', { name: /Remove SPY row/i }));
    expect(onChange).toHaveBeenCalled();
    const nextArr = onChange.mock.calls[0][0];
    // Distinct array reference — immutability contract.
    expect(nextArr).not.toBe(initial);
    // Original array untouched.
    expect(initial).toHaveLength(2);
    expect(initial[0]).toEqual({ ticker: 'SPY', weight: 0.5 });
  });

  it('disables Add button at 20-row cap with tooltip', () => {
    const cappedRows = Array.from({ length: 20 }, (_, i) => ({
      ticker: `T${i}`,
      weight: 0.05,
    }));
    const cappedKeys = cappedRows.map((_, i) => `k-${i}`);
    render(<Harness initial={cappedRows} initialKeys={cappedKeys} />);
    const addBtn = screen.getByRole('button', { name: /\+ Add holding/i });
    expect(addBtn).toBeDisabled();
    expect(addBtn).toHaveAttribute('title', 'Maximum 20 holdings reached');
  });

  it('weight input has aria-invalid when value > 1', () => {
    const keys = ['k1'];
    render(<Harness initial={[{ ticker: 'SPY', weight: 1.5 }]} initialKeys={keys} />);
    const weightInput = screen.getByLabelText(/Weight for row 1/i);
    expect(weightInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('ticker input has aria-invalid when empty and row is populated', () => {
    const keys = ['k1'];
    render(<Harness initial={[{ ticker: '', weight: 0.5 }]} initialKeys={keys} />);
    const tickerInput = screen.getByLabelText(/Ticker for row 1/i);
    expect(tickerInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('row has role="group" and aria-label', () => {
    const keys = ['k1'];
    render(<Harness initial={[{ ticker: 'SPY', weight: 1.0 }]} initialKeys={keys} />);
    const group = screen.getByRole('group', { name: /Holding row 1/i });
    expect(group).toBeInTheDocument();
  });

  it('readout has aria-live="polite"', () => {
    const keys = ['k1'];
    render(<Harness initial={[{ ticker: 'SPY', weight: 1.0 }]} initialKeys={keys} />);
    const readout = screen.getByText(/Weights sum to 1\.00 ✓/);
    expect(readout).toHaveAttribute('aria-live', 'polite');
  });
});
