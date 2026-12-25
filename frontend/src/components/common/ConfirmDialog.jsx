import { AlertTriangle, Loader2 } from 'lucide-react';
import Modal from './Modal';

const ConfirmDialog = ({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
}) => (
  <Modal
    open={open}
    onClose={loading ? undefined : onClose}
    title={title}
    size="sm"
    footer={
      <>
        <button type="button" onClick={onClose} disabled={loading} className="ops-btn-secondary">
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={variant === 'danger' ? 'ops-btn-danger' : 'ops-btn-primary'}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </>
    }
  >
    <div className="flex items-start gap-3.5">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
        }`}
      >
        <AlertTriangle className="h-5 w-5" />
      </div>
      <p className="text-sm text-slate-600 leading-relaxed pt-1">{message}</p>
    </div>
  </Modal>
);

export default ConfirmDialog;
