import { useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store/appStore.js';
import { HeroPanel } from './HeroPanel.jsx';
import { TabBar } from './TabBar.jsx';
import { Footer } from './Footer.jsx';
import { ForecastTab } from './tabs/ForecastTab.jsx';
import { NewsTab } from './tabs/NewsTab.jsx';
import { PortfolioTab } from './tabs/PortfolioTab.jsx';
import { InsightsTab } from './tabs/InsightsTab.jsx';
import { SettingsTab } from './tabs/SettingsTab.jsx';
import { SignalDetailView } from './tabs/SignalDetailView.jsx';
import styles from './DashboardLayout.module.css';

/*
 * DashboardLayout — orchestrator. Composes Hero (always visible) + TabBar +
 * active tab content + Footer. Two routes converge here:
 *   /dashboard                   -> active tab from store
 *   /dashboard/signals/:ticker   -> SignalDetailView, tab bar highlights News
 *
 * Wizard handoff: ?persona=<id> on /dashboard sets the active persona on mount.
 */

const TAB_COMPONENTS = Object.freeze({
  forecast: ForecastTab,
  news: NewsTab,
  portfolio: PortfolioTab,
  insights: InsightsTab,
  settings: SettingsTab,
});

export function DashboardLayout() {
  const activeTab = useAppStore((s) => s.ui.activeTab);
  const setActivePersona = useAppStore((s) => s.setActivePersona);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const [searchParams] = useSearchParams();
  const location = useLocation();

  // Sync ?persona=<id> from query string into store (wizard handoff URL)
  useEffect(() => {
    const personaParam = searchParams.get('persona');
    if (personaParam) {
      setActivePersona(personaParam);
    }
  }, [searchParams, setActivePersona]);

  // /dashboard/signals/:ticker — show SignalDetailView regardless of activeTab
  const isSignalDetail = location.pathname.startsWith('/dashboard/signals/');

  // Force the News tab visual highlight while on signal detail
  useEffect(() => {
    if (isSignalDetail && activeTab !== 'news') {
      setActiveTab('news');
    }
  }, [isSignalDetail, activeTab, setActiveTab]);

  const ActiveTab = TAB_COMPONENTS[activeTab] || ForecastTab;

  return (
    <div className={styles.shell}>
      <HeroPanel />
      <TabBar />
      <main className={styles.content}>
        {isSignalDetail ? <SignalDetailView /> : <ActiveTab />}
      </main>
      <Footer />
    </div>
  );
}
