import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderOpen,
  ArrowRight,
  CloudUpload,
  FilePlus,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBytes } from '../utils/format.js';

const EXPIRATION_OPTIONS = [
  { value: 'never', label: 'Never expires' },
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

export default function HomePage() {
  const { persistSession, uploadLimits } = useAuth();
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expiration, setExpiration] = useState('never');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const maxBytes = uploadLimits.maxFileSizeMb * 1024 * 1024;
    const oversized = files.find((f) => f.size > maxBytes);
    if (oversized) {
      setError(`"${oversized.name}" exceeds the ${uploadLimits.maxFileSizeMb} MB per-file limit.`);
      return;
    }

    setError('');
    setUploading(true);
    setProgress(0);
    setResult(null);
    setShowQr(false);

    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('expiration', expiration);

      const { data } = await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });

      if (data.guestSession) {
        persistSession(data.guestSession.token, data.guestSession.user);
      }
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const shareUrl = result ? `${window.location.origin}/d/${result.folder.shortId}` : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="py-4 sm:py-8">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        {/* Left Editorial Column */}
        <section className="lg:col-span-5 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              Up to {uploadLimits.maxFileSizeMb} MB/file · Malware &amp; MIME scanned
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
            Drop files.{' '}
            <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Share anywhere.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-lg mx-auto lg:mx-0">
            Fast, encrypted-link file sharing with instant QR codes, password-locked folders,
            in-browser previews, and automatic expiration timers.
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
            <Link
              to="/myfiles"
              className="group inline-flex items-center gap-2.5 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-sm font-semibold text-zinc-100 hover:border-emerald-500/40 hover:bg-zinc-800/80 transition-all"
            >
              <FolderOpen className="w-4 h-4 text-emerald-400" />
              <span>Open File Manager</span>
              <ArrowRight className="w-4 h-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
            </Link>
          </div>
        </section>

        {/* Right Studio Dropzone Column */}
        <section className="lg:col-span-7 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`studio-grid relative rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition-all ${
              isDragging
                ? 'border-emerald-400 bg-emerald-500/10 shadow-2xl shadow-emerald-500/10'
                : 'border-zinc-800 bg-[#111115]/90 hover:border-zinc-700'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />

            <div className="flex flex-col items-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-500/10">
                <CloudUpload className="w-7 h-7" />
              </div>

              <h2 className="text-lg font-bold text-white">Drag &amp; drop your files here</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Max {uploadLimits.maxFilesPerUpload} files per batch · Executables &amp; malware blocked automatically
              </p>

              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition-colors hover:bg-emerald-500 disabled:opacity-60"
              >
                <FilePlus className="w-4 h-4" />
                {uploading ? `Uploading ${progress}%...` : 'Select files'}
              </button>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                <span>Link expiration:</span>
                <select
                  value={expiration}
                  onChange={(e) => setExpiration(e.target.value)}
                  disabled={uploading}
                  aria-label="Link expiration"
                  className="rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
                >
                  {EXPIRATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {uploading && (
              <div className="mt-6">
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="mt-5 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
                {error}
              </p>
            )}
          </div>

          {result && (
            <div className="rounded-2xl bg-[#111115] border border-emerald-500/35 p-5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Upload Complete · {result.files.length} file
                    {result.files.length > 1 ? 's' : ''} (
                    {formatBytes(result.files.reduce((acc, f) => acc + f.size, 0))})
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">{result.folder.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQr((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/40"
                  >
                    <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                    {showQr ? 'Hide QR' : 'QR Code'}
                  </button>
                  <Link
                    to={`/d/${result.folder.shortId}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Open Link
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              {showQr && (
                <div className="mt-4 flex flex-col items-center rounded-xl bg-zinc-950 border border-zinc-800 p-4">
                  <div className="rounded-xl bg-white p-3">
                    <QRCodeSVG value={shareUrl} size={148} />
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">
                    Scan with your phone camera to open this share link
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
