import { DisclaimerBanner } from '../../components/DisclaimerBanner/DisclaimerBanner.jsx';
import styles from './Footer.module.css';

/*
 * Footer — locked compact disclaimer always visible at the bottom of the dashboard.
 * Copy is owned by the DisclaimerBanner footer variant (single source of truth
 * per DEBT-03).
 */

export function Footer() {
  return (
    <footer className={styles.footer}>
      <DisclaimerBanner variant="footer" />
    </footer>
  );
}
