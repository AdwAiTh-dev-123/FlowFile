import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-800/80 py-6 px-4 text-xs text-zinc-500">
      <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3">
        <p>FlowFile © {new Date().getFullYear()} · Private &amp; Instant File Sharing</p>
        <div className="flex items-center gap-5">
          <Link to="/" className="hover:text-zinc-200 transition-colors">
            Home
          </Link>
          <Link to="/myfiles" className="hover:text-zinc-200 transition-colors">
            File Manager
          </Link>
          <Link to="/faq" className="hover:text-zinc-200 transition-colors">
            FAQ
          </Link>
        </div>
      </div>
    </footer>
  );
}
