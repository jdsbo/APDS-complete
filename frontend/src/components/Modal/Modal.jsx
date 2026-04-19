import { useEffect, useRef } from 'react';
import styles from './Modal.module.css';

/*
 * Modal — overlay + dialog panel.
 *
 * Behavior:
 *   - On open: focuses first focusable element inside the dialog
 *   - Escape key closes (calls onClose)
 *   - Click on overlay closes; click on dialog body does not propagate
 *   - role="dialog" + aria-modal="true"
 *
 * size?: 'default' | 'wide' — default inherits the existing .dialog max-width
 *   (480px); 'wide' applies data-size="wide" for a 560px max-width rule in the
 *   stylesheet. Backward-compatible: callers that omit size get the original
 *   behavior (no data-size attribute, no wider dialog).
 *
 * Used by:
 *   - WizardContainer for the resume-draft confirmation
 *   - SettingsTab for Edit holdings (size='wide') + Import result (size='default')
 */
export function Modal({ isOpen, onClose, title, children, ariaLabelledBy, size = 'default' }) {
  const dialogRef = useRef(null);
  const titleId = ariaLabelledBy || 'modal-title';

  useEffect(() => {
    if (!isOpen) return undefined;

    const dialog = dialogRef.current;
    if (dialog) {
      const focusable = dialog.querySelector(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      focusable?.focus();
    }

    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose} data-testid="modal-overlay">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        data-size={size === 'wide' ? 'wide' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <h2 className={styles.title} id={titleId}>
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>
  );
}
