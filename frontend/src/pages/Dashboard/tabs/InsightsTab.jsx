import { useAppStore } from '../../../store/appStore.js';
import { useDefenseReport } from '../../../lib/hooks/useApi.js';
import { AnalysisView } from '../views/AnalysisView.jsx';
import { InsightsView } from '../views/InsightsView.jsx';
import styles from './Tabs.module.css';

/*
 * InsightsTab — surfaces v1.x AnalysisView (5 stress signals + transitions +
 * severity) and InsightsView (market insight cards from buildInsights()).
 */

export function InsightsTab() {
  const activeId = useAppStore((s) => s.persona.activeId);
  const { data: report } = useDefenseReport(activeId);

  if (!activeId) {
    return (
      <div
        id="tabpanel-insights"
        role="tabpanel"
        aria-labelledby="tab-insights"
        className={styles.tabContent}
      >
        <p className={styles.placeholder}>Select a persona to view insights.</p>
      </div>
    );
  }

  return (
    <div
      id="tabpanel-insights"
      role="tabpanel"
      aria-labelledby="tab-insights"
      className={styles.tabContent}
    >
      {report && <AnalysisView report={report} />}
      {report && <InsightsView report={report} />}
    </div>
  );
}
