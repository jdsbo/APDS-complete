import { useVersionCheck } from '../../lib/versionCheck.js';
import styles from './VersionBanner.module.css';

/*
 * VersionBanner — bottom-right toast that appears when /api/version reports
 * a buildHash different from the bundled __APP_VERSION__.
 *
 * Per UI-SPEC: not auto-dismissable, slide-in 300ms, max-width 320px.
 */

export function VersionBanner() {
  const { mismatch } = useVersionCheck();
  if (!mismatch) return null;

  return (
    <div role="status" aria-live="polite" className={styles.banner}>
      <p className={styles.message}>A new version is available.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={styles.refreshButton}
      >
        Refresh to update
      </button>
    </div>
  );
}
