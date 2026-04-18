import { useState, useMemo } from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { ChipGroup } from '../ChipGroup/ChipGroup.jsx';
import { Skeleton } from '../Skeleton/Skeleton.jsx';
import { Button } from '../Button/Button.jsx';
import { useForecast } from '../../lib/hooks/useApi.js';
import { IconAlert } from '../../icons/index.jsx';
import styles from './ForecastChart.module.css';

/*
 * ForecastChart — Recharts ComposedChart rendering P10/P50/P90 Monte Carlo bands.
 * Implements FCST-07.
 *
 * Pitfalls owned:
 *   P-FE-4 — Recharts named imports only; component lazy-loaded by ForecastTab.
 *   P-MC-5 — Always renders the band (Area on band data) AND the P50 line. There
 *     is no prop to disable the band — single-line projections are forbidden.
 *   P-ST-2 — Horizon switching is discrete (chip click). TanStack Query swaps
 *     the query key so refetch happens once per click, not on every keystroke.
 *
 * B-4 (Phase 7): backend returns startValue=1 normalized; we multiply each band
 * value by `capital` so dollar amounts render correctly. Falls back to 1 if no
 * capital is provided (raw normalized fractions).
 */

const HORIZON_OPTIONS = Object.freeze([
  { value: '1y', label: '1y' },
  { value: '5y', label: '5y' },
  { value: '10y', label: '10y' },
  { value: '20y', label: '20y' },
]);

const FALLBACK_DISCLAIMER =
  'Simulated outcomes based on historical volatility. Past performance does not guarantee future results.';

function formatCurrency(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K`;
  return `$${Math.round(v)}`;
}

function tooltipFormatter(value, name) {
  // For the Area "band" series, value is [low, high] — we render both.
  if (Array.isArray(value)) {
    return [`${formatCurrency(value[0])} – ${formatCurrency(value[1])}`, 'P10 / P90'];
  }
  return [formatCurrency(value), name];
}

/**
 * @param {{
 *   personaId: string,
 *   personaName?: string,
 *   capital?: number,
 *   defaultHorizon?: '1y'|'5y'|'10y'|'20y',
 * }} props
 */
export function ForecastChart({
  personaId,
  personaName = '',
  capital = 1,
  defaultHorizon = '5y',
}) {
  const [horizon, setHorizon] = useState(defaultHorizon);
  const { data, isLoading, isError, error, refetch, isFetching } = useForecast(personaId, horizon);

  const chartData = useMemo(() => {
    if (!data?.bands) return [];
    const { p10, p50, p90 } = data.bands;
    if (!Array.isArray(p10) || !Array.isArray(p50) || !Array.isArray(p90)) return [];

    const startYear = new Date().getFullYear();
    const yearsTotal = parseInt(horizon, 10) || 1;
    const stepCount = Math.max(1, (data.steps || p50.length - 1));
    const stepsPerYear = stepCount / yearsTotal;
    const scale = typeof capital === 'number' && capital > 0 ? capital : 1;

    return p50.map((mid, i) => ({
      year: startYear + Math.round(i / stepsPerYear),
      p10: p10[i] * scale,
      p50: mid * scale,
      p90: p90[i] * scale,
      band: [p10[i] * scale, p90[i] * scale],
    }));
  }, [data, capital, horizon]);

  const successCallout = useMemo(() => {
    if (!data || chartData.length === 0) return null;
    const pct = Math.round((data.successRate || 0) * 100);
    const final = chartData[chartData.length - 1];
    return {
      pct,
      finalP50: final?.p50 ?? 0,
      finalYear: final?.year ?? '',
    };
  }, [data, chartData]);

  return (
    <section className={styles.section} aria-label="Forecast chart">
      <header className={styles.header}>
        <h3 className={styles.title}>
          {personaName ? `${horizon} projection — ${personaName}` : `${horizon} projection`}
        </h3>
        <ChipGroup
          name="horizon"
          options={HORIZON_OPTIONS}
          value={horizon}
          onChange={setHorizon}
          ariaLabel="Forecast horizon"
        />
      </header>

      <div className={styles.chartArea}>
        {isLoading && <Skeleton width="100%" height={300} borderRadius="8px" />}

        {isError && (
          <div className={styles.errorState} role="alert">
            <IconAlert size={32} color="var(--destructive)" />
            <p>{error?.message || 'Could not load forecast data.'}</p>
            <Button variant="secondary" onClick={() => refetch()}>Retry</Button>
          </div>
        )}

        {!isLoading && !isError && chartData.length > 0 && (
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 40, bottom: 10 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="year"
                stroke="var(--text-muted)"
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
              />
              <YAxis
                tickFormatter={formatCurrency}
                stroke="var(--text-muted)"
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
              />
              <Tooltip
                formatter={tooltipFormatter}
                contentStyle={{
                  background: 'var(--bg-tertiary)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  color: 'var(--text-primary)',
                }}
                labelStyle={{ color: 'var(--text-primary)' }}
              />
              {/* P-MC-5: ALWAYS render the band first (Area on tuple data) */}
              <Area
                type="monotone"
                dataKey="band"
                stroke="none"
                fill="var(--accent)"
                fillOpacity={0.2}
                isAnimationActive={false}
              />
              {/* P50 line on top of band */}
              <Line
                type="monotone"
                dataKey="p50"
                stroke="var(--text-primary)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}

        {!isLoading && !isError && chartData.length === 0 && (
          <div className={styles.empty}>
            <strong>Forecast unavailable</strong>
            <p>We could not load projection data for this persona. Try switching personas or refresh the page.</p>
          </div>
        )}
      </div>

      {successCallout && (
        <div className={styles.callout}>
          <h4 className={styles.calloutHeading}>{successCallout.pct}% success rate</h4>
          <p className={styles.calloutBody}>
            {successCallout.pct} of 100 simulated paths reach above {formatCurrency(capital || 1)} by {successCallout.finalYear}.
          </p>
        </div>
      )}

      <p className={styles.disclaimer}>
        {data?.disclaimer || FALLBACK_DISCLAIMER}
      </p>

      {isFetching && !isLoading && (
        <p className={styles.refetching} aria-live="polite">Updating…</p>
      )}
    </section>
  );
}
