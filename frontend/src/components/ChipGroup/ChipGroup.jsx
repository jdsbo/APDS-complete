import styles from './ChipGroup.module.css';

/*
 * ChipGroup — pill-shaped radio selector used for forecast horizon (1y/5y/10y/20y)
 * and any future single-choice picker. Keyboard navigation: ArrowLeft/Right cycle.
 *
 * Roles per UI-SPEC accessibility section:
 *   container -> role="radiogroup"
 *   each chip -> role="radio" + aria-checked
 */

/**
 * @param {{
 *   name: string,
 *   options: Array<{value: string, label: string}>,
 *   value: string,
 *   onChange: (value: string) => void,
 *   ariaLabel?: string,
 * }} props
 */
export function ChipGroup({ name, options, value, onChange, ariaLabel }) {
  function handleKeyDown(e, idx) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = options[(idx + 1) % options.length];
      onChange(next.value);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = options[(idx - 1 + options.length) % options.length];
      onChange(prev.value);
    }
  }

  return (
    <div className={styles.group} role="radiogroup" aria-label={ariaLabel || name}>
      {options.map((opt, idx) => {
        const isActive = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`${styles.chip} ${isActive ? styles.active : ''}`}
            tabIndex={isActive ? 0 : -1}
            data-name={name}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
