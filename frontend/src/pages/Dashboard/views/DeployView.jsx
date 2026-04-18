import styles from './Views.module.css';

/*
 * DeployView — v1.x "Deploy" content as a React component.
 * Renders the persona's deployConfig (5-bucket allocation) + holdings list
 * (PRESET_HOLDINGS for preset personas).
 */

const ASSET_LABELS = Object.freeze({
  equity: 'Equity',
  bond: 'Bond',
  gold: 'Gold',
  cash: 'Cash',
  intl: 'International',
});

const ASSET_COLORS = Object.freeze({
  equity: 'var(--asset-equity)',
  bond: 'var(--asset-bond)',
  gold: 'var(--asset-gold)',
  cash: 'var(--asset-cash)',
  intl: 'var(--asset-intl)',
});

function normalizeBuckets(deployConfig) {
  if (!deployConfig) return [];
  const keys = ['equity', 'bond', 'gold', 'cash', 'intl'];
  const buckets = keys
    .map((k) => {
      const direct = deployConfig[k];
      const target = deployConfig[`${k}Target`];
      const value = direct != null ? direct : target;
      return { key: k, label: ASSET_LABELS[k], value: typeof value === 'number' ? value : 0 };
    })
    .filter((b) => b.value > 0);

  const total = buckets.reduce((s, b) => s + b.value, 0);
  if (total === 0) return [];
  return buckets.map((b) => ({ ...b, pct: (b.value / total) * 100 }));
}

function pick(report, slice, key) {
  if (slice && slice[key] != null) return slice[key];
  return report?.[key];
}

/**
 * @param {{ data?: object, report?: object, persona?: object }} props
 */
export function DeployView({ data, report, persona }) {
  const r = report || data || {};
  const slice = data && report ? data : null;

  const deployConfig = persona?.deployConfig || pick(r, slice, 'deployConfig');
  const holdings = pick(r, slice, 'holdings');
  const buckets = normalizeBuckets(deployConfig);

  if (buckets.length === 0 && !Array.isArray(holdings)) {
    return <p className={styles.empty}>No deployment data available.</p>;
  }

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>Deploy strategy</h3>

      {buckets.length > 0 && (
        <div>
          <h4 className={styles.subheading}>Target allocation</h4>
          <ul className={styles.allocList}>
            {buckets.map((b) => (
              <li key={b.key} className={styles.allocRow}>
                <span
                  className={styles.allocDot}
                  style={{ background: ASSET_COLORS[b.key] }}
                  aria-hidden="true"
                />
                <span className={styles.allocLabel}>{b.label}</span>
                <span className={`${styles.allocPct} mono`}>{b.pct.toFixed(0)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(holdings) && holdings.length > 0 && (
        <div className={styles.factors}>
          <h4 className={styles.subheading}>Holdings ({holdings.length})</h4>
          <table className={styles.holdingsTable}>
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Name</th>
                <th>Weight</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((h, i) => (
                <tr key={`${h.ticker || 'h'}-${i}`}>
                  <td className="mono">{h.ticker}</td>
                  <td>{h.name || '—'}</td>
                  <td className="mono">
                    {typeof h.weight === 'number' ? `${(h.weight * 100).toFixed(1)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
