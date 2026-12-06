import { useEffect, useState } from 'react';
import { X, Download } from 'lucide-react';
import { buildFileUrl } from '../../api/client.js';
import { formatBytes, getPreviewCategory } from '../../utils/format.js';

export default function PreviewModal({ file, folderPassword = '', onClose }) {
  const category = getPreviewCategory(file.mimeType, file.name);
  const previewUrl = buildFileUrl(file.id, 'preview', folderPassword);
  const downloadUrl = buildFileUrl(file.id, 'download', folderPassword);
  const [textContent, setTextContent] = useState('');
  const [loadingText, setLoadingText] = useState(category === 'text');

  useEffect(() => {
    if (category !== 'text') return;
    let active = true;
    setLoadingText(true);
    fetch(previewUrl)
      .then((r) => r.text())
      .then((txt) => {
        if (active) setTextContent(txt.slice(0, 100000));
      })
      .catch(() => {
        if (active) setTextContent('Unable to load text preview.');
      })
      .finally(() => {
        if (active) setLoadingText(false);
      });
    return () => {
      active = false;
    };
  }, [category, previewUrl]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
      <div className="flex w-full max-w-4xl flex-col rounded-2xl bg-[#111115] border border-zinc-800 shadow-2xl overflow-hidden max-h-[90vh]">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-white">{file.name}</h3>
            <p className="text-xs text-zinc-400">
              {formatBytes(file.size)} · {file.mimeType}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-4">
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#09090b] p-4 flex items-center justify-center min-h-[320px]">
          {category === 'image' && (
            <img
              src={previewUrl}
              alt={file.name}
              className="max-h-[72vh] max-w-full rounded-lg object-contain"
            />
          )}

          {category === 'video' && (
            <video src={previewUrl} controls className="max-h-[72vh] w-full rounded-lg bg-black" />
          )}

          {category === 'audio' && (
            <div className="w-full max-w-md rounded-xl bg-[#111115] border border-zinc-800 p-6 text-center">
              <p className="mb-4 text-sm font-medium text-white truncate">{file.name}</p>
              <audio src={previewUrl} controls className="w-full" />
            </div>
          )}

          {category === 'pdf' && (
            <iframe
              src={previewUrl}
              title={file.name}
              className="h-[72vh] w-full rounded-lg border border-zinc-800 bg-white"
            />
          )}

          {category === 'text' && (
            <div className="w-full h-[70vh] overflow-auto rounded-xl bg-zinc-950 border border-zinc-800 p-4">
              {loadingText ? (
                <p className="text-xs text-zinc-400">Loading preview...</p>
              ) : (
                <pre className="text-xs leading-relaxed text-zinc-200 whitespace-pre-wrap break-words font-mono">
                  {textContent}
                </pre>
              )}
            </div>
          )}

          {category === 'none' && (
            <div className="text-center space-y-3 py-10">
              <p className="text-sm text-zinc-300">
                In-browser preview is not available for this file type.
              </p>
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="w-4 h-4" />
                Download File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
