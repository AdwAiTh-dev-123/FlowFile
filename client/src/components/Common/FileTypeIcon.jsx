import {
  File as FileIcon,
  Image,
  Film,
  Music,
  FileText,
  FileCode,
  FileArchive,
} from 'lucide-react';

export default function FileTypeIcon({ mimeType = '', fileName = '', className = 'w-5 h-5' }) {
  const lower = fileName.toLowerCase();

  if (mimeType.startsWith('image/')) {
    return <Image className={`${className} text-emerald-400`} />;
  }
  if (mimeType.startsWith('video/')) {
    return <Film className={`${className} text-purple-400`} />;
  }
  if (mimeType.startsWith('audio/')) {
    return <Music className={`${className} text-pink-400`} />;
  }
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return <FileText className={`${className} text-rose-400`} />;
  }
  if (/\.(zip|rar|7z|tar|gz)$/i.test(lower) || mimeType.includes('zip')) {
    return <FileArchive className={`${className} text-amber-400`} />;
  }
  if (/\.(js|jsx|ts|tsx|py|json|html|css|md|yml|yaml|sh)$/i.test(lower)) {
    return <FileCode className={`${className} text-sky-400`} />;
  }
  if (mimeType.startsWith('text/')) {
    return <FileText className={`${className} text-slate-300`} />;
  }
  return <FileIcon className={`${className} text-slate-400`} />;
}
