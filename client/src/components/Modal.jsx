import { useEffect, useRef } from 'react';

export function Modal({ title, children, onClose, className = '', id }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    const first = () =>
      dialog.querySelector('button:not([disabled]), input:not([disabled]), [tabindex="0"]');
    (first() || dialog).focus();
    const keyDown = (event) => {
      if (event.key === 'Escape' && closeRef.current) {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const elements = [
        ...dialog.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex="0"]',
        ),
      ];
      if (!elements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = elements[0],
        last = elements[elements.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialog)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === dialog)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener('keydown', keyDown);
    return () => {
      dialog.removeEventListener('keydown', keyDown);
      previous?.focus?.();
    };
  }, []);
  return (
    <div className="modal-overlay" id={id}>
      <section
        className={`modal-content glass-panel ${className}`}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        {children}
      </section>
    </div>
  );
}
