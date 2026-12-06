import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import Footer from './Footer.jsx';

const ROUTE_TITLES = [
  { match: (p) => p === '/', title: 'Home' },
  { match: (p) => p.startsWith('/myfiles'), title: 'File Manager' },
  { match: (p) => p.startsWith('/d/'), title: 'Shared Folder' },
  { match: (p) => p.startsWith('/api-docs'), title: 'API Documentation' },
  { match: (p) => p.startsWith('/faq'), title: 'FAQ' },
];

export default function AppShell({ children, onOpenAuthModal }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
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

  return (
    <div className="flex h-full min-h-screen bg-[#162036] text-slate-200">
      {!desktopCollapsed && (
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onOpenAuthModal={onOpenAuthModal}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={currentTitle} onToggleSidebar={handleToggle} />
        <main id="page" className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
