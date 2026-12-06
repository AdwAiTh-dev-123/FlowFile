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
  Lock,
  Eye,
  Archive,
  Users,
  Sparkles,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBytes } from '../utils/format.js';
import { getFaqItems } from '../data/faq.js';
import FaqAccordion from '../components/Common/FaqAccordion.jsx';

const EXPIRATION_OPTIONS = [
  { value: 'never', label: 'Never expires' },
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Drop & Scan',
    desc: 'Drag files into the dropzone. Every upload is checked for unsafe executables and malware signatures automatically.',
  },
  {
    step: '02',
    title: 'Lock & Share',
    desc: 'Get an instant shareable link and mobile QR code. Add a password or expiration timer whenever you need extra privacy.',
  },
  {
    step: '03',
    title: 'Preview & Download',
    desc: 'Recipients can preview images, videos, audio, PDFs, or text in-browser, or download an entire folder as one ZIP.',
  },
];

const HIGHLIGHTS = [
  {
    icon: QrCode,
    title: 'Instant QR Handoff',
    desc: 'Every shared file and folder includes a scannable QR code so you can send files straight to your phone.',
  },
  {
    icon: Lock,
    title: 'Password & Expiry Controls',
    desc: 'Toggle public/private visibility with confirmation, lock links with passwords, and set 1h to 30d auto-expiry.',
  },
  {
    icon: Eye,
    title: 'In-Browser Media Previews',
    desc: 'Stream video and audio with seeking support, view PDFs, inspect code or text files, and preview images inline.',
  },
  {
    icon: Archive,
    title: 'Streamed ZIP Bundles',
    desc: 'Package multi-file uploads and folders into a single on-the-fly ZIP download with one click.',
  },
  {
    icon: Users,
    title: 'Guest & Multi-Account Sync',
    desc: 'Start immediately as a guest, then verify your email via OTP or Google Sign-In without losing your files.',
  },
  {
    icon: ShieldCheck,
    title: 'Executable & Malware Shield',
    desc: 'Automatic file-size limits, binary magic-byte inspection, and rate limiting keep your workspace safe.',
  },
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
    <div className="space-y-16 py-4 sm:py-6">
      {/* Split Hero + Studio Dropzone */}
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <section className="lg:col-span-5 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 text-xs font-medium text-emerald-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Up to {uploadLimits.maxFileSizeMb} MB per file · Instant Links</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
            Drop files.{' '}
            <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Share anywhere.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-lg mx-auto lg:mx-0">
            Fast, private file sharing with instant QR codes, password-locked folders and files,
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

      {/* 3-Step Workflow Strip */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-zinc-800 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              How FlowFile Works
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              From upload to mobile handoff in three steps
            </h2>
          </div>
          <p className="text-xs text-zinc-400">No registration required to get started</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-[#111115] border border-zinc-800 p-5 space-y-2.5"
            >
              <span className="inline-block rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-xs font-mono font-bold text-emerald-400">
                {item.step}
              </span>
              <h3 className="text-base font-semibold text-white">{item.title}</h3>
              <p className="text-xs leading-relaxed text-zinc-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Platform Highlights */}
      <section className="space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            Built for Control
          </p>
          <h2 className="mt-1 text-2xl font-bold text-white">
            Everything included out of the box
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-[#111115] border border-zinc-800 p-5 hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                </div>
                <p className="text-xs leading-relaxed text-zinc-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured FAQ Preview */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start border-t border-zinc-800/80 pt-10">
        <div className="lg:col-span-4 space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            Quick Answers
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Learn how 7-day guest sessions, upload limits, password protection, and security
            scanning work in FlowFile.
          </p>
          <Link
            to="/faq"
            className="group inline-flex items-center gap-2 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-2.5 text-sm font-semibold text-zinc-100 hover:border-emerald-500/40 hover:bg-zinc-800/80 transition-all"
          >
            <span>Browse all FAQs</span>
            <ArrowRight className="w-4 h-4 text-emerald-400 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="lg:col-span-8">
          <FaqAccordion
            items={getFaqItems(uploadLimits).filter((item) => item.featured)}
            defaultOpenId="guest-account-lifetime"
            showCategoryBadge={false}
          />
        </div>
      </section>
    </div>
  );
}
