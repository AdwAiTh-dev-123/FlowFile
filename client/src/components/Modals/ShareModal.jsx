import { useState } from 'react';
import { X, Copy, Check, Globe, Lock, Clock, QrCode, ShieldOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../../api/client.js';
import { formatRelativeExpiry } from '../../utils/format.js';

const EXPIRATION_PRESETS = [
  { value: 'never', label: 'Never' },
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

export default function ShareModal({ folder, onClose, onUpdated }) {
  const [isPublic, setIsPublic] = useState(Boolean(folder.isPublic));
  const [password, setPassword] = useState('');
  const [expiration, setExpiration] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const shareUrl = `${window.location.origin}/d/${folder.shortId}`;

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
      const payload = {
        isPublic: overrides.isPublic ?? isPublic,
      };
      if (overrides.removePassword) {
        payload.removePassword = true;
      } else if (password.trim()) {
        payload.password = password.trim();
      }
      if (expiration) {
        payload.expiration = expiration;
      }

      const { data } = await api.patch(`/folders/${folder.id}`, payload);
      setPassword('');
      setExpiration('');
      setSavedMsg('Share settings updated');
      onUpdated?.(data.folder);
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
          <div>
            <h3 className="text-base font-semibold text-white">Share Folder</h3>
            <p className="text-xs text-slate-400 truncate max-w-sm">{folder.name}</p>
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
                Point your phone camera at this QR code to open the shared folder and download
                files directly on mobile.
              </p>
            </div>
          </div>

          {/* Public Visibility */}
          <div className="flex items-center justify-between rounded-xl bg-[#162036] border border-slate-400/15 p-3.5">
            <div className="flex items-center gap-3">
              {isPublic ? (
                <Globe className="w-4 h-4 text-emerald-400" />
              ) : (
                <Lock className="w-4 h-4 text-amber-400" />
              )}
              <div>
                <p className="text-xs font-semibold text-white">
                  {isPublic ? 'Public Link Enabled' : 'Private Folder'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {isPublic
                    ? 'Anyone with the link can view and download'
                    : 'Only your account can access this folder'}
                </p>
              </div>
            </div>
            {!folder.isRoot && (
              <button
                type="button"
                onClick={() => {
                  const next = !isPublic;
                  setIsPublic(next);
                  handleSave({ isPublic: next });
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                  isPublic
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-slate-700/40 border-slate-400/20 text-slate-300'
                }`}
              >
                {isPublic ? 'Public' : 'Private'}
              </button>
            )}
          </div>

          {/* Password Protection & Expiration */}
          {!folder.isRoot && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    Password Protection
                  </label>
                  {folder.hasPassword && (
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
                    folder.hasPassword
                      ? 'Password is set (enter new to change)'
                      : 'Optional password to lock link'
                  }
                  className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Expiration
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeExpiry(folder.expiresAt)}
                  </span>
                </div>
                <select
                  value={expiration}
                  onChange={(e) => setExpiration(e.target.value)}
                  className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Keep current ({formatRelativeExpiry(folder.expiresAt)})</option>
                  {EXPIRATION_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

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
          {!folder.isRoot && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
