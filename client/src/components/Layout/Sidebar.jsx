import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  FolderOpen,
  Code2,
  HelpCircle,
  Plus,
  MoreVertical,
  LogOut,
  UserCheck,
  UserPlus,
  ExternalLink,
  X,
} from 'lucide-react';
import BrandLogo from '../Common/BrandLogo.jsx';
import Identicon from '../Common/Identicon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Sidebar({ isOpen, onClose, onOpenAuthModal }) {
  const { user, accounts, switchAccount, createNewGuest, logoutCurrentAccount } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/myfiles', label: 'File Manager', icon: FolderOpen },
    { to: '/api-docs', label: 'API', icon: Code2 },
    { to: '/faq', label: 'FAQ', icon: HelpCircle },
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30'
        : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
    }`;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#202c48] border-r border-slate-400/15 transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top brand header */}
        <div className="flex h-14 items-center justify-between px-4 border-b border-slate-400/10">
          <NavLink to="/" onClick={onClose} className="focus:outline-none">
            <BrandLogo size="sm" />
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account section */}
        <div className="p-3 space-y-2.5">
          <div className="relative rounded-xl bg-[#1a243d] border border-slate-400/15 p-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Identicon seed={user?.avatarSeed || 'guest'} size={36} />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-blue-500 ring-2 ring-[#1a243d]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user?.username || 'Loading...'}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {user?.isGuest ? 'Guest account' : user?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                aria-label="Account options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            {menuOpen && (
              <div className="absolute right-2 top-14 z-50 w-52 rounded-xl bg-[#162036] border border-slate-400/20 p-1.5 shadow-2xl">
                {user?.isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuthModal('register');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-blue-400 hover:bg-blue-500/10"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Upgrade Guest Account
                  </button>
                )}

                {accounts.length > 1 && (
                  <div className="my-1 border-t border-slate-400/10 pt-1">
                    <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Switch Account
                    </p>
                    {accounts
                      .filter((a) => a.user.id !== user?.id)
                      .map((acc) => (
                        <button
                          key={acc.user.id}
                          type="button"
                          onClick={() => {
                            switchAccount(acc);
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs text-slate-300 hover:bg-white/5"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate">{acc.user.username}</span>
                        </button>
                      ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    createNewGuest();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-300 hover:bg-white/5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Guest Session
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    logoutCurrentAccount();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Remove Session
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenAuthModal('login')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400/25 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-blue-400/50 hover:bg-white/5 hover:text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            Add account
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 px-3 py-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={linkClass}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="border-t border-slate-400/10 p-3">
          <NavLink
            to="/api-docs"
            onClick={onClose}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-slate-200 transition-colors"
          >
            <span>FlowFile REST API</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </NavLink>
        </div>
      </aside>
    </>
  );
}
