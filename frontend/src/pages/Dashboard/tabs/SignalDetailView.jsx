import { useParams, useNavigate } from 'react-router-dom';
import { useSignalDetail } from '../../../lib/hooks/useApi.js';
import { Skeleton } from '../../../components/Skeleton/Skeleton.jsx';
import { Button } from '../../../components/Button/Button.jsx';
import { DisclaimerBanner } from '../../../components/DisclaimerBanner/DisclaimerBanner.jsx';
import { IconAlert, IconChevron } from '../../../icons/index.jsx';
import styles from './Tabs.module.css';

/*
 * SignalDetailView — full per-ticker headline list rendered when the route is
 * /dashboard/signals/:ticker. Implements SIG-06.
 *
 * P-NW-5: full disclaimer banner appears at TOP and BOTTOM of this view.
 */

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function capitalize(s) {
  if (!s || typeof s !== 'string') return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function SignalDetailView() {
  const { ticker } = useParams();
  const navigate = useNavigate();
  const { data: signal, isLoading, isError, error } = useSignalDetail(ticker);

  return (
    <div className={styles.tabContent}>
      <DisclaimerBanner variant="full" />

      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className={styles.breadcrumbBack}
          aria-label="Back to news"
        >
          <IconChevron size={16} aria-hidden="true" /> News
        </button>
        <span aria-hidden="true">/</span>
        <span className="mono">{ticker}</span>
      </nav>

      {isLoading && <Skeleton width="100%" height={200} />}

      {isError && (
        <div className={styles.errorState} role="alert">
          <IconAlert size={32} color="var(--destructive)" />
          <p>{error?.message || `Could not load signal for ${ticker}.`}</p>
          <Button variant="secondary" onClick={() => navigate('/dashboard')}>Back</Button>
        </div>
      )}

      {signal && !isLoading && !isError && (
        <article style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <h2 className={`${styles.detailTitle} mono`}>{signal.ticker}</h2>
          <p className={styles.detailSummary}>
            Signal: <strong>{capitalize(signal.signal || 'neutral')}</strong>
            {typeof signal.confidence === 'number' && (
              <> · Confidence {Math.round(signal.confidence * 100)}%</>
            )}
            {signal.stale && <> · Cached</>}
          </p>
          {signal.rationale && <p>{signal.rationale}</p>}

          <h3 style={{ margin: 0 }}>Top headlines ({signal.articles?.length || 0})</h3>
          {Array.isArray(signal.articles) && signal.articles.length > 0 ? (
            <ul className={styles.headlineList}>
              {signal.articles.slice(0, 5).map((a, i) => (
                <li key={`${a.url || a.title || 'art'}-${i}`} className={styles.headlineItem}>
                  <p className={styles.headlineTitle}>{a.title}</p>
                  <p className={styles.headlineMeta}>
                    {a.source || 'Unknown source'}
                    {a.publishedAt && ` · ${formatDate(a.publishedAt)}`}
                    {typeof a.sentimentScore === 'number' && ` · sentiment ${a.sentimentScore.toFixed(2)}`}
                  </p>
                  {a.snippet && <p className={styles.headlineSnippet}>{a.snippet}</p>}
                  {a.url && (
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.headlineLink}
                    >
                      View source →
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>No headlines available for {ticker}.</p>
          )}

          <div className={styles.sentimentPanel}>
            <h4>Sentiment breakdown</h4>
            <p>
              Net score: {signal.netScore ?? '—'}
              {typeof signal.articleCount === 'number' && ` · article count: ${signal.articleCount}`}
            </p>
          </div>

          <DisclaimerBanner variant="full" />
        </article>
      )}
    </div>
  );
}
