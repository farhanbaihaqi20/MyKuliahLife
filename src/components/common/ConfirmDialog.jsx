import React, { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';

export const ConfirmDialog = ({
  isOpen,
  title = 'Konfirmasi Hapus',
  description = '',
  confirmText = 'Hapus',
  cancelText = 'Batal',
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
        <div className="pf-confirm-icon">
          <AlertCircle size={22} />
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
            className="pf-confirm-danger"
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
