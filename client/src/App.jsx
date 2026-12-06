import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AppShell from './components/Layout/AppShell.jsx';
import HomePage from './pages/HomePage.jsx';
import FileManagerPage from './pages/FileManagerPage.jsx';
import SharePage from './pages/SharePage.jsx';
import ApiDocsPage from './pages/ApiDocsPage.jsx';
import FaqPage from './pages/FaqPage.jsx';
import AuthModal from './components/Modals/AuthModal.jsx';

function AppRoutes() {
  const { authModalOpen, setAuthModalOpen } = useAuth();
  const [authMode, setAuthMode] = useState('login');

  const openAuthModal = (mode = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <AppShell onOpenAuthModal={openAuthModal}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/myfiles" element={<FileManagerPage />} />
        <Route path="/myfiles/:shortId" element={<FileManagerPage />} />
        <Route path="/d/:shortId" element={<SharePage />} />
        <Route path="/api-docs" element={<ApiDocsPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {authModalOpen && (
        <AuthModal initialMode={authMode} onClose={() => setAuthModalOpen(false)} />
      )}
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
