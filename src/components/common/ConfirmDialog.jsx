import React, { useEffect } from 'react';
import { AlertCircle, Archive } from 'lucide-react';

export const ConfirmDialog = ({
  isOpen,
  title = 'Konfirmasi Hapus',
  description = '',
  confirmText = 'Hapus',
  cancelText = 'Batal',
  variant = 'danger', // 'danger' | 'primary' | 'warning'
  icon: CustomIcon = null,
  onConfirm,
  onCancel,
  zIndex = 1450
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isPrimary = variant === 'primary';
  const isWarning = variant === 'warning';
  const IconComp = CustomIcon || (isPrimary || isWarning ? Archive : AlertCircle);
  const iconClass = isPrimary
    ? 'pf-confirm-icon is-primary'
    : isWarning
    ? 'pf-confirm-icon is-warning'
    : 'pf-confirm-icon';
  const confirmClass = isPrimary
    ? 'pf-confirm-primary'
    : isWarning
    ? 'pf-confirm-warning'
    : 'pf-confirm-danger';

  return (
    <div
      className="modal-overlay"
      onClick={onCancel}
      style={{ zIndex }}
    >
      <div
        className="pf-confirm-card"
        role="alertdialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={iconClass}>
          <IconComp size={22} />
        </div>
        <h3 className="pf-confirm-title">{title}</h3>
        {description && <p className="pf-confirm-desc">{description}</p>}
        <div className="pf-confirm-actions">
          <button
            type="button"
            className="pf-confirm-cancel"
            onClick={onCancel}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className={confirmClass}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
