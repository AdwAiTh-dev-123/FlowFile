import { Menu } from 'lucide-react';

export default function TopBar({ title, onToggleSidebar }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-slate-400/10 bg-[#162036]/90 px-4 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-sm font-semibold text-white">{title}</h1>
      </div>
    </header>
  );
}
