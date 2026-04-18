import { useNavigate } from 'react-router-dom';
import { useSignals } from '../../../lib/hooks/useApi.js';
import { SignalCard } from '../../../components/SignalCard/SignalCard.jsx';
import { Skeleton } from '../../../components/Skeleton/Skeleton.jsx';
import { DisclaimerBanner } from '../../../components/DisclaimerBanner/DisclaimerBanner.jsx';
import styles from './Tabs.module.css';

/*
 * NewsTab — per-ticker signal cards.
 *
 * P-NW-5 / SIG-05: full DisclaimerBanner rendered at TOP and BOTTOM of the
 * tab — non-dismissable, locked copy. The compact disclaimer is also rendered
 * inside each SignalCard (defense in depth).
 *
 * Signal cards are click-navigable; the parent SPA handles routing to
 * /dashboard/signals/:ticker via react-router useNavigate.
 */

export function NewsTab() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useSignals();

  return (
    <div
      id="tabpanel-news"
      role="tabpanel"
      aria-labelledby="tab-news"
      className={styles.tabContent}
    >
      <DisclaimerBanner variant="full" />

      {isLoading && (
        <div className={styles.signalGrid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} width="100%" height={180} borderRadius="8px" />
          ))}
        </div>
      )}

      {isError && (
        <p style={{ color: 'var(--destructive)' }}>
          {error?.message || 'Could not load signals.'}
        </p>
      )}

      {!isLoading && !isError && Array.isArray(data?.signals) && data.signals.length > 0 && (
        <div className={styles.signalGrid}>
          {data.signals.map((s) => (
            <SignalCard
              key={s.ticker}
              signal={s}
              onClick={() => navigate(`/dashboard/signals/${s.ticker}`)}
            />
          ))}
        </div>
      )}

      {!isLoading && !isError && Array.isArray(data?.signals) && data.signals.length === 0 && (
        <p className={styles.placeholder}>
          No signals available. Signals refresh periodically. This is informational — not investment advice.
        </p>
      )}

      <DisclaimerBanner variant="full" />
    </div>
  );
}
