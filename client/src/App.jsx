import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AppShell from './components/Layout/AppShell.jsx';
import HomePage from './pages/HomePage.jsx';

function PlaceholderPage({ label }) {
  return (
    <div className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-8 text-center text-sm text-slate-300">
      {label}
    </div>
  );
}

function AppRoutes() {
  const { setAuthModalOpen } = useAuth();
  const [authMode, setAuthMode] = useState('login');

  const openAuthModal = (mode = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <AppShell onOpenAuthModal={openAuthModal} authMode={authMode}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/myfiles" element={<PlaceholderPage label="File Manager" />} />
        <Route path="/d/:shortId" element={<PlaceholderPage label="Shared Folder" />} />
        <Route path="/api-docs" element={<PlaceholderPage label="API Docs" />} />
        <Route path="/faq" element={<PlaceholderPage label="FAQ" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
