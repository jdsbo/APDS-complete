import { useId } from 'react';
import styles from './RadioGroup.module.css';

/*
 * RadioGroup — accessible radio group used by every wizard radio step.
 *
 * Native <input type="radio"> + <label> pattern: input is visually hidden but
 * remains in the DOM so screen readers and keyboard users get correct
 * semantics (arrow keys cycle, Tab moves to next field, Space/Enter selects).
 *
 * Selected state: 2px --accent border + --bg-tertiary tint
 * Hover: --border-strong
 * Focus-visible: 2px --accent outline (UI-SPEC option-row behavior)
 *
 * @param {object} props
 * @param {string} props.name           radio group name (also used as label htmlFor prefix)
 * @param {Array<{value, label}>} props.options
 * @param {string|number} props.value   currently selected value
 * @param {Function} props.onChange     receives selected value
 * @param {string} props.label          group heading (h2-styled legend)
 * @param {string} [props.description]  optional sub-text
 * @param {string} [props.error]        optional inline error text
 */
export function RadioGroup({ name, options, value, onChange, label, description, error }) {
  const groupId = useId();
  const errorId = `${groupId}-error`;
  const descId = `${groupId}-desc`;
  const describedBy = [description ? descId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <fieldset
      className={styles.fieldset}
      aria-describedby={describedBy || undefined}
    >
      <legend className={styles.legend}>{label}</legend>
      {description && (
        <p id={descId} className={styles.description}>
          {description}
        </p>
      )}
      <div className={styles.options} role="radiogroup">
        {options.map((opt) => {
          const id = `${name}-${opt.value}`;
          const isSelected = value === opt.value;
          return (
            <div key={String(opt.value)} className={styles.optionWrapper}>
              <input
                type="radio"
                id={id}
                name={name}
                value={opt.value}
                checked={isSelected}
                onChange={() => onChange(opt.value)}
                className={styles.input}
              />
              <label
                htmlFor={id}
                className={`${styles.label} ${isSelected ? styles.selected : ''}`}
              >
                {opt.label}
              </label>
            </div>
          );
        })}
      </div>
      {error && (
        <p id={errorId} role="alert" aria-live="polite" className={styles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
