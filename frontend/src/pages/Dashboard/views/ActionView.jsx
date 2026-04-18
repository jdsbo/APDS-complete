import styles from './Views.module.css';

/*
 * ActionView — v1.x "Action" content as a React component.
 * Surfaces actionTier, recovery estimate, and historical analogs from the
 * defense-report.
 */

function pick(report, slice, key) {
  if (slice && slice[key] != null) return slice[key];
  return report?.[key];
}

export function ActionView({ data, report }) {
  const r = report || data || {};
  const slice = data && report ? data : null;

  const actionTier = pick(r, slice, 'actionTier');
  const recovery = pick(r, slice, 'recovery');
  const analogs = pick(r, slice, 'historicalAnalogs');

  if (!actionTier && !recovery && !Array.isArray(analogs)) {
    return <p className={styles.empty}>No action data available.</p>;
  }

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>Action plan</h3>

      <div className={styles.metricsGrid}>
        {actionTier && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Recommended posture</p>
            <p className={styles.metricValue}>{actionTier}</p>
          </div>
        )}
        {recovery?.estimatedDays != null && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Estimated recovery</p>
            <p className={`${styles.metricValue} mono`}>{recovery.estimatedDays} days</p>
          </div>
        )}
        {recovery?.pace && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Recovery pace</p>
            <p className={styles.metricValue}>{recovery.pace}</p>
          </div>
        )}
        {recovery?.confidenceLevel != null && (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>Confidence</p>
            <p className={`${styles.metricValue} mono`}>{recovery.confidenceLevel}%</p>
          </div>
        )}
      </div>

      {Array.isArray(analogs) && analogs.length > 0 && (
        <div className={styles.factors}>
          <h4 className={styles.subheading}>Historical analogs</h4>
          <ul className={styles.analogList}>
            {analogs.map((a, i) => (
              <li key={i} className={styles.analogItem}>
                <p className={styles.analogHeader}>
                  <strong>{a.date}</strong>
                  {typeof a.similarity === 'number' && (
                    <span className="mono"> · {a.similarity}% similar</span>
                  )}
                </p>
                {a.description && <p className={styles.analogDesc}>{a.description}</p>}
                {a.outcome && <p className={styles.analogDesc}>Outcome: {a.outcome}</p>}
                {(a.maxDrawdown != null || a.recoveryDays != null) && (
                  <p className={styles.analogMeta}>
                    {a.maxDrawdown != null && <>Max drawdown <span className="mono">{a.maxDrawdown}%</span></>}
                    {a.maxDrawdown != null && a.recoveryDays != null && ' · '}
                    {a.recoveryDays != null && <>Recovery <span className="mono">{a.recoveryDays}d</span></>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
