import { Code2 } from 'lucide-react';

const ENDPOINTS = [
  {
    method: 'POST',
    path: '/api/auth/guest',
    desc: 'Provision an instant guest workspace and receive a Bearer JWT + root folder.',
  },
  {
    method: 'POST',
    path: '/api/files/upload',
    desc: 'Upload one or more files via multipart/form-data (field: "files"). Optional "folderShortId" and "expiration".',
  },
  {
    method: 'GET',
    path: '/api/folders/:shortId',
    desc: 'Fetch folder metadata, subfolders, and files. Pass "x-folder-password" header if locked.',
  },
  {
    method: 'GET',
    path: '/api/folders/:shortId/download',
    desc: 'Stream all files in a shared folder as a single ZIP archive.',
  },
  {
    method: 'GET',
    path: '/api/files/:id/preview',
    desc: 'Stream a file inline with HTTP Range (206 Partial Content) seeking support.',
  },
];

export default function ApiDocsPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
            <Code2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">FlowFile REST API</h2>
            <p className="text-xs text-slate-400">
              Automate uploads, folder creation, and link sharing programmatically.
            </p>
          </div>
        </div>

        <pre className="mt-4 overflow-x-auto rounded-xl bg-[#162036] border border-slate-400/15 p-4 text-xs text-slate-300 font-mono">
{`curl -X POST http://localhost:5000/api/files/upload \\
  -F "files=@/path/to/photo.png" \\
  -F "expiration=24h"`}
        </pre>
      </div>

      <div className="space-y-3">
        {ENDPOINTS.map((ep) => (
          <div
            key={ep.path}
            className="rounded-xl bg-[#202c48] border border-slate-400/15 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <span
              className={`inline-block w-fit rounded-md px-2.5 py-1 text-[11px] font-bold font-mono ${
                ep.method === 'POST'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-blue-500/15 text-blue-300'
              }`}
            >
              {ep.method}
            </span>
            <code className="text-xs font-mono text-white">{ep.path}</code>
            <p className="text-xs text-slate-400 sm:ml-auto">{ep.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
