import { useMemo } from 'react';
import { Button } from '../Button/Button.jsx';
import { IconX } from '../../icons/index.jsx';
import {
  computeWeightSum,
  isWeightSumValid,
  WEIGHT_SUM_TOLERANCE,
} from './weightSum.js';
import styles from './HoldingsEditor.module.css';

/*
 * HoldingsEditor — controlled component for editing [{ticker, weight}] arrays.
 *
 * Parent owns `value` + a parallel `keys` array (crypto.randomUUID() per row) for
 * React reconciliation stability across add/remove. Do NOT use idx as React key —
 * removing a row would reuse the wrong DOM node for focus/state.
 *
 * Empty value is valid: the parent MAY pass [] (and empty keys []) to indicate
 * "use backend fallback chain" — the editor renders a single placeholder row with
 * disabled inputs and a muted readout. Any user interaction ("+ Add holding")
 * fires onChange/onKeysChange with a single fresh row + its UUID.
 *
 * Consumers: Wizard StepHoldings (plan 10-02), Settings Edit modal (plan 10-03).
 */

const MAX_ROWS = 20;

export function HoldingsEditor({
  value,
  onChange,
  keys,
  onKeysChange,
  showValidation = true,
}) {
  const hasRows = Array.isArray(value) && value.length > 0;
  const total = useMemo(() => computeWeightSum(value), [value]);
  const valid = useMemo(() => isWeightSumValid(value), [value]);
  const atCap = hasRows && value.length >= MAX_ROWS;

  function updateRow(idx, patch) {
    if (!hasRows) return;
    onChange([
      ...value.slice(0, idx),
      { ...value[idx], ...patch },
      ...value.slice(idx + 1),
    ]);
  }

  function addRow() {
    if (atCap) return;
    const nextValue = hasRows
      ? [...value, { ticker: '', weight: 0 }]
      : [{ ticker: '', weight: 0 }];
    const nextKeys = hasRows
      ? [...keys, crypto.randomUUID()]
      : [crypto.randomUUID()];
    onChange(nextValue);
    onKeysChange(nextKeys);
  }

  function removeRow(idx) {
    if (!hasRows) return;
    onChange([...value.slice(0, idx), ...value.slice(idx + 1)]);
    onKeysChange([...keys.slice(0, idx), ...keys.slice(idx + 1)]);
  }

  // Empty state: render one disabled placeholder row for visual anchor.
  const displayRows = hasRows ? value : [{ ticker: '', weight: 0 }];
  const displayKeys = hasRows ? keys : ['__empty_placeholder__'];

  const readoutClass = !hasRows
    ? styles.readoutMuted
    : valid
      ? styles.readoutValid
      : styles.readoutInvalid;

  const readoutText = !hasRows
    ? 'Weights sum to 0.00 — leave empty to use risk-profile default'
    : valid
      ? `Weights sum to ${total.toFixed(2)} ✓`
      : `Weights sum to ${total.toFixed(2)} (needs 1.00 ±${WEIGHT_SUM_TOLERANCE.toFixed(2)})`;

  return (
    <div className={styles.editor}>
      <div className={styles.headerRow} aria-hidden="true">
        <span className={styles.headerLabel}>Ticker</span>
        <span className={styles.headerLabel} style={{ textAlign: 'right' }}>
          Weight
        </span>
        <span />
      </div>
      {displayRows.map((row, idx) => {
        const tickerTrimmed = String(row.ticker || '').trim();
        const tickerInvalid = hasRows && tickerTrimmed === '';
        const weightNum = Number(row.weight);
        const weightInvalid =
          hasRows && (Number.isNaN(weightNum) || weightNum < 0 || weightNum > 1);
        const removeLabel = tickerTrimmed
          ? `Remove ${tickerTrimmed} row`
          : `Remove row ${idx + 1}`;
        return (
          <div
            key={displayKeys[idx]}
            className={styles.row}
            role="group"
            aria-label={`Holding row ${idx + 1}`}
          >
            <input
              type="text"
              maxLength={10}
              value={row.ticker}
              onChange={(e) => updateRow(idx, { ticker: e.target.value })}
              onBlur={(e) =>
                updateRow(idx, { ticker: e.target.value.trim().toUpperCase() })
              }
              aria-label={`Ticker for row ${idx + 1}`}
              aria-invalid={tickerInvalid ? 'true' : undefined}
              className={styles.tickerInput}
              disabled={!hasRows}
            />
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              inputMode="decimal"
              value={row.weight}
              onChange={(e) =>
                updateRow(idx, { weight: Number(e.target.value) })
              }
              aria-label={`Weight for row ${idx + 1}`}
              aria-invalid={weightInvalid ? 'true' : undefined}
              className={styles.weightInput}
              disabled={!hasRows}
            />
            <button
              type="button"
              onClick={() => removeRow(idx)}
              aria-label={removeLabel}
              className={styles.removeButton}
              disabled={!hasRows}
            >
              <IconX size={20} />
            </button>
          </div>
        );
      })}
      <Button
        variant="secondary"
        onClick={addRow}
        disabled={atCap}
        className={styles.addButton}
        title={atCap ? 'Maximum 20 holdings reached' : undefined}
      >
        + Add holding
      </Button>
      {atCap && (
        <p className={styles.capHelper}>Maximum 20 holdings reached</p>
      )}
      {showValidation && (
        <p className={readoutClass} aria-live="polite">
          {readoutText}
        </p>
      )}
    </div>
  );
}
