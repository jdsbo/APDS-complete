import styles from './Skeleton.module.css';

/*
 * Skeleton — configurable loading placeholder per UI-SPEC.
 * Animated shimmer disabled under prefers-reduced-motion (fallback to flat fill).
 */

export function Skeleton({ width = '100%', height = '1em', borderRadius = '4px' }) {
  return (
    <div
      className={styles.skeleton}
      style={{ width, height, borderRadius }}
      aria-busy="true"
      aria-hidden="true"
    />
  );
}
