import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({
    business_name: 'FinLedger Finance',
    currency_code: 'INR',
    currency_symbol: '₹',
    date_format: 'DD/MM/YYYY',
    default_interest_rate: '2.0',
    default_interest_type: 'MONTHLY',
    default_calculation_method: 'SIMPLE',
    default_collection_frequency: 'MONTHLY',
    theme: 'light',
  });
  const [loading, setLoading] = useState(true);

  const applyTheme = useCallback((themeName) => {
    const root = document.documentElement;
    if (themeName === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, []);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('finledger_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const [meRes, settingsRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/settings'),
      ]);
      setUser(meRes.data);
      setSettings(settingsRes.data);
      applyTheme(settingsRes.data.theme);
    } catch {
      localStorage.removeItem('finledger_access_token');
      localStorage.removeItem('finledger_refresh_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const loginWithGoogleCredential = async (credential) => {
    const res = await api.post('/auth/google', { credential });
    localStorage.setItem('finledger_access_token', res.data.access_token);
    localStorage.setItem('finledger_refresh_token', res.data.refresh_token);
    setUser(res.data.user);
    const settingsRes = await api.get('/settings');
    setSettings(settingsRes.data);
    applyTheme(settingsRes.data.theme);
    return res.data.user;
  };

  const loginWithEmail = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('finledger_access_token', res.data.access_token);
    localStorage.setItem('finledger_refresh_token', res.data.refresh_token);
    setUser(res.data.user);
    const settingsRes = await api.get('/settings');
    setSettings(settingsRes.data);
    applyTheme(settingsRes.data.theme);
    return res.data.user;
  };

  const registerWithEmail = async (fullName, email, password) => {
    const res = await api.post('/auth/register', {
      full_name: fullName,
      email,
      password,
    });
    localStorage.setItem('finledger_access_token', res.data.access_token);
    localStorage.setItem('finledger_refresh_token', res.data.refresh_token);
    setUser(res.data.user);
    const settingsRes = await api.get('/settings');
    setSettings(settingsRes.data);
    applyTheme(settingsRes.data.theme);
    return res.data.user;
  };

  const updateUserSettings = async (updates) => {
    const res = await api.put('/settings', updates);
    setSettings(res.data);
    applyTheme(res.data.theme);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during sign-out cleanup
    }
    localStorage.removeItem('finledger_access_token');
    localStorage.removeItem('finledger_refresh_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        loading,
        loginWithGoogleCredential,
        loginWithEmail,
        registerWithEmail,
        updateUserSettings,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
