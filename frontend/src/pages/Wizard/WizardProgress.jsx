import styles from './WizardProgress.module.css';

/*
 * Progress bar at the top of the wizard.
 *
 * Display: "Step {n} of {total}" + filled bar.
 * Uses native role="progressbar" for screen readers.
 *
 * @param {{ current: number, total: number }} props
 *   `current` is 0-indexed; the displayed number is current+1.
 */
export function WizardProgress({ current, total }) {
  const safeCurrent = Math.max(0, Math.min(current, total - 1));
  const displayed = safeCurrent + 1;
  const filledPercent = Math.min(100, (displayed / total) * 100);

  return (
    <div className={styles.wrapper}>
      <p className={styles.caption}>
        Step {Math.min(displayed, total)} of {total}
      </p>
      <div
        className={styles.bar}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={displayed}
        aria-label="Wizard progress"
      >
        <div className={styles.fill} style={{ width: `${filledPercent}%` }} />
      </div>
    </div>
  );
}
