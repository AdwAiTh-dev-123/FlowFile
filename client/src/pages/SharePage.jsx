import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Folder as FolderIcon,
  Lock,
  Download,
  Eye,
  Archive,
  QrCode,
  Clock,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api, buildFileUrl, buildFolderZipUrl } from '../api/client.js';
import { formatBytes, formatDate, formatRelativeExpiry } from '../utils/format.js';
import FileTypeIcon from '../components/Common/FileTypeIcon.jsx';
import PreviewModal from '../components/Modals/PreviewModal.jsx';

export default function SharePage() {
  const { shortId } = useParams();
  const { pathname } = useLocation();
  const isSingleFile = pathname.startsWith('/f/');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [error, setError] = useState('');
  const [previewTarget, setPreviewTarget] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}${isSingleFile ? '/f/' : '/d/'}${shortId}`;

  const loadSharedResource = useCallback(
    async (pwd = '') => {
      setLoading(true);
      setError('');
      try {
        const endpoint = isSingleFile ? `/files/share/${shortId}` : `/folders/${shortId}`;
        const res = await api.get(endpoint, {
          headers: pwd ? { 'x-folder-password': pwd } : {},
        });
        setData(res.data);
        setPasswordRequired(false);
      } catch (err) {
        const payload = err.response?.data;
        if (err.response?.status === 401 && payload?.passwordRequired) {
          setPasswordRequired(true);
          if (pwd) setError(payload.error || 'Incorrect password');
        } else {
          setError(payload?.error || 'Unable to access this shared link');
        }
      } finally {
        setLoading(false);
      }
    },
    [shortId, isSingleFile]
  );

  useEffect(() => {
    setAccessPassword('');
    setPasswordInput('');
    loadSharedResource('');
  }, [shortId, isSingleFile, loadSharedResource]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    setAccessPassword(passwordInput);
    await loadSharedResource(passwordInput);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-500" />
      </div>
    );
  }

  if (passwordRequired) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-[#202c48] border border-slate-400/20 p-6 text-center space-y-4 mt-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white">Password Protected</h2>
          <p className="mt-1 text-xs text-slate-400">
            Enter the password to unlock and view this shared {isSingleFile ? 'file' : 'folder'}.
          </p>
        </div>
        <form onSubmit={handleUnlock} className="space-y-3 text-left">
          <input
            type="password"
            required
            autoFocus
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Enter password"
            className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
          {error && <p className="text-xs text-rose-400">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Unlock
          </button>
        </form>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-[#202c48] border border-slate-400/20 p-8 text-center space-y-4 mt-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">Unavailable</h2>
        <p className="text-xs text-slate-400">{error || 'This link does not exist.'}</p>
        <Link
          to="/"
          className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
        >
          Go to FlowFile Home
        </Link>
      </div>
    );
  }

  // Single File Share View (/f/:shortId)
  if (isSingleFile && data.file) {
    const file = data.file;
    return (
      <div className="space-y-5">
        <div className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#162036] border border-slate-400/20">
                <FileTypeIcon mimeType={file.mimeType} fileName={file.name} className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-white">{file.name}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span>{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span>{file.downloads} downloads</span>
                  {file.expiresAt && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Clock className="w-3 h-3" />
                        {formatRelativeExpiry(file.expiresAt)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:border-blue-400/40"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-400" />
                QR Code
              </button>
              <button
                type="button"
                onClick={() => setPreviewTarget(file)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
              <a
                href={buildFileUrl(file.id, 'download', accessPassword)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            </div>
          </div>

          {showQr && (
            <div className="mt-4 flex flex-col items-center rounded-xl bg-[#162036] border border-slate-400/15 p-4">
              <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={shareUrl} size={140} />
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Scan this QR code from mobile to open {shareUrl}
              </p>
            </div>
          )}
        </div>

        {previewTarget && (
          <PreviewModal
            file={previewTarget}
            folderPassword={accessPassword}
            onClose={() => setPreviewTarget(null)}
          />
        )}
      </div>
    );
  }

  // Folder Share View (/d/:shortId)
  const { folder, files, subfolders } = data;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400">
              <FolderIcon className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{folder.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span>{formatDate(folder.createdAt)}</span>
                <span>·</span>
                <span>
                  {files.length} file{files.length === 1 ? '' : 's'}
                </span>
                {folder.expiresAt && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Clock className="w-3 h-3" />
                      {formatRelativeExpiry(folder.expiresAt)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:border-blue-400/40"
            >
              <QrCode className="w-3.5 h-3.5 text-blue-400" />
              QR Code
            </button>
            {files.length > 0 && (
              <a
                href={buildFolderZipUrl(folder.shortId, accessPassword)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Archive className="w-3.5 h-3.5" />
                Download All (ZIP)
              </a>
            )}
          </div>
        </div>

        {showQr && (
          <div className="mt-4 flex flex-col items-center rounded-xl bg-[#162036] border border-slate-400/15 p-4">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={shareUrl} size={140} />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Scan this QR code from mobile to open {shareUrl}
            </p>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#1a243d] border border-slate-400/15 p-4 divide-y divide-slate-400/10">
        {subfolders.length === 0 && files.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">This shared folder is empty.</p>
        ) : (
          <>
            {subfolders.map((sub) => (
              <Link
                key={sub.id}
                to={`/d/${sub.shortId}`}
                className="flex items-center gap-3 py-3 px-2 rounded-lg hover:bg-white/5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                  <FolderIcon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{sub.name}</p>
                  <p className="text-[11px] text-slate-400">Subfolder</p>
                </div>
              </Link>
            ))}

            {files.map((file) => (
              <div
                key={file.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 rounded-lg hover:bg-white/5"
              >
                <button
                  type="button"
                  onClick={() => setPreviewTarget(file)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#202c48] border border-slate-400/15">
                    <FileTypeIcon mimeType={file.mimeType} fileName={file.name} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{file.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatBytes(file.size)} · {file.downloads} downloads
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(file)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#202c48] border border-slate-400/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </button>
                  <a
                    href={buildFileUrl(file.id, 'download', accessPassword)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {previewTarget && (
        <PreviewModal
          file={previewTarget}
          folderPassword={accessPassword}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </div>
  );
}
