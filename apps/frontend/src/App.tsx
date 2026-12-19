import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { DashboardPage } from './pages/DashboardPage';

export function App(): React.ReactElement {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          <Route
            path="/candidate/*"
            element={
              <ProtectedRoute allowedRoles={['CANDIDATE']}>
                <DashboardPage
                  title="Candidate Dashboard"
                  roleLabel="CANDIDATE"
                  description="View your profile, examination applications, admit cards, and published results."
                />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardPage
                  title="Admin Dashboard"
                  roleLabel="ADMIN"
                  description="Manage users, role assignments, recruitment notifications, and examination centres."
                />
              </ProtectedRoute>
            }
          />

          <Route
            path="/evaluator/*"
            element={
              <ProtectedRoute allowedRoles={['EVALUATOR']}>
                <DashboardPage
                  title="Evaluator Dashboard"
                  roleLabel="EVALUATOR"
                  description="Access assigned examinations, answer keys, and answer sheet evaluations."
                />
              </ProtectedRoute>
            }
          />

          <Route
            path="/department/*"
            element={
              <ProtectedRoute allowedRoles={['DEPARTMENT']}>
                <DashboardPage
                  title="Department Dashboard"
                  roleLabel="DEPARTMENT"
                  description="Review authorized examination schedules, recruitment status, and departmental reports."
                />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
