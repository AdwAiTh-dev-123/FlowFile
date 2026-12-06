import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-400/10 py-6 px-4 text-center text-xs text-slate-400">
      <div className="flex flex-wrap items-center justify-center gap-5 mb-2">
        <Link to="/" className="hover:text-slate-200 transition-colors">
          Home
        </Link>
        <Link to="/myfiles" className="hover:text-slate-200 transition-colors">
          File Manager
        </Link>
        <Link to="/api-docs" className="hover:text-slate-200 transition-colors">
          API
        </Link>
        <Link to="/faq" className="hover:text-slate-200 transition-colors">
          FAQ
        </Link>
      </div>
      <p className="text-slate-500">FlowFile © {new Date().getFullYear()} · Cloud Storage Made Simple</p>
    </footer>
  );
}
