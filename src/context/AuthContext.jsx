import { createContext, useContext, useState, useEffect } from 'react';
import { users } from '../data/users';
import { apiRequest, isApiUnavailable } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('sajha_user');
    if (stored) {
      try {
        const savedUser = JSON.parse(stored);
        setCurrentUser(savedUser);
        if (localStorage.getItem('sajha_token')) {
          apiRequest('/auth/me').then(user => {
            setCurrentUser(user);
            localStorage.setItem('sajha_user', JSON.stringify(user));
          }).catch(error => {
            if (error.status === 401) {
              localStorage.removeItem('sajha_token');
              localStorage.removeItem('sajha_user');
              setCurrentUser(null);
            }
          });
        }
      } catch { localStorage.removeItem('sajha_user'); }
    }
    setIsLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const result = await apiRequest('/auth/login', { method: 'POST', auth: false, body: { email, password } });
      localStorage.setItem('sajha_token', result.token);
      setCurrentUser(result.user);
      localStorage.setItem('sajha_user', JSON.stringify(result.user));
      return { success: true, user: result.user };
    } catch (error) {
      if (!isApiUnavailable(error)) return { success: false, error: error.message };
    }
    const user = users.find(u => u.email === email && u.password === password);
    if (user) {
      const { password: _, ...safeUser } = user;
      setCurrentUser(safeUser);
      localStorage.setItem('sajha_user', JSON.stringify(safeUser));
      return { success: true, user: safeUser };
    }
    return { success: false, error: 'Invalid email or password' };
  };

  const register = async (data) => {
    const result = await apiRequest('/auth/register', { method: 'POST', auth: false, body: data });
    return result.user;
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem('sajha_user');
    localStorage.removeItem('sajha_token');
  };

  const updateProfile = (data) => {
    const updated = { ...currentUser, ...data };
    setCurrentUser(updated);
    localStorage.setItem('sajha_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, register, logout, updateProfile, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
