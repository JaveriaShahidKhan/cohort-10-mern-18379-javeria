import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as authApi from "../api/auth.api";
import { TOKEN_KEY, USER_KEY } from "../api/axiosInstance";

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  // The token whose user we already know, so a fresh login does not re-fetch /auth/me.
  const validatedToken = useRef(null);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    validatedToken.current = null;
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    validatedToken.current = nextToken;
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  // Profile changes (name, email, AI preference) return the safe user object;
  // keep the stored session user in sync without touching the token.
  const updateUser = useCallback((nextUser) => {
    if (!nextUser) return;
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  // On load, a stored token is only trusted once the API confirms it.
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return undefined;
    }
    if (validatedToken.current === token) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    authApi
      .getMe()
      .then(({ user: currentUser }) => {
        if (cancelled) return;
        validatedToken.current = token;
        setUser(currentUser);
        localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      })
      .catch(() => {
        if (!cancelled) clearSession();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, clearSession]);

  // axiosInstance fires this when any request comes back 401.
  useEffect(() => {
    const onForcedLogout = () => clearSession();
    window.addEventListener("auth:logout", onForcedLogout);
    return () => window.removeEventListener("auth:logout", onForcedLogout);
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const { token: nextToken, user: nextUser } = await authApi.login(credentials);
      persistSession(nextToken, nextUser);
      return nextUser;
    },
    [persistSession],
  );

  // Signup returns the user, not a token (D-010): register, then log in.
  const signup = useCallback(
    async ({ name, email, password }) => {
      await authApi.signup({ name, email, password });
      return login({ email, password });
    },
    [login],
  );

  const value = useMemo(
    () => ({ user, token, loading, login, signup, logout: clearSession, updateUser }),
    [user, token, loading, login, signup, clearSession, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside an AuthProvider");
  return context;
}
