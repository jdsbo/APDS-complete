import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import styles from './AllocationDonut.module.css';

/*
 * AllocationDonut — mini Recharts donut showing persona.deployConfig allocation.
 * Top-3 buckets listed in legend with percentage.
 *
 * Asset-class colors are LOCKED in tokens.css (--asset-equity/bond/gold/cash/intl).
 * P-FE-4: Recharts named imports only.
 */

const COLORS = Object.freeze({
  equity: 'var(--asset-equity)',
  bond: 'var(--asset-bond)',
  gold: 'var(--asset-gold)',
  cash: 'var(--asset-cash)',
  intl: 'var(--asset-intl)',
});

const LABELS = Object.freeze({
  equity: 'Equity',
  bond: 'Bond',
  gold: 'Gold',
  cash: 'Cash',
  intl: 'Intl',
});

const ORDER = ['equity', 'bond', 'gold', 'cash', 'intl'];

/**
 * Backend deployConfig uses *Target keys (equityTarget, bondTarget, ...) per
 * src/config/constants.js PERSONAS shape. This helper accepts both shapes:
 *   { equity: 0.5, bond: 0.3, ... }       (UI-SPEC simplified shape)
 *   { equityTarget: 50, bondTarget: 30, ... } (server shape, percent values)
 * and normalizes to fractional values that sum to ~1 for the donut.
 */
function normalizeAllocations(deployConfig) {
  if (!deployConfig) return [];
  const buckets = ORDER.map((key) => {
    const directVal = deployConfig[key];
    const targetVal = deployConfig[`${key}Target`];
    const raw = directVal != null ? directVal : targetVal;
    return { key, label: LABELS[key], value: typeof raw === 'number' ? raw : 0 };
  }).filter((b) => b.value > 0);

  const total = buckets.reduce((sum, b) => sum + b.value, 0);
  if (total === 0) return [];
  return buckets.map((b) => ({ ...b, fraction: b.value / total }));
}

/**
 * @param {{ deployConfig: object | null | undefined, size?: number }} props
 */
export function AllocationDonut({ deployConfig, size = 100 }) {
  if (!deployConfig) {
    return (
      <div
        className={styles.empty}
        style={{ width: size, height: size }}
        aria-label="No allocation data"
      >
        No data
      </div>
    );
  }

  const data = normalizeAllocations(deployConfig);
  if (data.length === 0) {
    return (
      <div
        className={styles.empty}
        style={{ width: size, height: size }}
        aria-label="No allocation data"
      >
        No data
      </div>
    );
  }

  const top3 = [...data].sort((a, b) => b.fraction - a.fraction).slice(0, 3);
  const description = data.map((d) => `${d.label} ${Math.round(d.fraction * 100)}%`).join(', ');

  return (
    <div className={styles.wrapper}>
      <div className={styles.chart} aria-label={`Allocation: ${description}`}>
        <ResponsiveContainer width={size} height={size}>
          <PieChart>
            <Pie
              data={data}
              dataKey="fraction"
              innerRadius={size * 0.3}
              outerRadius={size * 0.5}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.key} fill={COLORS[d.key]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className={styles.legend} aria-label="Top allocations">
        {top3.map((d) => (
          <li key={d.key}>
            <span className={styles.dot} style={{ background: COLORS[d.key] }} aria-hidden="true" />
            {d.label} {Math.round(d.fraction * 100)}%
          </li>
        ))}
      </ul>
    </div>
  );
}
