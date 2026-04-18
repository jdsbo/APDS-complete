import { lazy, Suspense } from 'react';
import { useAppStore } from '../../../store/appStore.js';
import { usePersonas, useDefenseReport } from '../../../lib/hooks/useApi.js';
import { Skeleton } from '../../../components/Skeleton/Skeleton.jsx';
import { SummaryView } from '../views/SummaryView.jsx';
import styles from './Tabs.module.css';

/*
 * ForecastTab — default tab. Renders v1.x Summary content (stress score / regime
 * top factors) and the Recharts forecast chart.
 *
 * P-FE-4: ForecastChart is React.lazy() so the Recharts chunk is loaded only
 * when this tab is activated. Vite manualChunks emits a separate `recharts`
 * chunk; the lazy import + Suspense ensures the user pays no JS cost for the
 * chart on the initial dashboard render.
 */

const ForecastChart = lazy(() =>
  import('../../../components/ForecastChart/ForecastChart.jsx').then((m) => ({
    default: m.ForecastChart,
  }))
);

export function ForecastTab() {
  const activeId = useAppStore((s) => s.persona.activeId);
  const { data: personas } = usePersonas();
  const { data: report } = useDefenseReport(activeId);
  const activePersona = Array.isArray(personas)
    ? personas.find((p) => p.id === activeId)
    : null;

  if (!activeId) {
    return (
      <div
        id="tabpanel-forecast"
        role="tabpanel"
        aria-labelledby="tab-forecast"
        className={styles.tabContent}
      >
        <p className={styles.placeholder}>Select a persona to see the forecast.</p>
      </div>
    );
  }

  return (
    <div
      id="tabpanel-forecast"
      role="tabpanel"
      aria-labelledby="tab-forecast"
      className={styles.tabContent}
    >
      {report && <SummaryView report={report} />}

      <Suspense fallback={<Skeleton width="100%" height={400} borderRadius="8px" />}>
        <ForecastChart
          personaId={activeId}
          personaName={activePersona?.name}
          capital={activePersona?.capital || 1}
        />
      </Suspense>
    </div>
  );
}
