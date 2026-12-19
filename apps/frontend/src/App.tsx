import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PortalLayout, type NavItem } from './layouts/PortalLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { DashboardPage } from './pages/DashboardPage';
import {
  CandidateDashboard,
  CandidateRecruitments,
  CandidateApplications,
  CandidatePayments,
  CandidateAllocation,
  CandidateAdmitCard,
  CandidateResults,
} from './pages/candidate/CandidatePages';
import {
  AdminDashboard,
  AdminOperations,
  AdminVerification,
  AdminEvents,
} from './pages/admin/AdminPages';
import { AdminSimulators } from './pages/admin/AdminSimulators';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

const candidateNav: NavItem[] = [
  { label: 'Dashboard', to: '/candidate/dashboard' },
  { label: 'Recruitments', to: '/candidate/recruitments' },
  { label: 'Applications', to: '/candidate/applications' },
  { label: 'Payments', to: '/candidate/payments' },
  { label: 'Allocation', to: '/candidate/allocation' },
  { label: 'Admit Card', to: '/candidate/admit-card' },
  { label: 'Results', to: '/candidate/results' },
];

const adminNav: NavItem[] = [
  { label: 'Dashboard', to: '/admin/dashboard' },
  { label: 'Operations', to: '/admin/operations' },
  { label: 'QR Verification', to: '/admin/verification' },
  { label: 'Events & Queues', to: '/admin/events' },
  { label: 'Simulators', to: '/admin/simulators' },
];

export function App(): React.ReactElement {
  return (
    <QueryClientProvider client={queryClient}>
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
                  <PortalLayout roleTitle="Candidate Portal" navItems={candidateNav}>
                    <Routes>
                      <Route path="dashboard" element={<CandidateDashboard />} />
                      <Route path="recruitments" element={<CandidateRecruitments />} />
                      <Route path="applications" element={<CandidateApplications />} />
                      <Route path="payments" element={<CandidatePayments />} />
                      <Route path="allocation" element={<CandidateAllocation />} />
                      <Route path="admit-card" element={<CandidateAdmitCard />} />
                      <Route path="results" element={<CandidateResults />} />
                      <Route path="*" element={<Navigate to="/candidate/dashboard" replace />} />
                    </Routes>
                  </PortalLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <PortalLayout roleTitle="Admin Portal" navItems={adminNav}>
                    <Routes>
                      <Route path="dashboard" element={<AdminDashboard />} />
                      <Route path="operations" element={<AdminOperations />} />
                      <Route path="verification" element={<AdminVerification />} />
                      <Route path="events" element={<AdminEvents />} />
                      <Route path="simulators" element={<AdminSimulators />} />
                      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
                    </Routes>
                  </PortalLayout>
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
    </QueryClientProvider>
  );
}

export default App;
