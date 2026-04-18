import styles from './Button.module.css';

/*
 * Button — three variants per UI-SPEC: primary (accent), secondary (bg-tertiary),
 * destructive (red). Default type="button" so wizard buttons do not submit forms
 * accidentally. Forwards arbitrary props (aria-*, data-*, etc.).
 */

export function Button({
  variant = 'primary',
  type = 'button',
  disabled = false,
  onClick,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${styles.btn} ${styles[variant]}`}
      {...rest}
    >
      {children}
    </button>
  );
}
