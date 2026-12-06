import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function AppShell({ children, onOpenAuthModal }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#09090b] text-zinc-100 overflow-x-hidden">
      {/* Subtle ambient top emerald spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_65%_50%_at_50%_-10%,rgba(16,185,129,0.14),transparent)]"
      />

      <Navbar onOpenAuthModal={onOpenAuthModal} />

      <main id="page" className="relative z-10 flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      <Footer />
    </div>
  );
}
