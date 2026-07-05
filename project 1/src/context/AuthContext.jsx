/**
 * AuthContext.jsx
 *
 * Manages JWT authentication:
 *  - accessToken stored in-memory (never localStorage — avoids XSS risk)
 *  - refreshToken stored in httpOnly cookie (set by backend)
 *  - On page load: silently attempts token refresh (with 5s timeout)
 *  - If backend is unreachable, falls through to logged-out state immediately
 *  - Provides: login, register, logout, user, isLoggedIn, authLoading
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setAccessToken, clearAccessToken } from '../services/api';

const BASE = import.meta.env.VITE_API_URL || '/api';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user,        setUser]        = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoggedIn,  setIsLoggedIn]  = useState(false);

  // ── Silent refresh on app load ──────────────────────────────────────────────
  // Uses AbortSignal.timeout(5000) so it never hangs even in StrictMode.
  // If the backend is down the fetch throws quickly → catch → authLoading(false).
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // Quick probe: if the backend is unreachable this will throw in <5s
        const refreshRes = await fetch(`${BASE}/auth/refresh`, {
          method:      'POST',
          credentials: 'include',
          headers:     { 'Content-Type': 'application/json' },
          signal:      AbortSignal.timeout(5000),
        });

        if (!refreshRes.ok || cancelled) {
          clearAccessToken();
          return;
        }

        const refreshJson = await refreshRes.json().catch(() => null);
        const newToken    = refreshJson?.data?.accessToken;
        if (!newToken || cancelled) { clearAccessToken(); return; }

        setAccessToken(newToken);

        // Fetch profile
        const profileRes = await fetch(`${BASE}/user/me`, {
          credentials: 'include',
          headers:     { 'Content-Type': 'application/json', Authorization: `Bearer ${newToken}` },
          signal:      AbortSignal.timeout(5000),
        });

        if (!cancelled && profileRes.ok) {
          const profileJson = await profileRes.json().catch(() => null);
          if (profileJson?.data) {
            setUser(profileJson.data);
            setIsLoggedIn(true);
          }
        }
      } catch {
        // Network error / timeout / backend down → show landing page immediately
        clearAccessToken();
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Register ────────────────────────────────────────────────────────────────
  const register = useCallback(async ({ name, email, phone, level, goal, password }) => {
    let res;
    try {
      res = await fetch(`${BASE}/auth/register`, {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({ name, email, phone, level, goal, password }),
      });
    } catch (networkErr) {
      const e = new Error('Cannot reach server. Please make sure the backend is running.');
      e.data = { message: e.message };
      throw e;
    }

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = json?.message || `Server error (${res.status})`;
      const e = new Error(msg);
      e.data = json || { message: msg };
      throw e;
    }
    if (!json) {
      const e = new Error('Empty response from server. Please try again.');
      e.data = { message: e.message };
      throw e;
    }

    const token = json?.data?.accessToken;
    if (token) {
      setAccessToken(token);
      // Fetch profile
      try {
        const pRes  = await fetch(`${BASE}/user/me`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        });
        const pJson = await pRes.json().catch(() => null);
        setUser(pJson?.data || { name, email });
      } catch { setUser({ name, email }); }
      setIsLoggedIn(true);
    }
    return json;
  }, []);

  // ── Login ───────────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    let res;
    try {
      res = await fetch(`${BASE}/auth/login`, {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({ email, password }),
      });
    } catch (networkErr) {
      const e = new Error('Cannot reach server. Please make sure the backend is running.');
      e.data = { message: e.message };
      throw e;
    }

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = json?.message || `Server error (${res.status})`;
      const e = new Error(msg);
      e.data = json || { message: msg };
      throw e;
    }
    if (!json) {
      const e = new Error('Empty response from server. Please try again.');
      e.data = { message: e.message };
      throw e;
    }

    const token = json?.data?.accessToken;
    if (token) {
      setAccessToken(token);
      try {
        const pRes  = await fetch(`${BASE}/user/me`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        });
        const pJson = await pRes.json().catch(() => null);
        setUser(pJson?.data || { email });
      } catch { setUser({ email }); }
      setIsLoggedIn(true);
    }
    return json;
  }, []);

  // ── Logout ──────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try {
      await fetch(`${BASE}/auth/logout`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch { /* ignore */ }
    clearAccessToken();
    setUser(null);
    setIsLoggedIn(false);
  }, []);

  // ── Update local user state ─────────────────────────────────────────────────
  const updateLocalUser = useCallback((updates) => {
    setUser((prev) => (prev ? { ...prev, ...updates } : prev));
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isLoggedIn,
      authLoading,
      login,
      register,
      logout,
      updateLocalUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
