import styles from './Footer.module.css';

/*
 * Footer — locked compact disclaimer always visible at the bottom of the dashboard.
 * Copy is hardcoded per UI-SPEC (Footer 32px section).
 */

const FOOTER_COPY = 'Not investment advice. Consult a licensed financial advisor.';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p>{FOOTER_COPY}</p>
    </footer>
  );
}
