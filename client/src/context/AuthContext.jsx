import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, TOKEN_KEY, ACCOUNTS_KEY } from '../api/client.js';

const AuthContext = createContext(null);

function loadSavedAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
  } catch {
    return [];
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accounts, setAccounts] = useState(loadSavedAccounts);
  const [googleClientId, setGoogleClientId] = useState(null);
  const [uploadLimits, setUploadLimits] = useState({ maxFileSizeMb: 100, maxFilesPerUpload: 20 });
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const persistSession = useCallback((token, userData) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(userData);
    setAccounts((prev) => {
      const filtered = prev.filter((a) => a.user.id !== userData.id);
      const next = [{ token, user: userData }, ...filtered].slice(0, 5);
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const ensureGuestSession = useCallback(async () => {
    const { data } = await api.post('/auth/guest');
    persistSession(data.token, data.user);
    return data;
  }, [persistSession]);

  useEffect(() => {
    let active = true;
    async function init() {
      api
        .get('/auth/config')
        .then((res) => {
          if (!active) return;
          setGoogleClientId(res.data?.googleClientId || null);
          if (res.data?.limits) setUploadLimits(res.data.limits);
        })
        .catch(() => {});

      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        try {
          const { data } = await api.get('/auth/me');
          if (active) {
            persistSession(token, data.user);
            setLoading(false);
          }
          return;
        } catch {
          localStorage.removeItem(TOKEN_KEY);
        }
      }

      try {
        const { data } = await api.post('/auth/guest');
        if (active) persistSession(data.token, data.user);
      } catch (err) {
        console.error('Failed to initialize guest session:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [persistSession]);

  const sendOtp = async ({ email, username }) => {
    const { data } = await api.post('/auth/send-otp', { email, username });
    return data;
  };

  const register = async ({ username, email, password, otp, upgradeGuest = true }) => {
    const { data } = await api.post('/auth/register', {
      username,
      email,
      password,
      otp,
      upgradeGuest,
    });
    persistSession(data.token, data.user);
    return data.user;
  };

  const login = async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password });
    persistSession(data.token, data.user);
    return data.user;
  };

  const loginWithGoogle = async (credential, upgradeGuest = true) => {
    const { data } = await api.post('/auth/google', { credential, upgradeGuest });
    persistSession(data.token, data.user);
    return data.user;
  };

  const switchAccount = (account) => {
    persistSession(account.token, account.user);
  };

  const createNewGuest = async () => {
    await ensureGuestSession();
  };

  const logoutCurrentAccount = async () => {
    const remaining = accounts.filter((a) => a.user.id !== user?.id);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(remaining));
    setAccounts(remaining);
    if (remaining.length > 0) {
      persistSession(remaining[0].token, remaining[0].user);
    } else {
      localStorage.removeItem(TOKEN_KEY);
      await ensureGuestSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accounts,
        googleClientId,
        uploadLimits,
        loading,
        authModalOpen,
        setAuthModalOpen,
        persistSession,
        sendOtp,
        register,
        login,
        loginWithGoogle,
        switchAccount,
        createNewGuest,
        logoutCurrentAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
