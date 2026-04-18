import { IconArrowUp, IconArrowDown, IconArrowFlat, IconAlert } from '../../icons/index.jsx';
import { DisclaimerBanner } from '../DisclaimerBanner/DisclaimerBanner.jsx';
import styles from './SignalCard.module.css';

/*
 * SignalCard — collapsed per-ticker signal summary. Click navigates to detail.
 * SIG-05: every card renders a compact disclaimer (Not investment advice.)
 *
 * State matrix per UI-SPEC:
 *   loading -> NewsTab renders Skeleton (this component is success-side)
 *   empty   -> NewsTab renders empty-state copy (no card emitted)
 *   error   -> handled here when signal.signal === 'unavailable'
 *   success -> bullish | neutral | bearish badge + confidence bar + headline
 *   stale   -> signal.stale === true mutes the card and adds a Cached badge
 */

function getSignalIcon(signal) {
  if (signal === 'bullish') return IconArrowUp;
  if (signal === 'bearish') return IconArrowDown;
  if (signal === 'unavailable') return IconAlert;
  return IconArrowFlat;
}

function colorForSignal(signal) {
  if (signal === 'bullish') return 'var(--signal-bullish)';
  if (signal === 'bearish') return 'var(--signal-bearish)';
  return 'var(--signal-neutral)';
}

function unavailableReason(reason) {
  if (reason === 'api_key_missing') return 'NewsAPI not configured';
  if (reason === 'quota_exhausted') return 'Quota limit reached — showing cached signal';
  if (reason === 'upstream_error') return 'News provider unavailable';
  return 'Signal unavailable';
}

function formatTimeAgo(iso) {
  if (!iso) return 'unknown';
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return 'unknown';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function capitalize(s) {
  if (!s || typeof s !== 'string') return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * @param {{
 *   signal: object,
 *   onClick?: () => void,
 * }} props
 */
export function SignalCard({ signal, onClick }) {
  if (!signal || !signal.ticker) return null;

  const Icon = getSignalIcon(signal.signal);
  const isUnavailable = signal.signal === 'unavailable';
  const isStale = signal.stale === true;
  const colorVar = colorForSignal(signal.signal);
  const confidencePct = Math.round((signal.confidence || 0) * 100);
  const articleCount = signal.articleCount ?? signal.articles?.length ?? 0;
  const topHeadline = signal.articles?.[0]?.title || null;

  const handleKeyDown = (e) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <article
      className={`${styles.card} ${isUnavailable || isStale ? styles.muted : ''}`}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`${signal.ticker} signal: ${signal.signal}${onClick ? ', click for details' : ''}`}
    >
      <header className={styles.header}>
        <div className={styles.iconBox} style={{ color: colorVar }}>
          <Icon size={28} title={`${signal.signal} signal`} />
        </div>
        <h3 className={`${styles.ticker} mono`}>{signal.ticker}</h3>
      </header>

      <div className={styles.signalRow}>
        <span
          className={styles.badge}
          style={{
            background: `color-mix(in srgb, ${colorVar} 20%, transparent)`,
            color: colorVar,
          }}
        >
          {isUnavailable ? 'Unavailable' : capitalize(signal.signal || 'Neutral')}
        </span>
        {!isUnavailable && (
          <>
            <div
              className={styles.confidenceBar}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={confidencePct}
              aria-label={`Confidence ${confidencePct}%`}
            >
              <div
                className={styles.confidenceFill}
                style={{ width: `${confidencePct}%`, background: colorVar }}
              />
            </div>
            <span className={`${styles.confidencePct} mono`}>{confidencePct}%</span>
          </>
        )}
      </div>

      {!isUnavailable && topHeadline && (
        <p className={styles.headline}>Top headline: "{topHeadline}"</p>
      )}

      {isUnavailable && (
        <p className={styles.unavailableReason}>
          {unavailableReason(signal.reason)}
        </p>
      )}

      <div className={styles.metadata}>
        Updated {formatTimeAgo(signal.fetchedAt)}
        {!isUnavailable && ` · ${articleCount} article${articleCount === 1 ? '' : 's'}`}
        {isStale && ' · Cached'}
      </div>

      <DisclaimerBanner variant="compact" />
    </article>
  );
}
