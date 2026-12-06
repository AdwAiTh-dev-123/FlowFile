const FAQS = [
  {
    q: 'Do I need an account to upload and share files?',
    a: 'No. FlowFile automatically creates a guest workspace for you on your first visit. You can upload immediately and optionally upgrade to a registered account later without losing your files.',
  },
  {
    q: 'How can I share files with someone on mobile?',
    a: 'Open the Share modal on any folder (or click QR Code after uploading on Home). FlowFile generates both a short /d/ link and a scannable QR code for instant mobile access.',
  },
  {
    q: 'Can I password-protect or expire shared links?',
    a: 'Yes. In the File Manager, click Share on any non-root folder to set a password, toggle public/private visibility, or configure automatic expiration (1 hour, 24 hours, 7 days, or 30 days).',
  },
  {
    q: 'What file types can be previewed in the browser?',
    a: 'Images, videos, audio tracks (with seeking), PDF documents, and plain-text/code files can all be previewed inline without downloading first.',
  },
];

export default function FaqPage() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-6">
        <h2 className="text-lg font-bold text-white">Frequently Asked Questions</h2>
        <p className="mt-1 text-xs text-slate-400">
          Everything you need to know about storing and sharing with FlowFile.
        </p>
      </div>

      <div className="space-y-3">
        {FAQS.map((item) => (
          <div
            key={item.q}
            className="rounded-xl bg-[#202c48] border border-slate-400/15 p-5 space-y-1.5"
          >
            <h3 className="text-sm font-semibold text-white">{item.q}</h3>
            <p className="text-xs leading-relaxed text-slate-400">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
