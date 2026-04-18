import { regimeFromScore, REGIME_LABELS } from '../../lib/regimeFromScore.js';
import styles from './StressScoreRing.module.css';

/*
 * StressScoreRing — SVG circular progress ring (0-100) with regime color.
 * UI-SPEC component spec section. All five state-matrix entries are implemented:
 *   loading | empty | error | success | stale
 *
 * Visual: base ring + filled arc + centered numeric score + regime label.
 * Accessibility: role="meter" with aria-valuenow/min/max + aria-label that
 * spells out the regime, so screen readers announce the full meaning.
 *
 * P-MC-5: never silent — empty/error/loading states render explicit copy.
 */

/**
 * @param {{
 *   score: number | null,
 *   size?: number,
 *   state?: 'loading' | 'empty' | 'error' | 'success' | 'stale',
 *   staleAt?: string,
 * }} props
 */
export function StressScoreRing({ score, size = 120, state = 'success', staleAt }) {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  // ─── Loading state ────────────────────────────────────────
  if (state === 'loading') {
    return (
      <div
        className={styles.wrapper}
        style={{ width: size, height: size }}
        aria-busy="true"
        aria-label="Loading stress score"
      >
        <svg width={size} height={size}>
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke="var(--border)"
            strokeWidth={stroke}
            fill="none"
            className={styles.pulsing}
          />
        </svg>
        <div className={styles.center}>
          <div className={styles.score}>...</div>
        </div>
      </div>
    );
  }

  // ─── Error state (checked before empty so null+error doesn't fall through) ──
  if (state === 'error') {
    return (
      <div
        className={styles.wrapper}
        style={{ width: size, height: size }}
        aria-label="Stress score unavailable"
      >
        <svg width={size} height={size}>
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke="var(--destructive)"
            strokeWidth={stroke}
            fill="none"
          />
        </svg>
        <div className={styles.center}>
          <div className={styles.score} style={{ color: 'var(--destructive)' }}>!</div>
          <div className={styles.label} style={{ color: 'var(--destructive)' }}>Unavailable</div>
        </div>
      </div>
    );
  }

  // ─── Empty state ──────────────────────────────────────────
  if (state === 'empty' || score == null) {
    return (
      <div
        className={styles.wrapper}
        style={{ width: size, height: size }}
        aria-label="No stress score available"
      >
        <svg width={size} height={size}>
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke="var(--border)"
            strokeWidth={stroke}
            fill="none"
            strokeDasharray="4 4"
          />
        </svg>
        <div className={styles.center}>
          <div className={styles.score}>--</div>
          <div className={styles.label}>No data</div>
        </div>
      </div>
    );
  }

  // ─── Success / stale state ────────────────────────────────
  const regime = regimeFromScore(score);
  const arcColor = `var(--stress-${regime})`;
  const dashOffset = circumference * (1 - score / 100);
  const isStale = state === 'stale';

  return (
    <div
      className={styles.wrapper}
      style={{ width: size, height: size }}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={score}
      aria-label={`Portfolio stress score: ${score} out of 100, ${REGIME_LABELS[regime]}`}
    >
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke="var(--border)"
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={isStale ? '6 6' : undefined}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke={arcColor}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className={styles.center}>
        <div className={styles.score} style={{ color: arcColor }}>{score}</div>
        <div className={styles.label} style={{ color: arcColor }}>{REGIME_LABELS[regime]}</div>
        {isStale && staleAt && (
          <div className={styles.staleNote} title={`Data from ${staleAt}`}>(cached)</div>
        )}
      </div>
    </div>
  );
}
