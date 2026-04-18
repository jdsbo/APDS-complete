import styles from './Views.module.css';

/*
 * InsightsView — v1.x "Insights" content as a React component.
 * Renders the array of market insight cards from buildInsights() (each with
 * id/title/category/priority/summary/details/tickers).
 */

const PRIORITY_COLORS = Object.freeze({
  critical: 'var(--stress-extreme)',
  high: 'var(--stress-high)',
  moderate: 'var(--stress-elevated)',
  low: 'var(--stress-calm)',
});

function pick(report, slice, key) {
  if (slice && slice[key] != null) return slice[key];
  return report?.[key];
}

export function InsightsView({ data, report }) {
  const r = report || data || {};
  const slice = data && report ? data : null;

  // The defense-report exposes insights at the top level (Array). Allow either
  // a wrapping `data.insights` object or a direct array.
  const list =
    pick(r, slice, 'insights') ||
    (Array.isArray(data) ? data : null);

  if (!Array.isArray(list) || list.length === 0) {
    return <p className={styles.empty}>Insights will appear here.</p>;
  }

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>Market insights</h3>
      <div className={styles.insightsGrid}>
        {list.map((insight) => (
          <article key={insight.id} className={styles.insightCard}>
            <header className={styles.insightHeader}>
              <h4 className={styles.insightTitle}>{insight.title}</h4>
              {insight.priority && (
                <span
                  className={styles.insightBadge}
                  style={{
                    background: `color-mix(in srgb, ${PRIORITY_COLORS[insight.priority] || 'var(--text-muted)'} 20%, transparent)`,
                    color: PRIORITY_COLORS[insight.priority] || 'var(--text-muted)',
                  }}
                >
                  {insight.priority}
                </span>
              )}
            </header>
            {insight.category && (
              <p className={styles.insightCategory}>{insight.category}</p>
            )}
            {insight.summary && (
              <p className={styles.insightSummary}>{insight.summary}</p>
            )}
            {Array.isArray(insight.details) && insight.details.length > 0 && (
              <ul className={styles.detailsList}>
                {insight.details.map((d, i) => (
                  <li key={i} className={styles.detailRow}>
                    <span className={styles.detailLabel}>{d.label}</span>
                    <span className={`${styles.detailValue} mono`}>{d.value}</span>
                  </li>
                ))}
              </ul>
            )}
            {Array.isArray(insight.tickers) && insight.tickers.length > 0 && (
              <ul className={styles.tickerList}>
                {insight.tickers.map((t) => (
                  <li key={t.symbol} className={styles.tickerRow}>
                    <span className="mono">{t.symbol}</span>
                    <span className={styles.tickerName}>{t.name}</span>
                    {typeof t.price === 'number' && (
                      <span className="mono">${t.price.toFixed(2)}</span>
                    )}
                    {typeof t.changePct === 'number' && (
                      <span
                        className="mono"
                        style={{
                          color: t.changePct > 0 ? 'var(--signal-bullish)' :
                                 t.changePct < 0 ? 'var(--signal-bearish)' :
                                 'var(--text-muted)',
                        }}
                      >
                        {t.changePct >= 0 ? '+' : ''}{t.changePct.toFixed(2)}%
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
