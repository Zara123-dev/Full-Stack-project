import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AdminDashboard } from './portals/admin/AdminDashboard';
import { ManagerDashboard } from './portals/manager/ManagerDashboard';
import { SalesDashboard } from './portals/sales/SalesDashboard';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Root Redirects to Login or Portals */}
          <Route path="/" element={<Navigate to="/admin" replace />} />

          {/* Admin Portal - Strictly ADMIN role only */}
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Manager Portal - Strictly MANAGER role only */}
          <Route
            path="/manager/*"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <ManagerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <ManagerDashboard />
              </ProtectedRoute>
            }
          />

          {/* Sales Representative Portal - Strictly SALES_REPRESENTATIVE role only */}
          <Route
            path="/sales/*"
            element={
              <ProtectedRoute allowedRoles={['SALES_REPRESENTATIVE']}>
                <SalesDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sales"
            element={
              <ProtectedRoute allowedRoles={['SALES_REPRESENTATIVE']}>
                <SalesDashboard />
              </ProtectedRoute>
            }
          />

          {/* Fallback to Login */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
