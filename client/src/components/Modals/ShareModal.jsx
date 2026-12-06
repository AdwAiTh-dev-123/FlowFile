import { useEffect, useState } from 'react';
import { X, Copy, Check, Globe, Lock, Clock, QrCode, ShieldOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../../api/client.js';
import { formatRelativeExpiry } from '../../utils/format.js';
import ConfirmModal from './ConfirmModal.jsx';

const EXPIRATION_PRESETS = [
  { value: 'never', label: 'Never' },
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

export default function ShareModal({ target, onClose, onUpdated }) {
  const { type, item } = target;
  const isFolder = type === 'folder';
  const isRootFolder = isFolder && Boolean(item.isRoot);

  const [isPublic, setIsPublic] = useState(Boolean(item.isPublic));
  const [pendingVisibility, setPendingVisibility] = useState(null);
  const [password, setPassword] = useState('');
  const [expiration, setExpiration] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setIsPublic(Boolean(item.isPublic));
  }, [item.id, item.isPublic]);

  const sharePath = isFolder ? `/d/${item.shortId}` : `/f/${item.shortId}`;
  const shareUrl = `${window.location.origin}${sharePath}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async (overrides = {}) => {
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const nextPublic = overrides.isPublic ?? isPublic;
      const payload = { isPublic: nextPublic };

      if (overrides.removePassword) {
        payload.removePassword = true;
      } else if (password.trim()) {
        payload.password = password.trim();
      }
      if (expiration && !isRootFolder) {
        payload.expiration = expiration;
      }

      const endpoint = isFolder ? `/folders/${item.id}` : `/files/${item.id}`;
      const { data } = await api.patch(endpoint, payload);
      const updated = isFolder ? data.folder : data.file;

      setIsPublic(Boolean(updated.isPublic));
      setPassword('');
      setExpiration('');
      setSavedMsg('Share settings saved');
      onUpdated?.(type, updated);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update share settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-[#202c48] border border-slate-400/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-400/15 px-5 py-4">
          <div className="min-w-0 pr-4">
            <h3 className="text-base font-semibold text-white">
              Share {isFolder ? 'Folder' : 'File'}
            </h3>
            <p className="text-xs text-slate-400 truncate">{item.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Public Visibility Toggle */}
          <div className="flex items-center justify-between rounded-xl bg-[#162036] border border-slate-400/15 p-3.5">
            <div className="flex items-center gap-3">
              {isPublic ? (
                <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-white">
                  {isPublic ? 'Public Link Enabled' : `Private ${isFolder ? 'Folder' : 'File'}`}
                </p>
                <p className="text-[11px] text-slate-400">
                  {isPublic
                    ? 'Anyone with the link can view and download'
                    : 'Only your account can access until made public'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => setPendingVisibility(!isPublic)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold border transition-colors disabled:opacity-60 ${
                isPublic
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-500'
              }`}
            >
              {isPublic ? 'Public (Click to lock)' : 'Make Public'}
            </button>
          </div>

          {/* Share Link */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Shareable Link
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {!isPublic && (
              <p className="mt-1.5 text-[11px] text-amber-300">
                Enable &ldquo;Make Public&rdquo; above so visitors with this link can open it.
              </p>
            )}
          </div>

          {/* QR Code for Mobile */}
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-[#162036] border border-slate-400/15 p-4">
            <div className="rounded-xl bg-white p-2.5 shrink-0">
              <QRCodeSVG value={shareUrl} size={120} />
            </div>
            <div className="space-y-1 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                <QrCode className="w-3.5 h-3.5" />
                Scan from Mobile
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Point your phone camera at this QR code to open the shared{' '}
                {isFolder ? 'folder' : 'file'} directly on mobile.
              </p>
            </div>
          </div>

          {/* Password Protection & Expiration */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  Password Protection
                </label>
                {item.hasPassword && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave({ removePassword: true })}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                  >
                    <ShieldOff className="w-3 h-3" />
                    Remove password
                  </button>
                )}
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  item.hasPassword
                    ? 'Password is set (enter new to change)'
                    : 'Optional password to lock link'
                }
                className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {!isRootFolder && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Expiration
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeExpiry(item.expiresAt)}
                  </span>
                </div>
                <select
                  value={expiration}
                  onChange={(e) => setExpiration(e.target.value)}
                  className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Keep current ({formatRelativeExpiry(item.expiresAt)})</option>
                  {EXPIRATION_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}
          {savedMsg && <p className="text-xs text-emerald-400">{savedMsg}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-400/15 px-5 py-3.5 bg-[#1a243d]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={pendingVisibility !== null}
        title={
          pendingVisibility
            ? `Make ${isFolder ? 'Folder' : 'File'} Public?`
            : `Make ${isFolder ? 'Folder' : 'File'} Private?`
        }
        message={
          pendingVisibility
            ? `Anyone with the share link or QR code will be able to access "${item.name}".`
            : `Visitors with the share link will no longer be able to access "${item.name}".`
        }
        confirmLabel={pendingVisibility ? 'Make Public' : 'Make Private'}
        variant={pendingVisibility ? 'primary' : 'warning'}
        loading={saving}
        onCancel={() => setPendingVisibility(null)}
        onConfirm={async () => {
          const next = pendingVisibility;
          await handleSave({ isPublic: next });
          setPendingVisibility(null);
        }}
      />
    </div>
  );
}
