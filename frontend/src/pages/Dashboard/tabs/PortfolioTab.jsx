import { useAppStore } from '../../../store/appStore.js';
import { useDefenseReport, usePersonas } from '../../../lib/hooks/useApi.js';
import { ActionView } from '../views/ActionView.jsx';
import { DeployView } from '../views/DeployView.jsx';
import styles from './Tabs.module.css';

/*
 * PortfolioTab — surfaces v1.x DeployView (target allocation + holdings) and
 * ActionView (recommended posture + recovery + analogs). Both consume the
 * same /api/defense-report payload.
 */

export function PortfolioTab() {
  const activeId = useAppStore((s) => s.persona.activeId);
  const { data: report } = useDefenseReport(activeId);
  const { data: personas } = usePersonas();
  const activePersona = Array.isArray(personas)
    ? personas.find((p) => p.id === activeId)
    : null;

  if (!activeId) {
    return (
      <div
        id="tabpanel-portfolio"
        role="tabpanel"
        aria-labelledby="tab-portfolio"
        className={styles.tabContent}
      >
        <p className={styles.placeholder}>Select a persona to view portfolio.</p>
      </div>
    );
  }

  return (
    <div
      id="tabpanel-portfolio"
      role="tabpanel"
      aria-labelledby="tab-portfolio"
      className={styles.tabContent}
    >
      {activePersona && <h2 style={{ margin: 0 }}>{activePersona.name}</h2>}
      {report && <DeployView report={report} persona={activePersona} />}
      {report && <ActionView report={report} />}
    </div>
  );
}
