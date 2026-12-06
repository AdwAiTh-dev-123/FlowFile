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
  Zap,
  Shield,
  Users,
  Lock,
  QrCode,
  Eye,
  Archive,
  Code2,
  Gift,
  Clock,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import BrandLogo from '../components/Common/BrandLogo.jsx';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBytes } from '../utils/format.js';

const FEATURES = [
  {
    icon: Gift,
    color: 'bg-blue-500/15 text-blue-400',
    title: 'Free & Instant',
    highlight: '$0',
    highlightSub: 'no account required',
    desc: 'Upload and share files immediately with an automatic guest workspace. Register anytime to keep your files across devices.',
  },
  {
    icon: Lock,
    color: 'bg-amber-500/15 text-amber-400',
    title: 'Password & Expiration',
    desc: 'Protect any shared folder with a password and set automatic self-destruct timers from 1 hour up to 30 days.',
  },
  {
    icon: QrCode,
    color: 'bg-pink-500/15 text-pink-400',
    title: 'Mobile QR Sharing',
    desc: 'Every shared link generates a scannable QR code so anyone can open and download files straight from their phone.',
  },
  {
    icon: Zap,
    color: 'bg-indigo-500/15 text-indigo-400',
    title: 'Instant Sharing',
    desc: 'No registration or setup friction. Drag and drop from the homepage and get a ready-to-share /d/ link in seconds.',
  },
  {
    icon: FolderOpen,
    color: 'bg-sky-500/15 text-sky-400',
    title: 'Powerful File Manager',
    desc: 'Create nested folders, rename, move, search, sort, switch grid/list views, and manage link visibility.',
  },
  {
    icon: Users,
    color: 'bg-emerald-500/15 text-emerald-400',
    title: 'Multiple Accounts',
    desc: 'Attach multiple guest or registered accounts in the sidebar and switch between workspaces effortlessly.',
  },
  {
    icon: Eye,
    color: 'bg-teal-500/15 text-teal-400',
    title: 'In-Browser Previews',
    desc: 'Preview images, stream video and audio with seeking support, view PDFs, and inspect text or code files inline.',
  },
  {
    icon: Archive,
    color: 'bg-yellow-500/15 text-yellow-400',
    title: 'One-Click ZIP Bundles',
    desc: 'Recipients can download individual files or grab an entire shared folder packaged into a streamed ZIP archive.',
  },
  {
    icon: Code2,
    color: 'bg-violet-500/15 text-violet-400',
    title: 'REST API & Automation',
    desc: 'Clean REST endpoints for multipart uploads, folder management, and automated sharing workflows.',
  },
];

const EXPIRATION_OPTIONS = [
  { value: 'never', label: 'Never expires' },
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

export default function HomePage() {
  const { persistSession } = useAuth();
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
    <div className="space-y-16 pb-8">
      {/* Hero Section */}
      <section className="flex flex-col items-center text-center pt-4">
        <div className="mb-5">
          <BrandLogo size="lg" />
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          Cloud Storage Made Simple
        </h2>
        <p className="mt-3 max-w-xl text-sm sm:text-base text-slate-400 leading-relaxed">
          FlowFile provides reliable, secure cloud storage for all your content needs. Upload
          files instantly, organize them in folders, and share anywhere with a link or QR code.
        </p>

        {/* Quick-access cards */}
        <div className="mt-8 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            to="/myfiles"
            className="group flex items-center justify-between rounded-xl bg-[#202c48] border border-slate-400/15 p-4 text-left transition-all hover:border-blue-500/40 hover:bg-[#253354]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">File Manager</p>
                <p className="text-xs text-slate-400">Organize and manage your content</p>
              </div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          <Link
            to="/api-docs"
            className="group flex items-center justify-between rounded-xl bg-[#202c48] border border-slate-400/15 p-4 text-left transition-all hover:border-slate-400/30 hover:bg-[#253354]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-500/15 text-slate-300">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">REST API & Docs</p>
                <p className="text-xs text-slate-400">Automate uploads & share links</p>
              </div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300 group-hover:bg-white/10">
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>

        {/* Drag & Drop Upload Box */}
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
          className={`mt-6 w-full max-w-2xl rounded-2xl border-2 border-dashed p-8 sm:p-10 transition-all ${
            isDragging
              ? 'border-blue-400 bg-blue-600/10'
              : 'border-slate-400/25 bg-[#1a2540]/60 hover:border-slate-400/40'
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
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#202c48] border border-slate-400/20 text-blue-400">
              <CloudUpload className="w-6 h-6" />
            </div>

            <p className="text-base font-semibold text-white">
              Drag &amp; drop your files here
            </p>
            <p className="my-2 text-xs text-slate-400">or</p>

            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-colors hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              <FilePlus className="w-4 h-4" />
              {uploading ? `Uploading ${progress}%...` : 'Select files'}
            </button>

            {/* Quick expiration pill */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Link expiration:</span>
              <select
                value={expiration}
                onChange={(e) => setExpiration(e.target.value)}
                disabled={uploading}
                aria-label="Link expiration"
                className="rounded-md bg-[#202c48] border border-slate-400/20 px-2 py-1 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                {EXPIRATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              For advanced features and content management, use the{' '}
              <Link to="/myfiles" className="text-blue-400 hover:underline">
                file manager
              </Link>
              .
            </p>
          </div>

          {/* Progress Bar */}
          {uploading && (
            <div className="mt-6">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#162036]">
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
        </div>

        {/* Instant Share Link Result Card */}
        {result && (
          <div className="mt-5 w-full max-w-2xl rounded-2xl bg-[#202c48] border border-blue-500/30 p-5 text-left shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Upload Complete · {result.files.length} file
                  {result.files.length > 1 ? 's' : ''} (
                  {formatBytes(result.files.reduce((acc, f) => acc + f.size, 0))})
                </p>
                <p className="text-sm font-semibold text-white mt-0.5">
                  {result.folder.name}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowQr((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-blue-400/40"
                >
                  <QrCode className="w-3.5 h-3.5 text-blue-400" />
                  {showQr ? 'Hide QR' : 'QR Code'}
                </button>
                <Link
                  to={`/d/${result.folder.shortId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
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
                className="flex-1 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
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
              <div className="mt-4 flex flex-col items-center rounded-xl bg-[#162036] border border-slate-400/15 p-4">
                <div className="rounded-xl bg-white p-3">
                  <QRCodeSVG value={shareUrl} size={148} />
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  Scan with your phone camera to open this share link
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Feature Bento Grid */}
      <section className="space-y-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-400">
            Why FlowFile
          </p>
          <h3 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
            Everything you need to store and share
          </h3>
          <p className="mt-2 text-sm text-slate-400">
            Free for quick shares — with full control over folders, passwords, and expirations.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-5 transition-colors hover:border-slate-400/30"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${feat.color}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h4 className="text-sm font-semibold text-white">{feat.title}</h4>
                </div>
                {feat.highlight && (
                  <p className="mb-2 text-2xl font-extrabold text-blue-400">
                    {feat.highlight}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      {feat.highlightSub}
                    </span>
                  </p>
                )}
                <p className="text-xs leading-relaxed text-slate-400">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
