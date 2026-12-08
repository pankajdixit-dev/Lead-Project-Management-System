import { createContext, useCallback, useEffect, useState } from 'react';
import authService from '../services/authService';
import { TOKEN_KEY } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const loadUser = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (!storedToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const result = await authService.getMe();
      setUser(result.data?.user || null);
      setToken(storedToken);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (email, password) => {
    const result = await authService.login({ email, password });
    const nextToken = result.data?.token;
    const nextUser = result.data?.user;

    if (!nextToken || !nextUser) {
      throw new Error('Unexpected authentication response from server.');
    }

    localStorage.setItem(TOKEN_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const applyAuthSession = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      setUser(nextUser);
    }
  }, []);

  const updateProfile = async (payload) => {
    const result = await authService.updateProfile(payload);
    const { token: nextToken, user: nextUser } = result.data || {};
    applyAuthSession(nextToken, nextUser);
    return result;
  };

  const changePassword = async (payload) => {
    const result = await authService.changePassword(payload);
    const { token: nextToken, user: nextUser } = result.data || {};
    applyAuthSession(nextToken, nextUser);
    return result;
  };

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN';
  const isEmployee = String(user?.role || '').toUpperCase() === 'EMPLOYEE';
  const hasPermission = useCallback(
    (permissionKey) => isAdmin || Boolean(user?.permissions?.[permissionKey]),
    [isAdmin, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        isAdmin,
        isEmployee,
        hasPermission,
        login,
        logout,
        updateProfile,
        changePassword,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;
