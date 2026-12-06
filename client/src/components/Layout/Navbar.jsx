import { useState, useRef, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  FolderOpen,
  Plus,
  ChevronDown,
  LogOut,
  UserCheck,
  UserPlus,
  ShieldCheck,
} from 'lucide-react';
import BrandLogo from '../Common/BrandLogo.jsx';
import Identicon from '../Common/Identicon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Navbar({ onOpenAuthModal }) {
  const { user, accounts, switchAccount, createNewGuest, logoutCurrentAccount } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
      isActive
        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-xs'
        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 border border-transparent'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand + Nav Pills */}
        <div className="flex items-center gap-6">
          <NavLink to="/" className="focus:outline-none">
            <BrandLogo size="sm" />
          </NavLink>

          <nav className="flex items-center gap-1.5 rounded-xl bg-zinc-900/90 p-1 border border-zinc-800">
            <NavLink to="/" end className={navClass}>
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </NavLink>
            <NavLink to="/myfiles" className={navClass}>
              <FolderOpen className="w-3.5 h-3.5" />
              <span>File Manager</span>
            </NavLink>
          </nav>
        </div>

        {/* Right Controls: Security Badge + Account Switcher */}
        <div className="flex items-center gap-2.5">
          <div className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Malware &amp; Rate Protected</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenAuthModal('login')}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:bg-zinc-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            Add account
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Account options"
              className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 hover:border-zinc-700 transition-colors"
            >
              <Identicon seed={user?.avatarSeed || 'guest'} size={28} />
              <div className="hidden sm:block text-left max-w-[130px]">
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {user?.username || 'Loading...'}
                </p>
                <p className="truncate text-[10px] text-zinc-400">
                  {user?.isGuest ? 'Guest session' : user?.email}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-12 z-50 w-60 rounded-2xl bg-[#111115] border border-zinc-800 p-1.5 shadow-2xl">
                <div className="px-3 py-2 border-b border-zinc-800/80 mb-1">
                  <p className="truncate text-xs font-semibold text-white">
                    {user?.username || 'Guest'}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {user?.isGuest ? 'Guest account' : user?.email}
                  </p>
                </div>

                {user?.isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuthModal('register');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-emerald-400 hover:bg-emerald-500/10"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Upgrade Guest Account
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAuthModal('login');
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800/70 sm:hidden"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  Add account
                </button>

                {accounts.length > 1 && (
                  <div className="my-1 border-t border-zinc-800/80 pt-1">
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
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left text-xs text-zinc-300 hover:bg-zinc-800/70"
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
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-800/70"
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
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Remove Session
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
