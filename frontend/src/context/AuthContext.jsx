import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import sseClient from '../services/sseService';

const AuthContext = createContext(null);

export const DEMO_USERS = {
  ADMIN: {
    id: 'demo-admin-id',
    name: 'Dana Castellanos',
    email: 'admin@evernest.pk',
    role: 'ADMIN',
    title: 'System Admin / Operations Controller',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  },
  MANAGER: {
    id: 'demo-manager-id',
    name: 'Marcus Vance',
    email: 'manager@evernest.pk',
    role: 'MANAGER',
    title: 'Sales Operations Manager',
    avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
  },
  SALES_REPRESENTATIVE: {
    id: 'demo-sales-id',
    name: 'Elena Rostova',
    email: 'sales@evernest.pk',
    role: 'SALES_REPRESENTATIVE',
    title: 'Senior Sales Representative',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('evernest_token'));
  const [user, setUser] = useState(() => {
    const savedToken = localStorage.getItem('evernest_token');
    const savedUser = localStorage.getItem('evernest_user');
    if (savedToken && savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const [role, setRole] = useState(() => user?.role || localStorage.getItem('evernest_active_role') || null);
  const [loading, setLoading] = useState(false);

  const loginUser = async (email, password, selectedRole) => {
    try {
      setLoading(true);
      const res = await api.post('/auth/login', { email, password, role: selectedRole });

      if (res.data.success && res.data.user) {
        const loggedInUser = res.data.user;
        const authToken = res.data.token;

        setUser(loggedInUser);
        setRole(loggedInUser.role);
        setToken(authToken);

        localStorage.setItem('evernest_token', authToken);
        localStorage.setItem('evernest_active_role', loggedInUser.role);
        localStorage.setItem('evernest_user', JSON.stringify(loggedInUser));

        return { success: true, user: loggedInUser };
      }
      return {
        success: false,
        message: res.data.message || 'Account not found or invalid password.'
      };
    } catch (err) {
      console.error('Login error:', err);
      const serverMessage = err.response?.data?.message || 'Invalid email address or password.';
      return {
        success: false,
        message: serverMessage
      };
    } finally {
      setLoading(false);
    }
  };

  const updateProfileState = (updatedUser, newToken) => {
    setUser(updatedUser);
    if (updatedUser?.role) setRole(updatedUser.role);
    if (newToken) {
      setToken(newToken);
      localStorage.setItem('evernest_token', newToken);
    }
    localStorage.setItem('evernest_user', JSON.stringify(updatedUser));
    if (updatedUser?.role) {
      localStorage.setItem('evernest_active_role', updatedUser.role);
    }
  };

  useEffect(() => {
    if (token) {
      sseClient.connect();
    } else {
      sseClient.disconnect();
    }
    return () => {
      sseClient.disconnect();
    };
  }, [token]);

  const logout = () => {
    sseClient.disconnect();
    setToken(null);
    setUser(null);
    setRole(null);
    localStorage.removeItem('evernest_token');
    localStorage.removeItem('evernest_user');
    localStorage.removeItem('evernest_active_role');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        token,
        isAuthenticated: Boolean(token && user),
        loading,
        loginUser,
        logout,
        updateProfileState,
        DEMO_USERS
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
