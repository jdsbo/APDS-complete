/*
 * Pure helper: maps a 0-100 stress score to a regime label per UI-SPEC ranges.
 * Used by StressScoreRing and any UI surface that color-codes a stress score.
 *
 * UI-SPEC thresholds (Color > Stress regime colors section):
 *   0-24  -> calm
 *   25-49 -> elevated
 *   50-74 -> high
 *   75-100-> extreme
 *
 * Out-of-range values clamp to the nearest extreme (defensive — never throw).
 */

export const REGIME_LABELS = Object.freeze({
  calm: 'Calm',
  elevated: 'Elevated',
  high: 'High',
  extreme: 'Extreme',
});

/**
 * @param {number} score - 0..100 stress score
 * @returns {'calm'|'elevated'|'high'|'extreme'}
 */
export function regimeFromScore(score) {
  const numeric = typeof score === 'number' && Number.isFinite(score) ? score : 0;
  const clamped = Math.max(0, Math.min(100, numeric));
  if (clamped < 25) return 'calm';
  if (clamped < 50) return 'elevated';
  if (clamped < 75) return 'high';
  return 'extreme';
}
