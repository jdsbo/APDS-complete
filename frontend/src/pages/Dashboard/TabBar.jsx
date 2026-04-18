import { useAppStore } from '../../store/appStore.js';
import styles from './TabBar.module.css';

/*
 * TabBar — 5-tab navigation for the dashboard.
 * role="tablist" / role="tab" / aria-selected / aria-controls per WAI-ARIA
 * tab pattern. Arrow keys cycle between tabs.
 */

const TABS = Object.freeze([
  { id: 'forecast', label: 'Forecast' },
  { id: 'news', label: 'News' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'insights', label: 'Insights' },
  { id: 'settings', label: 'Settings' },
]);

export function TabBar() {
  const activeTab = useAppStore((s) => s.ui.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  function handleKeyDown(e, idx) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveTab(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  }

  return (
    <nav role="tablist" aria-label="Dashboard tabs" className={styles.tablist}>
      {TABS.map((tab, idx) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`${styles.tab} ${isActive ? styles.active : ''}`}
            type="button"
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
