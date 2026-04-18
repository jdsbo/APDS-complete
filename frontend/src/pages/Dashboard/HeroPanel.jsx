import { useEffect } from 'react';
import { PersonaSelector } from '../../components/PersonaSelector/PersonaSelector.jsx';
import { StressScoreRing } from '../../components/StressScoreRing/StressScoreRing.jsx';
import { AllocationDonut } from '../../components/AllocationDonut/AllocationDonut.jsx';
import { useAppStore } from '../../store/appStore.js';
import { usePersonas, useDefenseReport } from '../../lib/hooks/useApi.js';
import styles from './HeroPanel.module.css';

/*
 * HeroPanel — top of the dashboard. 3-column grid per UI-SPEC Hero spec:
 *   left: PersonaSelector
 *   center: StressScoreRing (120px)
 *   right: AllocationDonut (100px) + top-3 legend
 *
 * Auto-selects the first persona on first mount when nothing is active so the
 * dashboard isn't dead on first load. The /api/defense-report response wraps
 * the score: `report.stressScore.score` (number) — see src/services/reportBuilder.js.
 */

export function HeroPanel() {
  const activeId = useAppStore((s) => s.persona.activeId);
  const setActivePersona = useAppStore((s) => s.setActivePersona);
  const { data: personas, isLoading: personasLoading, isError: personasError } = usePersonas();
  const { data: report, isLoading: reportLoading, isError: reportError } = useDefenseReport(activeId);

  // Auto-select the first persona once the personas list arrives if nothing
  // is selected yet. Wizard handoff URL (?persona=<id>) is handled in DashboardLayout.
  useEffect(() => {
    if (!activeId && Array.isArray(personas) && personas.length > 0) {
      setActivePersona(personas[0].id);
    }
  }, [activeId, personas, setActivePersona]);

  function handleSelect(id) {
    setActivePersona(id);
  }

  const activePersona = Array.isArray(personas)
    ? personas.find((p) => p.id === activeId)
    : null;

  // Backend wraps score in an object: report.stressScore = { score, trend, day5, ... }
  const numericScore =
    typeof report?.stressScore === 'object'
      ? report.stressScore?.score
      : report?.stressScore;

  let stressState = 'success';
  if (!activeId) stressState = 'empty';
  else if (reportLoading) stressState = 'loading';
  else if (reportError) stressState = 'error';
  else if (numericScore == null) stressState = 'empty';

  return (
    <header className={styles.hero}>
      <div className={styles.left}>
        <PersonaSelector
          personas={personas || []}
          activeId={activeId}
          onSelect={handleSelect}
          isLoading={personasLoading}
          isError={personasError}
        />
      </div>
      <div className={styles.center}>
        <StressScoreRing
          score={numericScore ?? null}
          state={stressState}
          size={120}
        />
      </div>
      <div className={styles.right}>
        <AllocationDonut
          deployConfig={activePersona?.deployConfig}
          size={100}
        />
      </div>
    </header>
  );
}
