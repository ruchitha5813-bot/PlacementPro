import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';

// Components
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterStudentPage from './pages/auth/RegisterStudentPage';
import RegisterRecruiterPage from './pages/auth/RegisterRecruiterPage';

// Student
import StudentDashboard from './pages/student/StudentDashboard';
import StudentProfile from './pages/student/StudentProfile';
import AvailableJobs from './pages/student/AvailableJobs';
import JobDetailsPage from './pages/student/JobDetailsPage';
import MyApplicationsPage from './pages/student/MyApplicationsPage';
import MyOffersPage from './pages/student/MyOffersPage';
import StudentInterviewsPage from './pages/student/StudentInterviewsPage';

// Recruiter
import RecruiterDashboard from './pages/recruiter/RecruiterDashboard';
import CompanyProfilePage from './pages/recruiter/CompanyProfilePage';
import CreateJobPage from './pages/recruiter/CreateJobPage';
import ManageJobsPage from './pages/recruiter/ManageJobsPage';
import JobApplicantsPage from './pages/recruiter/JobApplicantsPage';
import RecruitmentPipelinePage from './pages/recruiter/RecruitmentPipelinePage';
import InterviewSchedulerPage from './pages/recruiter/InterviewSchedulerPage';
import OfferManagementPage from './pages/recruiter/OfferManagementPage';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import StudentManagementPage from './pages/admin/StudentManagementPage';
import CompanyApprovalPage from './pages/admin/CompanyApprovalPage';
import DepartmentManagementPage from './pages/admin/DepartmentManagementPage';
import PolicyManagementPage from './pages/admin/PolicyManagementPage';
import PlacementAnalyticsPage from './pages/admin/PlacementAnalyticsPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import AnnouncementsPage from './pages/admin/AnnouncementsPage';
import JobApprovalPage from './pages/admin/JobApprovalPage';
import RecruiterManagementPage from './pages/admin/RecruiterManagementPage';
import DriveManagementPage from './pages/admin/DriveManagementPage';
import ApplicationManagementPage from './pages/admin/ApplicationManagementPage';
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage';
import AdminProfilePage from './pages/admin/AdminProfilePage';

function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    // Redirect to own dashboard if wrong role
    if (role === 'STUDENT') return <Navigate to="/student/dashboard" replace />;
    if (role === 'RECRUITER') return <Navigate to="/recruiter/dashboard" replace />;
    if (role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to="/" replace />;
  }

  return children;
}

function MainLayout({ children }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const isPublicStandalone = ['/', '/login', '/register-student', '/register-recruiter'].includes(location.pathname);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar onToggleSidebar={user ? () => setSidebarOpen(!sidebarOpen) : null} />

      <div className="flex-1 flex">
        {user && (
          <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        )}

        <main className={`flex-1 transition-all p-4 sm:p-6 lg:p-8 ${user ? 'lg:ml-64' : ''}`}>
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
          <MainLayout>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register-student" element={<RegisterStudentPage />} />
              <Route path="/register-recruiter" element={<RegisterRecruiterPage />} />
              <Route path="/jobs" element={<AvailableJobs />} />
              <Route path="/jobs/:id" element={<JobDetailsPage />} />

              {/* Student Routes */}
              <Route
                path="/student/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['STUDENT']}>
                    <StudentDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/profile"
                element={
                  <ProtectedRoute allowedRoles={['STUDENT']}>
                    <StudentProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/applications"
                element={
                  <ProtectedRoute allowedRoles={['STUDENT']}>
                    <MyApplicationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/offers"
                element={
                  <ProtectedRoute allowedRoles={['STUDENT']}>
                    <MyOffersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/interviews"
                element={
                  <ProtectedRoute allowedRoles={['STUDENT']}>
                    <StudentInterviewsPage />
                  </ProtectedRoute>
                }
              />

              {/* Recruiter Routes */}
              <Route
                path="/recruiter/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <RecruiterDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/company"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <CompanyProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/jobs/create"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <CreateJobPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/recruiter/jobs/:jobId/edit" element={<ProtectedRoute allowedRoles={['RECRUITER']}><CreateJobPage /></ProtectedRoute>} />
              <Route
                path="/recruiter/jobs"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <ManageJobsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/jobs/:jobId/applicants"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <JobApplicantsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/pipeline"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <RecruitmentPipelinePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/interviews"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <InterviewSchedulerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/offers"
                element={
                  <ProtectedRoute allowedRoles={['RECRUITER']}>
                    <OfferManagementPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/students"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <StudentManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/companies"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <CompanyApprovalPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/admin/jobs" element={<ProtectedRoute allowedRoles={['ADMIN']}><JobApprovalPage /></ProtectedRoute>} />
              <Route path="/admin/recruiters" element={<ProtectedRoute allowedRoles={['ADMIN']}><RecruiterManagementPage /></ProtectedRoute>} />
              <Route path="/admin/drives" element={<ProtectedRoute allowedRoles={['ADMIN']}><DriveManagementPage /></ProtectedRoute>} />
              <Route path="/admin/applications" element={<ProtectedRoute allowedRoles={['ADMIN']}><ApplicationManagementPage /></ProtectedRoute>} />
              <Route path="/admin/pipeline" element={<ProtectedRoute allowedRoles={['ADMIN']}><ApplicationManagementPage pipeline /></ProtectedRoute>} />
              <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminNotificationsPage /></ProtectedRoute>} />
              <Route path="/admin/profile" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminProfilePage /></ProtectedRoute>} />
              <Route
                path="/admin/departments"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <DepartmentManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/policies"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <PolicyManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <PlacementAnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/audit-logs"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/announcements"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AnnouncementsPage />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </MainLayout>
        </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}
