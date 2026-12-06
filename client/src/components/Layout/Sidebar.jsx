import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  FolderOpen,
  Plus,
  MoreVertical,
  LogOut,
  UserCheck,
  UserPlus,
  HelpCircle,
  LifeBuoy,
  Bug,
  Lightbulb,
  X,
} from 'lucide-react';
import BrandLogo from '../Common/BrandLogo.jsx';
import Identicon from '../Common/Identicon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Sidebar({ isOpen, onClose, onOpenAuthModal, onOpenSupportModal }) {
  const { user, accounts, switchAccount, createNewGuest, logoutCurrentAccount } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/myfiles', label: 'File Manager', icon: FolderOpen },
    { to: '/faq', label: 'FAQ', icon: HelpCircle },
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
      isActive
        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
        : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100 border border-transparent'
    }`;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col bg-[#111115] border-r border-zinc-800 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top brand header */}
        <div className="flex h-14 items-center justify-between px-4 border-b border-zinc-800">
          <NavLink to="/" onClick={onClose} className="focus:outline-none">
            <BrandLogo size="sm" />
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account section */}
        <div className="p-3 space-y-2.5">
          <div className="relative rounded-xl bg-zinc-950 border border-zinc-800 p-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Identicon seed={user?.avatarSeed || 'guest'} size={34} />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-zinc-950" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user?.username || 'Loading...'}
                </p>
                <p className="truncate text-xs text-zinc-400">
                  {user?.isGuest ? 'Guest session' : user?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                aria-label="Account options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            {menuOpen && (
              <div className="absolute right-2 top-14 z-50 w-52 rounded-xl bg-[#111115] border border-zinc-800 p-1.5 shadow-2xl">
                {user?.isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuthModal('register');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-emerald-400 hover:bg-emerald-500/10"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Upgrade Guest Account
                  </button>
                )}

                {accounts.length > 1 && (
                  <div className="my-1 border-t border-zinc-800 pt-1">
                    <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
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
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs text-zinc-300 hover:bg-zinc-800"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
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
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-800"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 py-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-emerald-500/50 hover:bg-zinc-900 hover:text-white"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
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

        {/* Support section */}
        <div className="px-3 pb-3 pt-1">
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
              <LifeBuoy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Support &amp; Feedback</span>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Found a bug or have an idea to improve FlowFile?
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSupportModal?.('bug');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-[#111115] border border-zinc-800 px-2 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-white transition-colors"
              >
                <Bug className="w-3 h-3 text-rose-400 shrink-0" />
                <span>Report Bug</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSupportModal?.('feature');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-[#111115] border border-zinc-800 px-2 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-white transition-colors"
              >
                <Lightbulb className="w-3 h-3 text-amber-400 shrink-0" />
                <span>Suggest</span>
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-800 p-3 text-center text-[11px] text-zinc-500">
          FlowFile Studio
        </div>
      </aside>
    </>
  );
}
