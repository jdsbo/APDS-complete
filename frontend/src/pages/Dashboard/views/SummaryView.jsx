import styles from './Views.module.css';

/*
 * SummaryView — v1.x "Summary" content as a React component.
 *
 * Per Phase 7 reportBuilder.js, the defense-report does NOT have a
 * `report.views.summary` envelope; the relevant fields live at top level:
 *   stressScore.score, regime, actionTier, velocity, velocityReading,
 *   topFactors[], portfolioImpact, severity, regimeTransitions[]
 *
 * P-FE-6: this component preserves v1.x behavior by reading those top-level
 * fields with defensive fallbacks. Callers can pass either the full report or
 * a pre-extracted summary slice — either shape is honored.
 */

function pickField(report, slice, key) {
  if (slice && slice[key] != null) return slice[key];
  return report?.[key];
}

/**
 * @param {{ data?: object, report?: object }} props
 *  - `data` is the explicit summary slice (if a future report version wraps it).
 *  - `report` is the full /api/defense-report payload.
 */
export function SummaryView({ data, report }) {
  const r = report || data || {};
  const slice = data && report ? data : null;

  const score = pickField(r, slice, 'stressScore');
  const numericScore = typeof score === 'object' ? score?.score : score;
  const regime = pickField(r, slice, 'regime');
  const actionTier = pickField(r, slice, 'actionTier');
  const velocityReading = pickField(r, slice, 'velocityReading') || pickField(r, slice, 'velocity');
  const portfolioImpact = pickField(r, slice, 'portfolioImpact');
  const topFactors = pickField(r, slice, 'topFactors');

  if (numericScore == null && !regime) {
    return <p className={styles.empty}>No summary data available.</p>;
  }

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>Summary</h3>

      <div className={styles.metricsGrid}>
        {numericScore != null && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Stress score</p>
            <p className={`${styles.metricValue} mono`}>{numericScore}</p>
          </div>
        )}
        {regime && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Regime</p>
            <p className={styles.metricValue}>{regime}</p>
          </div>
        )}
        {actionTier && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Action tier</p>
            <p className={styles.metricValue}>{actionTier}</p>
          </div>
        )}
        {velocityReading && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Velocity</p>
            <p className={styles.metricValue}>{String(velocityReading)}</p>
          </div>
        )}
        {portfolioImpact != null && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Portfolio impact</p>
            <p className={`${styles.metricValue} mono`}>{portfolioImpact}%</p>
          </div>
        )}
      </div>

      {Array.isArray(topFactors) && topFactors.length > 0 && (
        <div className={styles.factors}>
          <h4 className={styles.subheading}>Top factors</h4>
          <ul className={styles.bulletList}>
            {topFactors.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
