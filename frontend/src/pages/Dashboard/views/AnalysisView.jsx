import styles from './Views.module.css';

/*
 * AnalysisView — v1.x "Analysis" content as a React component.
 * Renders the 5 stress signals (Vol/Macro/Credit/Micro/Position) plus
 * regime transitions and severity table from the defense-report.
 *
 * P-FE-6: defensive — accepts both `data` (slice) and `report` (full payload).
 */

function pick(report, slice, key) {
  if (slice && slice[key] != null) return slice[key];
  return report?.[key];
}

export function AnalysisView({ data, report }) {
  const r = report || data || {};
  const slice = data && report ? data : null;

  const signals = pick(r, slice, 'signals');
  const transitions = pick(r, slice, 'regimeTransitions');
  const severity = pick(r, slice, 'severity');

  if (!Array.isArray(signals) && !Array.isArray(transitions) && !severity) {
    return <p className={styles.empty}>No analysis data available.</p>;
  }

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>Stress analysis</h3>

      {Array.isArray(signals) && signals.length > 0 && (
        <div className={styles.signalsGrid}>
          {signals.map((s, i) => (
            <article key={i} className={styles.signalTile}>
              <h4 className={styles.signalName}>{s.name}</h4>
              <p className={`${styles.signalScore} mono`}>{s.score}</p>
              {s.description && <p className={styles.signalDesc}>{s.description}</p>}
              {Array.isArray(s.subSignals) && s.subSignals.length > 0 && (
                <ul className={styles.subSignalList}>
                  {s.subSignals.map((sub, j) => (
                    <li key={j} className={styles.subSignalRow}>
                      <span>{sub.name}</span>
                      <span className="mono">{sub.value}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}

      {Array.isArray(transitions) && transitions.length > 0 && (
        <div className={styles.factors}>
          <h4 className={styles.subheading}>Regime transitions (next-period probability)</h4>
          <ul className={styles.bulletList}>
            {transitions.map((t, i) => (
              <li key={i}>
                {t.to}: <span className="mono">{t.probability}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {severity && (
        <div className={styles.factors}>
          <h4 className={styles.subheading}>Drawdown severity distribution</h4>
          <ul className={styles.bulletList}>
            {Object.entries(severity).map(([key, value]) => (
              <li key={key}>
                {key}: <span className="mono">{value}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
