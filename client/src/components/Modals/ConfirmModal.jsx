import { useEffect } from 'react';
import { AlertTriangle, Globe, Lock, Trash2, X } from 'lucide-react';

const VARIANT_STYLES = {
  danger: {
    iconWrap: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    button: 'bg-rose-600 hover:bg-rose-500',
    Icon: Trash2,
  },
  warning: {
    iconWrap: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    button: 'bg-amber-600 hover:bg-amber-500',
    Icon: Lock,
  },
  primary: {
    iconWrap: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    button: 'bg-emerald-600 hover:bg-emerald-500',
    Icon: Globe,
  },
};

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onCancel?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const style = VARIANT_STYLES[variant] || {
    ...VARIANT_STYLES.danger,
    Icon: AlertTriangle,
  };
  const Icon = style.Icon;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={() => !loading && onCancel?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#111115] border border-zinc-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 p-5 pb-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${style.iconWrap}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 id="confirm-modal-title" className="text-base font-semibold text-white">
                {title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{message}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-50"
            aria-label="Close confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-zinc-950/70 px-5 py-3.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${style.button}`}
          >
            {loading ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
