import { IconInfo } from '../../icons/index.jsx';
import styles from './DisclaimerBanner.module.css';

/*
 * DisclaimerBanner — locked persistent disclaimer surface.
 *
 * P-NW-5 + UI-SPEC Copywriting Contract (Disclaimer copy):
 *   FULL: News tab top + footer + signal detail page
 *   COMPACT: signal card subtext + VersionBanner
 *   FOOTER: dashboard footer (DEBT-03 single-source-of-truth per v2.1)
 *
 * Component intentionally exposes NO close/hide prop — the disclaimer is a
 * legal/regulatory requirement (SEC §202(a)(11) anti-advisory posture). The
 * absence of any opt-out path is enforced by a plan acceptance grep guard.
 */

const FULL_COPY =
  'APDS is a research and educational tool. Information shown is not investment advice. Consult a licensed financial advisor before making investment decisions.';

const COMPACT_COPY = 'Not investment advice.';

const FOOTER_COPY = 'Not investment advice. Consult a licensed financial advisor.';

/**
 * @param {{ variant?: 'full' | 'compact' | 'footer' }} props
 */
export function DisclaimerBanner({ variant = 'full' }) {
  if (variant === 'footer') {
    return <p className={styles.footer}>{FOOTER_COPY}</p>;
  }
  if (variant === 'compact') {
    return <p className={styles.compact}>{COMPACT_COPY}</p>;
  }
  return (
    <aside
      className={styles.full}
      role="note"
      aria-label="Investment advice disclaimer"
    >
      <IconInfo size={20} aria-hidden="true" />
      <p>{FULL_COPY}</p>
    </aside>
  );
}
