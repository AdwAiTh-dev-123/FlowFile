import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import Footer from './Footer.jsx';
import SupportModal from '../Modals/SupportModal.jsx';

const ROUTE_TITLES = [
  { match: (p) => p === '/', title: 'Home' },
  { match: (p) => p.startsWith('/myfiles'), title: 'File Manager' },
  { match: (p) => p.startsWith('/d/'), title: 'Shared Folder' },
  { match: (p) => p.startsWith('/f/'), title: 'Shared File' },
  { match: (p) => p === '/faq', title: 'FAQ' },
];

export default function AppShell({ children, onOpenAuthModal }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportCategory, setSupportCategory] = useState('bug');
  const { pathname } = useLocation();

  const currentTitle =
    ROUTE_TITLES.find((r) => r.match(pathname))?.title || 'FlowFile';

  const handleToggle = () => {
    if (window.innerWidth >= 1024) {
      setDesktopCollapsed((v) => !v);
    } else {
      setSidebarOpen((v) => !v);
    }
  };

  const openSupportModal = (category = 'bug') => {
    setSupportCategory(category);
    setSupportModalOpen(true);
  };

  return (
    <div className="relative flex min-h-screen bg-[#09090b] text-zinc-100 overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_65%_50%_at_55%_-10%,rgba(16,185,129,0.12),transparent)]"
      />

      {!desktopCollapsed && (
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onOpenAuthModal={onOpenAuthModal}
          onOpenSupportModal={openSupportModal}
        />
      )}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar title={currentTitle} onToggleSidebar={handleToggle} />
        <main id="page" className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
        <Footer />
      </div>

      {supportModalOpen && (
        <SupportModal
          initialCategory={supportCategory}
          onClose={() => setSupportModalOpen(false)}
        />
      )}
    </div>
  );
}
