import { useId } from 'react';
import styles from './PersonaSelector.module.css';

/*
 * PersonaSelector — native <select> grouped by Preset / Custom personas.
 * Loading + empty + error + success states per UI-SPEC.
 * Custom personas are detected by id prefix `cp_` (cf. v1.1 personaStore.js).
 */

function formatCapital(c) {
  if (typeof c !== 'number' || !Number.isFinite(c)) return '';
  if (c >= 1_000_000_000) {
    const v = c / 1_000_000_000;
    return `$${v.toFixed(v >= 10 ? 0 : 1).replace(/\.0$/, '')}B`;
  }
  if (c >= 1_000_000) {
    const v = c / 1_000_000;
    return `$${v.toFixed(v >= 10 ? 0 : 1).replace(/\.0$/, '')}M`;
  }
  if (c >= 1_000) return `$${(c / 1_000).toFixed(0)}K`;
  return `$${c}`;
}

/**
 * @param {{
 *   personas: Array<{id: string, name: string, capital: number, isPreset?: boolean}>,
 *   activeId: string | null,
 *   onSelect: (id: string) => void,
 *   isLoading?: boolean,
 *   isError?: boolean,
 * }} props
 */
export function PersonaSelector({ personas = [], activeId, onSelect, isLoading, isError }) {
  const id = useId();

  if (isLoading) {
    return <div className={styles.placeholder}>Loading personas…</div>;
  }

  if (isError) {
    return (
      <div className={styles.error} role="alert">
        Could not load personas
      </div>
    );
  }

  if (personas.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No personas yet</p>
        <a href="/wizard" className={styles.cta}>Start wizard</a>
      </div>
    );
  }

  // Custom personas have id prefix `cp_` per personaStore.js.
  // Fall back to isPreset flag if id heuristic fails.
  const isCustom = (p) => String(p.id || '').startsWith('cp_') || p.isPreset === false;
  const presets = personas.filter((p) => !isCustom(p));
  const customs = personas.filter((p) => isCustom(p));

  return (
    <div className={styles.wrapper}>
      <label htmlFor={id} className={styles.label}>Active persona</label>
      <select
        id={id}
        value={activeId || ''}
        onChange={(e) => onSelect(e.target.value)}
        className={styles.select}
        aria-label="Active persona"
      >
        <option value="" disabled>Choose a persona</option>
        {presets.length > 0 && (
          <optgroup label="Preset">
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}{p.capital ? ` — ${formatCapital(p.capital)}` : ''}
              </option>
            ))}
          </optgroup>
        )}
        {customs.length > 0 && (
          <optgroup label="Custom">
            {customs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}{p.capital ? ` — ${formatCapital(p.capital)}` : ''}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  );
}
